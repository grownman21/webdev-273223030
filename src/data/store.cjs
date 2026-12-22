const {DatabaseSync} = require('node:sqlite');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {randomBytes, scryptSync, scrypt, timingSafeEqual, createHash} = require('node:crypto');
const {promisify} = require('node:util');
const derive = promisify(scrypt);
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + '.' + scryptSync(password, salt, 64).toString('hex');
}
const fingerprint = token => createHash('sha256').update(token).digest('hex');
function openStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  db.exec(readFileSync(join(__dirname, 'migrations', '001-initial.sql'), 'utf8'));
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const eventSql = 'SELECT e.*, (SELECT count(*) FROM registrations r WHERE r.event_id=e.id) AS taken FROM events e';
  const dummy = hashPassword(randomBytes(24).toString('hex'));
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  function seed() {
    return transaction(() => {
      if (one('SELECT id FROM users LIMIT 1')) return [];
      run('INSERT INTO clubs VALUES(1,?)','TU Computing Club');
      const accounts = [];
      for (const [email, club] of [['organizer@example.test',1],['marc@example.test',null],['member@example.test',null]]) {
        const password = randomBytes(14).toString('base64url');
        run('INSERT INTO users(email,hash,club_id) VALUES(?,?,?)',email,hashPassword(password),club);
        accounts.push({email,password});
      }
      const names = ['Web Architecture Workshop','Robotics Open Lab','Student Project Night'];
      names.forEach((name,i) => run('INSERT INTO events(club_id,title,venue,starts_at,capacity) VALUES(1,?,?,?,?)',
        name, 'Lab ' + (201+i), new Date(Date.now()+(i+1)*86400000).toISOString(), [1,8,12][i]));
      return accounts;
    });
  }
  function issueSession(id) {
    const token = randomBytes(32).toString('base64url');
    run('DELETE FROM sessions WHERE expires<=?',Date.now());
    run('INSERT INTO sessions VALUES(?,?,?)',fingerprint(token),id,Date.now()+8*3600000);
    return token;
  }
  function githubAccount(identity, linkingUser = null) {
    return transaction(() => {
      const known = one('SELECT member_id FROM github_identities WHERE github_id=?',identity.id);
      if (known) {
        if (linkingUser && known.member_id !== linkingUser.id) return {error:'This GitHub account is already linked.'};
        return {id:known.member_id};
      }
      const existing = one('SELECT id FROM users WHERE email=?',identity.email);
      if (linkingUser) {
        const linked = one('SELECT github_id FROM github_identities WHERE member_id=?',linkingUser.id);
        if (linked) return {error:'This account already has a GitHub connection.'};
        run('INSERT INTO github_identities VALUES(?,?)',identity.id,linkingUser.id);
        return {id:linkingUser.id};
      }
      if (existing) return {error:'Sign in with your password first, then link GitHub.'};
      const id = Number(run('INSERT INTO users(email,hash,club_id) VALUES(?,?,NULL)',
        identity.email,hashPassword(randomBytes(32).toString('hex'))).lastInsertRowid);
      run('INSERT INTO github_identities VALUES(?,?)',identity.id,id);
      return {id};
    });
  }
  async function login(email,password) {
    const row = one('SELECT * FROM users WHERE email=?', email.trim().toLowerCase());
    const [salt, hex] = (row?.hash || dummy).split('.');
    const matches = timingSafeEqual(await derive(password,salt,64),Buffer.from(hex,'hex'));
    if (!row || !matches) return null;
    return issueSession(row.id);
  }
  return {
    transaction, seed, login, issueSession, githubAccount, close:()=>db.close(),
    user: token => one('SELECT u.id,u.email,u.club_id FROM sessions s JOIN users u ON u.id=s.member_id WHERE s.fingerprint=? AND s.expires>?',fingerprint(token),Date.now()),
    logout: token => run('DELETE FROM sessions WHERE fingerprint=?',fingerprint(token)),
    upcoming: (user,now) => db.prepare('SELECT e.*, c.name AS club, e.capacity-(SELECT count(*) FROM registrations r WHERE r.event_id=e.id) AS free, (SELECT id FROM registrations r WHERE r.event_id=e.id AND r.member_id=?) AS registration FROM events e JOIN clubs c ON c.id=e.club_id WHERE e.starts_at>? ORDER BY e.starts_at,e.id').all(user,now),
    getEvent: id => one(eventSql+' WHERE e.id=?',id),
    findRegistration: (user,id) => one('SELECT id FROM registrations WHERE member_id=? AND event_id=?',user,id),
    addRegistration: (user,id) => Number(run('INSERT INTO registrations(member_id,event_id) VALUES(?,?)',user,id).lastInsertRowid),
    getRegistration: id => one('SELECT * FROM registrations WHERE id=?',id),
    removeRegistration: id => run('DELETE FROM registrations WHERE id=?',id),
    addEvent: (club,values) => Number(run('INSERT INTO events(club_id,title,venue,starts_at,capacity) VALUES(?,?,?,?,?)',club,...values).lastInsertRowid),
    editEvent: (id,values) => run('UPDATE events SET title=?,venue=?,starts_at=?,capacity=? WHERE id=?',...values,id)
  };
}
module.exports = {openStore};
