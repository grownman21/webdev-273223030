const test=require('node:test');
const assert=require('node:assert/strict');
const {readDemoPasswords}=require('../src/config/demo-seed.cjs');
const {createTestStore}=require('./db.cjs');

test('Demo seeding is opt-in and requires three distinct private passwords',()=>{
  assert.equal(readDemoPasswords({}),null);
  const env={SEED_DEMO_DATA:'true',DEMO_ORGANIZER_PASSWORD:'organizer-test-1234',
    DEMO_MEMBER_PASSWORD:'member-test-123456',DEMO_OTHER_PASSWORD:'other-test-1234567'};
  assert.deepEqual(readDemoPasswords(env),[env.DEMO_ORGANIZER_PASSWORD,env.DEMO_MEMBER_PASSWORD,env.DEMO_OTHER_PASSWORD]);
  assert.throws(()=>readDemoPasswords({...env,DEMO_OTHER_PASSWORD:''}));
  assert.throws(()=>readDemoPasswords({...env,DEMO_OTHER_PASSWORD:env.DEMO_MEMBER_PASSWORD}));
  assert.throws(()=>readDemoPasswords({...env,DEMO_OTHER_PASSWORD:'x'.repeat(257)}));
});

test('Configured demo accounts can sign in and existing accounts are preserved',async()=>{
  const db=await createTestStore();
  try {
    const passwords=['organizer-test-1234','member-test-123456','other-test-1234567'];
    const accounts=await db.store.seed(passwords);
    assert.deepEqual(accounts.map(a=>a.password),passwords);
    for(const account of accounts) assert.ok(await db.store.login(account.email,account.password));
    assert.deepEqual(await db.store.seed(['different','different','different']),[]);
    assert.ok(await db.store.login(accounts[0].email,passwords[0]));
  } finally {await db.close();}
});
