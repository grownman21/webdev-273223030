const test=require('node:test');
const assert=require('node:assert/strict');
const {openStore}=require('../src/data/store.cjs');
const {createTestStore}=require('./db.cjs');
const {createApp}=require('../src/server.cjs');
const {createServices}=require('../src/services/events.cjs');

test('AC-8 a committed registration survives reopening the database',async()=>{
  const db=await createTestStore(), store=db.store;
  let reopened;
  try {
    await store.seed();
    const user={id:2}, service=createServices(store);
    const event=(await service.list(user))[0];
    const id=await service.register(user,event.id);
    reopened=openStore(process.env.TEST_DATABASE_URL,{schema:db.schema});
    assert.equal((await createServices(reopened).list(user))[0].registration,id);
    assert.deepEqual(await reopened.seed(),[]);
  } finally {if(reopened) await reopened.close();await db.close();}
});

test('Database health and invalid requests return safe responses',async t=>{
  const app=createApp({ping:async()=>{throw Error('offline');}},{secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const response=await fetch('http://127.0.0.1:'+app.address().port+'/health');
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{status:'error',db:'down'});
});

test('AC-9 member workflow and organizer authorization across HTTP',async t=>{
  const db=await createTestStore(), store=db.store;
  const accounts=await store.seed(), app=createApp(store,{secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));await db.close();});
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
  const health=await call('/health');
  assert.deepEqual(await health.json(),{status:'ok',db:'ok'});
  const malformed=await fetch(base+'/api/events',{method:'POST',headers:{'content-type':'application/json'},body:'{not json'});
  assert.equal(malformed.status,400);
  await store.query("ALTER TABLE events ADD COLUMN internal_test_marker TEXT DEFAULT 'synthetic'");
  const events=await (await call('/api/events','GET',a)).json();
  assert.deepEqual(Object.keys(events[0]).sort(),['id','club_id','title','venue','starts_at','capacity','summary','tags','club','free','registration'].sort());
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

