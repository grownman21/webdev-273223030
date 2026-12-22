const test=require('node:test');
const assert=require('node:assert/strict');
const {createTestStore}=require('./db.cjs');
const {createServices}=require('../src/services/events.cjs');

test('AC-2 two concurrent members cannot take the same last place',async()=>{
  const db=await createTestStore();
  try {
    const accounts=await db.store.seed();
    const members=await Promise.all(accounts.slice(1).map(async a=>
      db.store.user(await db.store.login(a.email,a.password))));
    const service=createServices(db.store);
    const event=(await service.list(members[0])).find(e=>e.capacity===1);
    assert.equal(event.free,1);
    const results=await Promise.allSettled(members.map(m=>service.register(m,event.id)));
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    const failure=results.find(r=>r.status==='rejected').reason;
    assert.equal(failure.status,409);
    assert.match(failure.message,/full/i);
    const rows=await Promise.all(members.map(async m=>(await service.list(m)).find(e=>e.id===event.id)));
    assert.equal(rows.filter(r=>r.registration).length,1);
    assert.ok(rows.every(r=>r.free===0));
  } finally {await db.close();}
});
