// Windows rehearsal only. Never reads the production database URL.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const root=path.join(process.env.LOCALAPPDATA,'ClubEvents-273223030');
const data=path.join(root,'data'),key=path.join(root,'database.key');
const bin=path.resolve('node_modules/@embedded-postgres/windows-x64/native/bin');
const run=(name,args)=>execFileSync(path.join(bin,name+'.exe'),args,{windowsHide:true,stdio:'inherit'});
async function main(){
  if(process.argv.includes("--accounts")) return console.table(JSON.parse(fs.readFileSync(path.join(root,"accounts.json"),"utf8")));
  fs.mkdirSync(root,{recursive:true});
  if(process.argv.includes('--stop')) return run('pg_ctl',['-D',data,'-m','fast','stop']);
  if(!fs.existsSync(key)) fs.writeFileSync(key,randomBytes(24).toString('hex'),{flag:'wx'});
  if(!fs.existsSync(path.join(data,'PG_VERSION'))) run('initdb',['-D',data,'-U','postgres','-A','scram-sha-256','--pwfile='+key,'--locale=C','-E','UTF8']);
  if(!fs.existsSync(path.join(data,'postmaster.pid'))) run('pg_ctl',['-D',data,'-l',path.join(root,'postgres.log'),'-o','-h 127.0.0.1 -p 55439','-w','start']);
  const url='postgres://postgres:'+fs.readFileSync(key,'utf8')+'@127.0.0.1:55439/';
  const {Client}=require('pg');
  const admin=new Client({connectionString:url+'postgres'});
  await admin.connect();
  try{for(const name of ['club_demo','club_test']){
    if(!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[name])).rowCount) await admin.query('CREATE DATABASE '+name);
  }}finally{await admin.end();}
  const store=require('./src/data/store.cjs').openStore(url+'club_demo');
  try{
    await store.migrate();
    const accounts=await store.seed();
    const file=path.join(root,'accounts.json');
    if(accounts.length) fs.writeFileSync(file,JSON.stringify(accounts));
    const users=JSON.parse(fs.readFileSync(file,'utf8'));
    for(const user of users) {
      const session=await store.login(user.email,user.password);
      if(!session) throw Error('Demo login failed');
      await store.logout(session);
    }
    const token=await store.login(users[0].email,users[0].password);
    const envPath='.env';
    const envText=fs.existsSync(envPath)?fs.readFileSync(envPath,'utf8'):'';
    const updated=envText.split(/\r?\n/).filter(line=>!/^\s*(?:export\s+)?(?:DEMO_DATABASE_URL|TEST_DATABASE_URL|CLUB_SESSION_TOKEN)\s*=/.test(line)).join('\n').trimEnd();
    fs.writeFileSync(envPath,updated+'\nDEMO_DATABASE_URL='+url+'club_demo\nTEST_DATABASE_URL='+url+'club_test\nCLUB_SESSION_TOKEN='+token+'\n');
    if(process.argv.includes('--check')){console.log('Verified all three local logins');await store.close();return;}
    const useGemini=process.argv.includes("--gemini");
    const port=useGemini?3031:3030;
    if(useGemini) process.env.APP_ORIGIN='http://127.0.0.1:3031';
    const app=require('./src/server.cjs').createApp(store,{secureCookies:false,...(useGemini?require('./src/model/gemini.cjs')():{})});
    app.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port+'/login • Keep passwords off the projector'));
  }catch(e){await store.close();throw e;}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
