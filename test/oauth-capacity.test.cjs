const test=require('node:test');
const assert=require('node:assert/strict');
const {createGitHubAuth}=require('../src/auth/github.cjs');

test('OAuth state storage is bounded and frees expired entries',async()=>{
  let now=0;
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',
    clock:()=>now,maxPending:2,fetcher:async()=>{throw Error('offline');}});
  const first=auth.start();
  assert.ok(first.state);
  auth.start();
  assert.throws(()=>auth.start(),error=>error.code==='OAUTH_BUSY');
  await assert.rejects(auth.finish(first.state,first.state,'code'));
  assert.ok(auth.start().state);
  now=600001;
  assert.ok(auth.start().state);
});

test('Full OAuth state storage returns 503 for sign-in and linking',async t=>{
  const {createApp}=require('../src/server.cjs');
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',maxPending:1});
  const app=createApp({user:async()=>({id:1})},{secureCookies:false,auth});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const base='http://127.0.0.1:'+app.address().port;
  assert.equal((await fetch(base+'/auth/github/start',{redirect:'manual'})).status,302);
  assert.equal((await fetch(base+'/auth/github/start',{redirect:'manual'})).status,503);
  assert.equal((await fetch(base+'/api/auth/github/link',{method:'POST',
    headers:{cookie:'club_session=test','content-type':'application/json'},body:'{}'})).status,503);
});
