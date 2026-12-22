const {randomBytes,createHash} = require('node:crypto');

function createGitHubAuth({clientId, clientSecret, origin, fetcher=fetch, clock=Date.now, maxPending=1000}={}) {
  const pending = new Map();
  const enabled = Boolean(clientId && clientSecret && origin);
  function start(linkToken = '') {
    if (!enabled) throw Error('GitHub sign-in is not configured.');
    for (const [key,value] of pending) if (value.expires <= clock()) pending.delete(key);
    if(pending.size>=maxPending) {
      const error=Error('Too many pending sign-ins. Try again later.');error.code='OAUTH_BUSY';throw error;
    }
    const state = randomBytes(32).toString('base64url');
    const verifier=randomBytes(32).toString('base64url');
    const challenge=createHash('sha256').update(verifier).digest('base64url');
    pending.set(state,{expires:clock()+600000,linkToken,verifier});
    const url = new URL('https://github.com/login/oauth/authorize');
    url.search = new URLSearchParams({client_id:clientId,redirect_uri:origin+'/auth/github/callback',
      scope:'read:user user:email',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
    return {state,url:url.toString()};
  }
  async function finish(state, cookieState, code) {
    if (!state || state !== cookieState || !code) throw Error('Invalid sign-in request.');
    const entry = pending.get(state);
    pending.delete(state);
    if (!entry || entry.expires <= clock()) throw Error('Sign-in expired.');
    const response = await fetcher('https://github.com/login/oauth/access_token',{
      method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},
      body:JSON.stringify({client_id:clientId,client_secret:clientSecret,code,code_verifier:entry.verifier,redirect_uri:origin+'/auth/github/callback'}),
      signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) throw Error('GitHub sign-in failed.');
    const token = (await response.json()).access_token;
    if (!token) throw Error('GitHub sign-in failed.');
    const options = {headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
      'User-Agent':'Club-Events'},signal:AbortSignal.timeout(8000)};
    const [profile,emails] = await Promise.all([
      fetcher('https://api.github.com/user',options),fetcher('https://api.github.com/user/emails',options)
    ]);
    if (!profile.ok || !emails.ok) throw Error('GitHub profile unavailable.');
    const account = await profile.json(), addresses = await emails.json();
    const email = addresses.find(e=>e.primary && e.verified)?.email;
    if (!account.id || !email) throw Error('A verified primary email is required.');
    return {identity:{id:String(account.id),email:email.trim().toLowerCase()},linkToken:entry.linkToken};
  }
  return {enabled,start,finish};
}
module.exports = {createGitHubAuth};
