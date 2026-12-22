// Each test gets an isolated schema in a disposable PostgreSQL database.
const {Pool}=require('pg');
const {randomBytes}=require('node:crypto');
const {openStore}=require('../src/data/store.cjs');
async function createTestStore() {
  const url=process.env.TEST_DATABASE_URL;
  if(!url) throw Error('Set TEST_DATABASE_URL to a disposable PostgreSQL database.');
  const schema='test_'+randomBytes(12).toString('hex');
  const admin=new Pool({connectionString:url,connectionTimeoutMillis:5000});
  let store;
  try {
    await admin.query('CREATE SCHEMA '+schema);
    store=openStore(url,{schema});
    await store.migrate();
  } catch(error) {
    if(store) await store.close();
    await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE').catch(()=>{});
    await admin.end();
    throw error;
  }
  return {store,schema,async close(){
    await store.close();
    try {await admin.query('DROP SCHEMA '+schema+' CASCADE');}
    finally {await admin.end();}
  }};
}
module.exports={createTestStore};
