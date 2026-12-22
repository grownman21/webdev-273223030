const test=require('node:test');
const assert=require('node:assert/strict');
const {createTestStore}=require('./db.cjs');
const {createApp}=require('../src/server.cjs');
const {createGitHubAuth}=require('../src/auth/github.cjs');

test('GitHub linking preserves the local account and rejects cross-site changes',async t=>{
  const db=await createTestStore(),store=db.store;
  const accounts=await store.seed();
  const auth=createGitHubAuth({clientId:'test',clientSecret:'test',origin:'http://localhost',
    fetcher:async url=>({ok:true,json:async()=>url.includes('access_token')?{access_token:'test'}:
      url.endsWith('/emails')?[{primary:true,verified:true,email:accounts[1].email}]:{id:777}})});
  const app=createApp(store,{secureCookies:false,auth});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));await db.close();});
  const base='http://127.0.0.1:'+app.address().port;
  const call=(path,{method='GET',cookie='',body,headers={}}={})=>fetch(base+path,{
    method,redirect:'manual',headers:{cookie,'content-type':'application/json',...headers},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  async function complete(start) {
    const location=start.headers.get('location');
    const state=new URL(location).searchParams.get('state');
    const stateCookie=start.headers.get('set-cookie').split(';')[0];
    return call('/auth/github/callback?state='+state+'&code=test',{cookie:stateCookie});
  }
  const unlinked=await complete(await call('/auth/github/start'));
  assert.equal(unlinked.headers.get('location'),'/login?error=github');
  const login=await call('/api/login',{method:'POST',body:accounts[1]});
  const localCookie=login.headers.get('set-cookie').split(';')[0];
  const localUser=await (await call('/api/me',{cookie:localCookie})).json();
  assert.equal((await call('/api/logout',{method:'POST',cookie:localCookie,body:{},
    headers:{'sec-fetch-site':'cross-site'}})).status,403);
  const link=await call('/api/auth/github/link',{method:'POST',cookie:localCookie,body:{}});
  const location=(await link.json()).location;
  const state=new URL(location).searchParams.get('state');
  const stateCookie=link.headers.get('set-cookie').split(';')[0];
  const linked=await call('/auth/github/callback?state='+state+'&code=test',{cookie:stateCookie});
  assert.equal(linked.headers.get('location'),'/events');
  const linkedCookie=linked.headers.getSetCookie().find(c=>c.startsWith('club_session=')).split(';')[0];
  assert.equal((await (await call('/api/me',{cookie:linkedCookie})).json()).id,localUser.id);
  const signedIn=await complete(await call('/auth/github/start'));
  const githubCookie=signedIn.headers.getSetCookie().find(c=>c.startsWith('club_session=')).split(';')[0];
  assert.equal((await (await call('/api/me',{cookie:githubCookie})).json()).id,localUser.id);
  const replay=await call('/auth/github/callback?state='+state+'&code=test',{cookie:stateCookie});
  assert.equal(replay.headers.get('location'),'/login?error=github');
});
