const test=require('node:test');
const assert=require('node:assert/strict');
const {openStore}=require('../src/data/store.cjs');
const {createGitHubAuth}=require('../src/auth/github.cjs');
const {createModelClient,recommend}=require('../src/model/ollama.cjs');
const {createHandler}=require('../mcp-server/project.cjs');
const {createApp}=require('../src/server.cjs');

test('AC-6 GitHub identities link explicitly and cannot take over an existing email',async()=>{
  const store=openStore(':memory:');
  try {
    const accounts=store.seed();
    const session=await store.login(accounts[1].email,accounts[1].password);
    const user=store.user(session);
    assert.equal(await store.login(accounts[1].email,'wrong'),null);
    const identity={id:'123',email:accounts[1].email};
    assert.ok(store.githubAccount(identity).error);
    assert.equal(store.githubAccount(identity,user).id,user.id);
    assert.equal(store.githubAccount(identity).id,user.id);
    const other=store.user(await store.login(accounts[2].email,accounts[2].password));
    assert.ok(store.githubAccount(identity,other).error);
    assert.ok(store.githubAccount({id:'124',email:'new@example.test'},user).error);
    const created=store.githubAccount({id:'125',email:'new@example.test'});
    assert.equal(store.user(store.issueSession(created.id)).email,'new@example.test');
  } finally {store.close();}
});

test('GitHub OAuth validates state, expiry and verified email using a fake provider',async()=>{
  let time=0;
  const fakeFetch=async url=>({ok:true,json:async()=>url.includes('access_token')?{access_token:'test'}:
    url.endsWith('/emails')?[{primary:true,verified:true,email:'A@example.test'}]:{id:42}});
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost:3000',fetcher:fakeFetch,clock:()=>time});
  const first=auth.start('session');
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
  const store=openStore(':memory:');
  try {
    const accounts=store.seed();
    const token=await store.login(accounts[1].email,accounts[1].password);
    const handle=createHandler(store,token);
    let id=0;
    const call=(method,params={})=>handle({jsonrpc:'2.0',id:++id,method,params});
    const tool=(name,args)=>call('tools/call',{name,arguments:args}).result;
    assert.ok(call('initialize',{protocolVersion:'2024-11-05'}).result.capabilities.tools);
    assert.equal(call('tools/list').result.tools.length,4);
    assert.equal(handle({jsonrpc:'2.0',method:'notifications/initialized'}),null);
    assert.equal(handle(null).error.code,-32600);
    assert.equal(call('missing').error.code,-32601);
    assert.equal(tool('register_event',{eventId:0}).isError,true);
    assert.equal(call('tools/call',{name:'missing'}).error.code,-32602);
    const events=JSON.parse(tool('list_events').content[0].text);
    const reg=JSON.parse(tool('register_event',{eventId:events[0].id}).content[0].text);
    assert.equal(tool('cancel_registration',{registrationId:reg.id}).isError,false);
    assert.equal(tool('create_event',{}).isError,true);
    const anonymous=createHandler(store,'');
    assert.equal(anonymous({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'list_events'}}).result.isError,true);
    const org=await store.login(accounts[0].email,accounts[0].password);
    const created=createHandler(store,org)({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'create_event',
      arguments:{title:'Demo',venue:'Lab',starts_at:new Date(Date.now()+3600000).toISOString(),capacity:4}}});
    assert.equal(created.result.isError,false);
  } finally {store.close();}
});

test('HTTP options and recommendation validation use injected clients',async t=>{
  const store=openStore(':memory:');const accounts=store.seed();
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',
    fetcher:async url=>({ok:true,json:async()=>url.includes('access_token')?{access_token:'test'}:
      url.endsWith('/emails')?[{primary:true,verified:true,email:'new@example.test'}]:{id:88}})});
  const app=createApp(store,{secureCookies:false,auth,modelClient:async()=>[1]});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));store.close();});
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
