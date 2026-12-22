const test=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {openStore}=require('../src/data/store.cjs');
const {createApp}=require('../src/server.cjs');
const {createServices}=require('../src/services/events.cjs');
test('AC-8 a committed registration survives reopening the database',()=>{
  const directory=mkdtempSync(join(tmpdir(),'club-test-')), filename=join(directory,'db.sqlite');
  let store=openStore(filename);
  try{
    store.seed();
    const user={id:2};
    const service=createServices(store);
    const event=service.list(user)[0];
    const id=service.register(user,event.id);
    store.close();store=openStore(filename);
    assert.equal(createServices(store).list(user)[0].registration,id);
    assert.deepEqual(store.seed(),[]);
  }finally{store.close();rmSync(directory,{recursive:true,force:true});}
});
test('AC-9 member workflow and organizer authorization across HTTP',async t=>{
  const store=openStore(':memory:');
  const accounts=store.seed(), app=createApp(store,{secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));store.close();});
  const base='http://127.0.0.1:'+app.address().port;
  const call=(path,method='GET',cookie='',body)=>fetch(base+path,{
    method,redirect:'manual',headers:{cookie,'content-type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  async function signIn(account){
    const res=await call('/api/login','POST','',account);assert.equal(res.status,200);
    return res.headers.get('set-cookie').split(';')[0];
  }
  assert.equal((await call('/events')).status,302);
  assert.equal((await call('/api/events')).status,401);
  assert.equal((await call('/api/login','POST','',{email:'unknown',password:'incorrect'})).status,401);
  const [org,a,b]=await Promise.all(accounts.map(signIn));
  const events=await (await call('/api/events','GET',a)).json();
  assert.equal(events.length,3); assert.equal(events[0].free,1);
  const endpoint='/api/events/'+events[0].id+'/register';
  const attempts=await Promise.all([a,b].map(cookie=>call(endpoint,'POST',cookie,{})));
  assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);
  const win=attempts[0].status===201?0:1, winner=[a,b][win], other=[b,a][win];
  const signup=await attempts[win].json(), cancel='/api/registrations/'+signup.id;
  assert.equal((await call(endpoint,'POST',winner,{})).status,409);
  assert.equal((await call(cancel,'DELETE','',{})).status,401);
  assert.equal((await call(cancel,'DELETE',other,{})).status,403);
  const full=await (await call('/api/events','GET',winner)).json();
  assert.equal(full[0].free,0); assert.equal(full[0].registration,signup.id);
  assert.equal((await call(cancel,'DELETE',winner,{})).status,200);
  assert.equal((await call(endpoint,'POST',other,{})).status,201);
  const draft={title:'Student Demo',venue:'Lab 4',starts_at:new Date(Date.now()+36e5).toISOString(),capacity:4};
  assert.equal((await call('/api/events','POST',a,draft)).status,403);
  assert.equal((await call('/api/events','POST',org,{...draft,capacity:0})).status,400);
  const created=await call('/api/events','POST',org,draft);
  assert.equal(created.status,201);const {id}=await created.json();
  assert.equal((await call('/api/events/'+id,'PUT',org,{...draft,title:'Updated demo'})).status,200);
  const updated=await (await call('/api/events','GET',a)).json();
  assert.equal(updated.find(row=>row.id===id).title,'Updated demo');
  await call('/api/logout','POST',a,{});
  assert.equal((await call('/api/me','GET',a)).status,401);
});
