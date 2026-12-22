const {openStore}=require('./data/store.cjs');
async function main() {
  const store=openStore();
  try {await store.migrate();console.log('Database migrations are up to date.');}
  finally {await store.close();}
}
main().catch(()=>{console.error('Migration failed. Check DATABASE_URL and database availability.');process.exitCode=1;});
