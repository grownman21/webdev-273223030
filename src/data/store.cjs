const {Pool}=require('pg');
const {readFileSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const {randomBytes,scryptSync,scrypt,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');
const derive=promisify(scrypt);
function hashPassword(password) {
  const salt=randomBytes(16).toString('hex');
  return salt+'.'+scryptSync(password,salt,64).toString('hex');
}
const fingerprint=token=>createHash('sha256').update(token).digest('hex');
const dummy=hashPassword(randomBytes(24).toString('hex'));

function openStore(connectionString=process.env.DATABASE_URL,{schema='public'}={}) {
  if(!connectionString) throw Error('Missing DATABASE_URL. See .env.example.');
  if(!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) throw Error('Invalid database schema.');
  const pool=new Pool({connectionString,options:schema==='public'?undefined:'-c search_path='+schema,
    connectionTimeoutMillis:5000,query_timeout:7000,max:10});
  pool.on('error',()=>console.error('An idle database connection failed.'));
  const query=(sql,args=[])=>pool.query(sql,args);
  async function transaction(fn) {
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      const value=await fn(scoped(client,true));
      await client.query('COMMIT');
      return value;
    } catch(error) {
      await client.query('ROLLBACK').catch(()=>{});
      throw error;
    } finally {client.release();}
  }
  function scoped(client,locked=false) {
    const q=(sql,args=[])=>client.query(sql,args);
    const one=async(sql,args=[]) => (await q(sql,args)).rows[0];
    const eventSql='SELECT e.*, (SELECT count(*)::int FROM registrations r WHERE r.event_id=e.id) AS taken FROM events e WHERE e.id=$1';
    return {
      query:q,
      async getEvent(id) {
        if(locked) await q('SELECT id FROM events WHERE id=$1 FOR UPDATE',[id]);
        return one(eventSql,[id]);
      },
      findRegistration:(user,id)=>one('SELECT id FROM registrations WHERE member_id=$1 AND event_id=$2',[user,id]),
      async addRegistration(user,id) {
        return (await one('INSERT INTO registrations(member_id,event_id) VALUES($1,$2) RETURNING id',[user,id])).id;
      },
      getRegistration:id=>one('SELECT * FROM registrations WHERE id=$1'+(locked?' FOR UPDATE':''),[id]),
      removeRegistration:id=>q('DELETE FROM registrations WHERE id=$1',[id]),
      async addEvent(club,[title,venue,start,capacity,summary='',tags=[]]) {
        return (await one('INSERT INTO events(club_id,title,venue,starts_at,capacity,summary,tags) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
          [club,title,venue,start,capacity,summary,tags])).id;
      },
      editEvent:(id,[title,venue,start,capacity,summary,tags])=>q(
        'UPDATE events SET title=$1,venue=$2,starts_at=$3,capacity=$4,summary=$5,tags=$6 WHERE id=$7',
        [title,venue,start,capacity,summary,tags,id]),
      async upcoming(user,now) {
        return (await q('SELECT e.id,e.club_id,e.title,e.venue,e.starts_at,e.capacity,e.summary,e.tags,c.name AS club, (e.capacity-(SELECT count(*) FROM registrations r WHERE r.event_id=e.id))::int AS free, (SELECT id FROM registrations r WHERE r.event_id=e.id AND r.member_id=$1) AS registration FROM events e JOIN clubs c ON c.id=e.club_id WHERE e.starts_at>$2 ORDER BY e.starts_at,e.id',[user,now])).rows;
      }
    };
  }
  async function migrate() {
    await transaction(async tx=>{
      await tx.query('SELECT pg_advisory_xact_lock(742894, 0)');
      await tx.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
      const dir=join(__dirname,'migrations');
      for(const name of readdirSync(dir).filter(n=>/^\d+-postgres-.*\.sql$/.test(n)).sort()) {
        const exists=await tx.query('SELECT name FROM schema_migrations WHERE name=$1',[name]);
        if(exists.rowCount) continue;
        await tx.query(readFileSync(join(dir,name),'utf8'));
        await tx.query('INSERT INTO schema_migrations(name) VALUES($1)',[name]);
      }
    });
  }
  async function seed(passwords) {
    return transaction(async tx=>{
      await tx.query('SELECT pg_advisory_xact_lock(742894, 1)');
      if((await tx.query('SELECT id FROM users LIMIT 1')).rowCount) return [];
      const club=(await tx.query('INSERT INTO clubs(name) VALUES($1) RETURNING id',['TU Computing Club'])).rows[0].id;
      const accounts=[];
      for(const [index,[email,role]] of [['organizer@example.test',club],['marc@example.test',null],['member@example.test',null]].entries()) {
        const password=passwords?passwords[index]:randomBytes(14).toString('base64url');
        await tx.query('INSERT INTO users(email,hash,club_id) VALUES($1,$2,$3)',[email,hashPassword(password),role]);
        accounts.push({email,password});
      }
      const names=['Web Architecture Workshop','Robotics Open Lab','Student Project Night'];
      for(const [i,name] of names.entries()) {
        await tx.addEvent(club,[name,'Lab '+(201+i),new Date(Date.now()+(i+1)*86400000).toISOString(),[1,8,12][i]]);
      }
      return accounts;
    });
  }
  async function issueSession(id) {
    const token=randomBytes(32).toString('base64url');
    await query('DELETE FROM sessions WHERE expires<=$1',[Date.now()]);
    await query('INSERT INTO sessions(fingerprint,member_id,expires) VALUES($1,$2,$3)',[fingerprint(token),id,Date.now()+8*3600000]);
    return token;
  }
  async function login(email,password) {
    const row=(await query('SELECT * FROM users WHERE email=$1',[email.trim().toLowerCase()])).rows[0];
    const [salt,hex]=(row?.hash||dummy).split('.');
    const matches=timingSafeEqual(await derive(password,salt,64),Buffer.from(hex,'hex'));
    return row && matches ? issueSession(row.id) : null;
  }
  async function githubAccount(identity,linkingUser=null) {
    if(linkingUser && linkingUser.email!==identity.email) return {error:'Verified email must match the local account.'};
    return transaction(async tx=>{
      const known=(await tx.query('SELECT member_id FROM github_identities WHERE github_id=$1',[identity.id])).rows[0];
      if(known) {
        if(linkingUser && known.member_id!==linkingUser.id) return {error:'This GitHub account is already linked.'};
        return {id:known.member_id};
      }
      const existing=(await tx.query('SELECT id FROM users WHERE email=$1',[identity.email])).rows[0];
      if(linkingUser) {
        const linked=(await tx.query('SELECT github_id FROM github_identities WHERE member_id=$1',[linkingUser.id])).rows[0];
        if(linked) return {error:'This account already has a GitHub connection.'};
        await tx.query('INSERT INTO github_identities(github_id,member_id) VALUES($1,$2)',[identity.id,linkingUser.id]);
        return {id:linkingUser.id};
      }
      if(existing) return {error:'Sign in with your password first, then link GitHub.'};
      const id=(await tx.query('INSERT INTO users(email,hash,club_id) VALUES($1,$2,NULL) RETURNING id',
        [identity.email,hashPassword(randomBytes(32).toString('hex'))])).rows[0].id;
      await tx.query('INSERT INTO github_identities(github_id,member_id) VALUES($1,$2)',[identity.id,id]);
      return {id};
    });
  }
  async function googleAccount(identity) {
    return transaction(async tx=>{
      const known=(await tx.query('SELECT member_id FROM google_identities WHERE google_sub=$1',[identity.id])).rows[0];
      if(known) return {id:known.member_id};
      const user=(await tx.query('INSERT INTO users(email,hash,club_id) VALUES($1,$2,NULL) ON CONFLICT(email) DO NOTHING RETURNING id',
        [identity.email,hashPassword(randomBytes(32).toString('hex'))])).rows[0];
      if(!user) return {error:'Email already registered.'};
      await tx.query('INSERT INTO google_identities(google_sub,member_id) VALUES($1,$2)',[identity.id,user.id]);
      return user;
    });
  }
  return {...scoped(pool),transaction,migrate,seed,login,issueSession,githubAccount,googleAccount,
    ping:()=>query('SELECT 1'),close:()=>pool.end(),
    user:async token=>(await query('SELECT u.id,u.email,u.club_id FROM sessions s JOIN users u ON u.id=s.member_id WHERE s.fingerprint=$1 AND s.expires>$2',[fingerprint(token),Date.now()])).rows[0],
    logout:token=>query('DELETE FROM sessions WHERE fingerprint=$1',[fingerprint(token)])};
}
module.exports={openStore};
