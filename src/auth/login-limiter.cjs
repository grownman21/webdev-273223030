const {createHash}=require('node:crypto');

// A bounded, per-account limiter for a single application instance.
function createLoginLimiter({now=Date.now,maxAttempts=10,windowMs=900000,maxKeys=10000}={}) {
  const entries=new Map();
  const key=email=>createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
  function attempt(email) {
    const time=now(), id=key(email);
    let entry=entries.get(id);
    if(entry && entry.until<=time) {entries.delete(id);entry=null;}
    if(!entry) {
      if(entries.size>=maxKeys) {
        for(const [k,v] of entries) if(v.until<=time) entries.delete(k);
        if(entries.size>=maxKeys) return Math.ceil(windowMs/1000);
      }
      entry={count:0,until:time+windowMs};
      entries.set(id,entry);
    }
    if(entry.count>=maxAttempts) return Math.max(1,Math.ceil((entry.until-time)/1000));
    entry.count++;
    return 0;
  }
  function reset(email) {entries.delete(key(email));}
  return {attempt,reset};
}
module.exports={createLoginLimiter};
