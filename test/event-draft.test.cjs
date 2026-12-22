const test=require('node:test');
const assert=require('node:assert/strict');
const {createDraftClient,draftEvent}=require('../src/model/ollama.cjs');
const {createTestStore}=require('./db.cjs');
const {createApp}=require('../src/server.cjs');
const {createHandler}=require('../mcp-server/project.cjs');

test('Local Ollama drafts validate output and safely fall back',async()=>{
  let request;
  const client=createDraftClient('http://localhost:11434',async(url,options)=>{
    request={url,...options};
    return {ok:true,json:async()=>({response:JSON.stringify({title:'Site workshop',summary:'Build a site.',tags:['workshop']})})};
  });
  assert.deepEqual(await draftEvent('Build a site',client),{title:'Site workshop',summary:'Build a site.',tags:['workshop'],source:'model'});
  assert.equal(request.url,'http://localhost:11434/api/generate');
  assert.equal(JSON.parse(request.body).model,'llama3.2');
  const valid={title:'Title',summary:'Summary',tags:['talk']};
  for(const result of [null,{}, {...valid,title:''},{...valid,title:'x'.repeat(121)},
    {...valid,summary:null},{...valid,summary:' '},{...valid,summary:'x'.repeat(501)},
    {...valid,tags:null},{...valid,tags:Array(6).fill('talk')},{...valid,tags:['invalid']},{...valid,tags:['talk','talk']}]) {
    assert.deepEqual(await draftEvent('Description',async()=>result),{title:'Description',summary:'Description',tags:[],source:'default'});
  }
  assert.equal((await draftEvent('Description',async()=>{throw Error('offline');})).source,'default');
});

test('AC-10 HTTP and MCP draft without creating an event until the organizer saves',async t=>{
  const db=await createTestStore(),store=db.store,accounts=await store.seed();
  const draftClient=async()=>({title:'Site workshop',summary:'Build a site.',tags:['workshop']});
  const app=createApp(store,{secureCookies:false,draftClient});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));await db.close();});
  const base='http://127.0.0.1:'+app.address().port;
  const login=async account=>{
    const res=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(account)});
    assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0];
  };
  const org=await login(accounts[0]),member=await login(accounts[1]);
  const call=(path,cookie,body)=>fetch(base+'/api'+path,{method:body?'POST':'GET',
    headers:{cookie,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
  const before=await (await call('/events',org)).json();
  assert.equal((await call('/events/draft',member,{description:'Build a site'})).status,403);
  const res=await call('/events/draft',org,{description:'Build a site'});
  assert.equal(res.status,200);
  const draft=await res.json();
  assert.equal(draft.source,'model');
  assert.equal((await (await call('/events',org)).json()).length,before.length);
  const saved=await call('/events',org,{...draft,venue:'Lab',starts_at:new Date(Date.now()+3600000).toISOString(),capacity:4});
  assert.equal(saved.status,201);
  const id=(await saved.json()).id;
  const event=(await (await call('/events',org)).json()).find(e=>e.id===id);
  assert.equal(event.summary,'Build a site.');assert.deepEqual(event.tags,['workshop']);
  const token=await store.login(accounts[0].email,accounts[0].password);
  const handle=createHandler(store,token,{draftClient});
  const response=await handle({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'draft_event',arguments:{description:'Build a site'}}});
  assert.equal(response.result.isError,false);assert.equal(JSON.parse(response.result.content[0].text).source,'model');
});
