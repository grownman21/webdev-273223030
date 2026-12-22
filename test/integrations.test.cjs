const test=require('node:test');
const assert=require('node:assert/strict');
const {createTestStore}=require('./db.cjs');
const {createGitHubAuth}=require('../src/auth/github.cjs');
const {createModelClient,recommend}=require('../src/model/ollama.cjs');
const {createHandler}=require('../mcp-server/project.cjs');
const {createApp}=require('../src/server.cjs');

test('AC-6 GitHub identities link explicitly and cannot take over an existing email',async()=>{
  const db=await createTestStore(), store=db.store;
  try {
    const accounts=await store.seed();
    const session=await store.login(accounts[1].email,accounts[1].password);
    const user=await store.user(session);
    assert.equal(await store.login(accounts[1].email,'wrong'),null);
    const identity={id:'123',email:accounts[1].email};
    assert.ok((await store.githubAccount(identity)).error);
    assert.equal((await store.githubAccount(identity,user)).id,user.id);
    assert.equal((await store.githubAccount(identity)).id,user.id);
    const other=await store.user(await store.login(accounts[2].email,accounts[2].password));
    assert.ok((await store.githubAccount(identity,other)).error);
    assert.ok((await store.githubAccount({id:'124',email:'new@example.test'},user)).error);
    const created=await store.githubAccount({id:'125',email:'new@example.test'});
    assert.equal((await store.user(await store.issueSession(created.id))).email,'new@example.test');
  } finally {await db.close();}
});

test('GitHub OAuth validates state, expiry and verified email using a fake provider',async()=>{
  let time=0;
  const fakeFetch=async url=>({ok:true,json:async()=>url.includes('access_token')?{access_token:'test'}:
    url.endsWith('/emails')?[{primary:true,verified:true,email:'A@example.test'}]:{id:42}});
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost:3000',fetcher:fakeFetch,clock:()=>time});
  const first=auth.start('session');
  const authUrl=new URL(first.url);
  assert.equal(authUrl.searchParams.get('code_challenge_method'),'S256');
  assert.equal(authUrl.searchParams.get('code_challenge').length,43);
  await assert.rejects(auth.finish(first.state,'bad','code'));
  assert.deepEqual(await auth.finish(first.state,first.state,'code'),{identity:{id:'42',email:'a@example.test'},linkToken:'session'});
  await assert.rejects(auth.finish(first.state,first.state,'code'));
  const expired=auth.start();time=600001;await assert.rejects(auth.finish(expired.state,expired.state,'code'));
  const disabled=createGitHubAuth();assert.equal(disabled.enabled,false);assert.throws(()=>disabled.start());
  for(const failure of ['exchange','token','profile','email']) {
    const broken=async url=> {
      if(url.includes('access_token')) return {ok:failure!=='exchange',json:async()=>failure==='token'?{}:{access_token:'test'}};
      return {ok:failure!=='profile',json:async()=>url.endsWith('/emails')?(failure==='email'?[]:[{primary:true,verified:true,email:'a@b.test'}]):{id:42}};
    };
    const a=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',fetcher:broken});
    const {state}=a.start();await assert.rejects(a.finish(state,state,'code'));
  }
});

test('AC-7 suggestions validate model ids and fall back when unavailable',async()=>{
  const events=[{id:1,title:'Workshop',free:1},{id:2,title:'Lab',free:1,registration:3},{id:3,title:'Talk',free:0},{id:4,title:'Meeting',free:2}];
  const fakeClient=async()=>[4,1];
  assert.deepEqual(await recommend('lab',events,fakeClient),{ids:[4,1],source:'model'});
  for(const fake of [async()=>[99],async()=>[],async()=>null,async()=>{throw Error('offline');}]) {
    assert.deepEqual(await recommend('lab',events,fake),{ids:[1,4],source:'default'});
  }
  assert.deepEqual(await recommend('',[],fakeClient),{ids:[],source:'default'});
  const client=createModelClient('http://127.0.0.1:11434',async()=>({ok:true,json:async()=>({response:'{"ids":[1]}'})}));
  assert.deepEqual(await client('workshop',events),[1]);
  assert.throws(()=>createModelClient('https://example.test'));
  const down=createModelClient('http://localhost:11434',async()=>({ok:false}));
  await assert.rejects(down('',events));
});

test('MCP enforces the same member and organizer rules as HTTP',async()=>{
  const db=await createTestStore(),store=db.store;
  try {
    const accounts=await store.seed();
    const token=await store.login(accounts[1].email,accounts[1].password);
    const handle=createHandler(store,token);
    let id=0;
    const call=(method,params={})=>handle({jsonrpc:'2.0',id:++id,method,params});
    const tool=async(name,args)=>(await call('tools/call',{name,arguments:args})).result;
    assert.ok((await call('initialize',{protocolVersion:'2024-11-05'})).result.capabilities.tools);
    assert.equal((await call('tools/list')).result.tools.length,4);
    assert.equal(await handle({jsonrpc:'2.0',method:'notifications/initialized'}),null);
    assert.equal((await handle(null)).error.code,-32600);
    assert.equal((await call('missing')).error.code,-32601);
    assert.equal((await tool('register_event',{eventId:0})).isError,true);
    assert.equal((await call('tools/call',{name:'missing'})).error.code,-32602);
    const events=JSON.parse((await tool('list_events')).content[0].text);
    const reg=JSON.parse((await tool('register_event',{eventId:events[0].id})).content[0].text);
    assert.equal((await tool('cancel_registration',{registrationId:reg.id})).isError,false);
    assert.equal((await tool('create_event',{})).isError,true);
    const anonymous=createHandler(store,'');
    assert.equal((await anonymous({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'list_events'}})).result.isError,true);
    const org=await store.login(accounts[0].email,accounts[0].password);
    const created=await createHandler(store,org)({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'create_event',
      arguments:{title:'Demo',venue:'Lab',starts_at:new Date(Date.now()+3600000).toISOString(),capacity:4}}});
    assert.equal(created.result.isError,false);
  } finally {await db.close();}
});

test('HTTP options and recommendation validation use injected clients',async t=>{
  const db=await createTestStore(),store=db.store,accounts=await store.seed();
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',
    fetcher:async url=>({ok:true,json:async()=>url.includes('access_token')?{access_token:'test'}:
      url.endsWith('/emails')?[{primary:true,verified:true,email:'new@example.test'}]:{id:88}})});
  const app=createApp(store,{secureCookies:false,auth,modelClient:async()=>[1]});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));await db.close();});
  const base='http://127.0.0.1:'+app.address().port;
  const call=(path,method='GET',cookie='',body)=>fetch(base+path,{method,redirect:'manual',
    headers:{cookie,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  assert.equal((await (await call('/api/auth/options')).json()).github,true);
  const start=await call('/auth/github/start');
  const state=new URL(start.headers.get('location')).searchParams.get('state');
  const oauthCookie=start.headers.get('set-cookie').split(';')[0];
  const callback=await call('/auth/github/callback?state='+state+'&code=test','GET',oauthCookie);
  assert.equal(callback.headers.get('location'),'/events');
  const bad=await call('/auth/github/callback?state=bad&code=x');
  assert.equal(bad.headers.get('location'),'/login?error=github');
  const login=await call('/api/login','POST','',accounts[1]);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/recommendations','POST',cookie,{preference:42})).status,400);
  assert.equal((await call('/api/recommendations','POST',cookie,{preference:'workshop'})).status,200);
  assert.equal((await call('/api/auth/github/link','POST',cookie,{})).status,200);
});
