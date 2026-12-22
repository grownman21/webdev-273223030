const {randomBytes,createHash}=require('node:crypto');

function createGoogleAuth({clientId,clientSecret,origin,fetcher=fetch}={}) {
  const enabled=Boolean(clientId&&clientSecret&&origin);
  const redirectUri=origin+'/auth/google/callback';
  const pending=new Map();
  function start() {
    for(const [state,entry] of pending) if(entry.expires<=Date.now()) pending.delete(state);
    if(pending.size>=1000) throw Object.assign(Error('Too many pending sign-ins.'),{code:'OAUTH_BUSY'});
    const state=randomBytes(32).toString('base64url');
    const verifier=randomBytes(32).toString('base64url');
    pending.set(state,{verifier,expires:Date.now()+600000});
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:'code',
      scope:'openid email',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method:'S256'}).toString();
    return {state,url:url.href};
  }
  async function finish(state,cookieState,code) {
    if(!state||state!==cookieState||!code) throw Error('Invalid sign-in request.');
    const entry=pending.get(state);
    pending.delete(state);
    if(!entry||entry.expires<=Date.now()) throw Error('Sign-in expired.');
    const token=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',
      body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,
        code,code_verifier:entry.verifier,grant_type:'authorization_code'}),signal:AbortSignal.timeout(8000)});
    if(!token.ok) throw Error('Google token exchange failed.');
    const {access_token}=await token.json();
    if(typeof access_token!=='string'||!access_token) throw Error('Missing Google access token.');
    const profile=await fetcher('https://openidconnect.googleapis.com/v1/userinfo',{
      headers:{Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(8000)});
    if(!profile.ok) throw Error('Google profile unavailable.');
    const {sub,email,email_verified}=await profile.json();
    if(typeof sub!=='string'||!sub||typeof email!=='string'||!email.trim()||email_verified!==true) {
      throw Error('A verified Google email is required.');
    }
    return {id:sub,email:email.trim().toLowerCase()};
  }
  return {enabled,start,finish};
}
module.exports={createGoogleAuth};
