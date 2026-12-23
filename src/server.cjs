const http = require('node:http');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {openStore} = require('./data/store.cjs');
const createGeminiClients = require('./model/gemini.cjs');
const {readDemoPasswords} = require('./config/demo-seed.cjs');
const {startupFailure} = require('./config/startup-diagnostics.cjs');
const {createServices,AppError} = require('./services/events.cjs');
const {createGoogleAuth}=require('./auth/google.cjs');
const {createGitHubAuth} = require('./auth/github.cjs');
const {createLoginLimiter} = require('./auth/login-limiter.cjs');
const {createModelClient,createDraftClient,recommend} = require('./model/ollama.cjs');
const assets = new Map([
  ['/client.js',['text/javascript',readFileSync(join(__dirname,'public','client.js'))]],
  ['/style.css',['text/css',readFileSync(join(__dirname,'public','style.css'))]]
]);
const shell = readFileSync(join(__dirname,'public','index.html'));
async function jsonBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new AppError(415,'JSON required.');
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new AppError(403,'Cross-site request refused.');
  let bytes = 0;
  const chunks = [];
  for await(const chunk of req) {
    bytes += chunk.length;
    if(bytes > 4096) throw new AppError(413,'Request is too large.');
    chunks.push(chunk);
  }
  try {
    const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error();
    return obj;
  } catch { throw new AppError(400,'Enter a valid JSON object.'); }
}
function startOAuth(auth,token='') {
  try {return auth.start(token);}
  catch(error) {
    if(error.code==='OAUTH_BUSY') throw new AppError(503,'Too many pending sign-ins. Try again later.');
    throw error;
  }
}
function createApp(store, {secureCookies=true, auth=createGitHubAuth({
  clientId:process.env.GITHUB_CLIENT_ID,clientSecret:process.env.GITHUB_CLIENT_SECRET,origin:process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL
}), modelClient=createModelClient(), loginLimiter=createLoginLimiter(), draftClient=createDraftClient(), recommendationProvider='ollama', google=createGoogleAuth({clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET,origin:process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL})}={}) {
  const events = createServices(store);
  return http.createServer(async(req,res)=>{
    const send=(code,type,data,headers={})=>{
      res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",...headers});
      res.end(data);
    };
    const json=(code,data,headers)=>send(code,'application/json',JSON.stringify(data),headers);
    const cookie=(value,age)=>'club_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secureCookies?'; Secure':'');
    const stateCookie = value => 'club_oauth_state='+value+'; Path=/auth/github; HttpOnly; SameSite=Lax; Max-Age='+(value?600:0)+(secureCookies?'; Secure':'');
    try {
      const url=new URL(req.url,'http://localhost');
      const path=url.pathname;
      const token=(req.headers.cookie||'').match(/(?:^|;\s*)club_session=([\w-]+)/)?.[1] || '';
      const get = req.method==='GET';
      if(get && path==='/health') {
        try {await store.ping();return json(200,{status:'ok',db:'ok'});}
        catch {return json(503,{status:'error',db:'down'});}
      }
      const user = token ? await store.user(token) : null;
      if(get && path==='/api/auth/options') return json(200,{github:auth.enabled,...(google.enabled?{google:true}:{}),...(recommendationProvider==='gemini'?{recommendationProvider}:{})});
      const googleStateCookie=value=>'club_google_state='+value+'; Path=/auth/google; HttpOnly; SameSite=Lax; Max-Age='+(value?600:0)+(secureCookies?'; Secure':'');
      if(get && path==='/auth/google/start') {
        if(!google.enabled) throw new AppError(503,'Google sign-in is not configured.');
        const {state,url:location}=startOAuth(google);
        return send(302,'text/plain','Continue to Google.',{Location:location,'Set-Cookie':googleStateCookie(state)});
      }
      if(get && path==='/auth/google/callback' && google.enabled) {
        try {
          const stateCookieValue=(req.headers.cookie||'').match(/(?:^|;\s*)club_google_state=([\w-]+)/)?.[1];
          const identity=await google.finish(url.searchParams.get('state'),stateCookieValue,url.searchParams.get('code'));
          const account=await store.googleAccount(identity);
          if(account.error) throw Error('Email already registered.');
          const session=await store.issueSession(account.id);
          return send(302,'text/plain','Signed in.',{Location:'/events','Set-Cookie':[googleStateCookie(''),cookie(session,28800)]});
        } catch {
          return send(302,'text/plain','Google sign-in failed.',{Location:'/login?error=google','Set-Cookie':googleStateCookie('')});
        }
      }
      if(get && path==='/auth/github/start') {
        if(!auth.enabled) throw new AppError(503,'GitHub sign-in is not configured.');
        const {state,url:location}=startOAuth(auth);
        return send(302,'text/plain','Continue to GitHub.',{Location:location,'Set-Cookie':stateCookie(state)});
      }
      if(get && path==='/auth/github/callback') {
        try {
          const stateCookieValue=(req.headers.cookie||'').match(/(?:^|;\s*)club_oauth_state=([\w-]+)/)?.[1]||'';
          const {identity,linkToken}=await auth.finish(url.searchParams.get('state'),stateCookieValue,url.searchParams.get('code'));
          const linkingUser=linkToken?await store.user(linkToken):null;
          if(linkToken && !linkingUser) throw Error('Session expired.');
          const account=await store.githubAccount(identity,linkingUser);
          if(account.error) return send(302,'text/plain','Sign-in requires attention.',{Location:'/login?error=github','Set-Cookie':stateCookie('')});
          const session=await store.issueSession(account.id);
          return send(302,'text/plain','Signed in.',{Location:'/events','Set-Cookie':[stateCookie(''),cookie(session,28800)]});
        } catch {
          return send(302,'text/plain','Sign-in failed.',{Location:'/login?error=github','Set-Cookie':stateCookie('')});
        }
      }
      if(get && assets.has(path)) return send(200,...assets.get(path));
      if(get && ['/','/login','/events','/mine','/organize'].includes(path)) {
        if(path!=='/login' && !user) return send(302,'text/plain','Sign in',{Location:'/login'});
        return send(200,'text/html; charset=utf-8',shell);
      }
      if(req.method==='POST' && path==='/api/login') {
        const {email,password}=await jsonBody(req);
        if(typeof email!=='string' || typeof password!=='string' || password.length>256) throw new AppError(400,'Enter email and password.');
        const retryAfter=loginLimiter.attempt(email);
        if(retryAfter) return json(429,{message:'Too many sign-in attempts. Try again later.'},{'Retry-After':String(retryAfter)});
        const session=await store.login(email,password);
        if(!session) throw new AppError(401,'Email or password is incorrect.');
        loginLimiter.reset(email);
        return json(200,{ok:true},{'Set-Cookie':cookie(session,28800)});
      }
      if(!path.startsWith('/api/')) throw new AppError(404,'Page not found.');
      const body=get ? null : await jsonBody(req);
      if(!user) throw new AppError(401,'Please sign in.');
      if(get && path==='/api/me') return json(200,user);
      if(get && path==='/api/events') return json(200,await events.list(user));
      if(req.method==='POST' && path==='/api/auth/github/link') {
        if(!auth.enabled) throw new AppError(503,'GitHub sign-in is not configured.');
        const {state,url:location}=startOAuth(auth,token);
        return json(200,{location},{'Set-Cookie':stateCookie(state)});
      }
      if(req.method==='POST' && path==='/api/recommendations') {
        if(typeof body.preference!=='string' || body.preference.length>200) throw new AppError(400,'Enter a preference of at most 200 characters.');
        return json(200,await recommend(body.preference,await events.list(user),modelClient));
      }
      if(req.method==='POST' && path==='/api/logout') {
        await store.logout(token);return json(200,{ok:true},{'Set-Cookie':cookie('',0)});
      }
      if(req.method==='POST' && path==='/api/events/draft') return json(200,await events.draft(user,body.description,draftClient));
      if(req.method==='POST' && path==='/api/events') return json(201,{id:await events.save(user,body)});
      const match=path.match(/^\/api\/(events|registrations)\/(\d+)(\/register)?$/);
      if(match) {
        const id=Number(match[2]);
        if(!Number.isSafeInteger(id)||id<1) throw new AppError(400,'Invalid record number.');
        if(match[1]==='events' && match[3] && req.method==='POST') return json(201,{id:await events.register(user,id)});
        if(match[1]==='events' && !match[3] && req.method==='PUT') return json(200,{id:await events.save(user,body,id)});
        if(match[1]==='registrations' && !match[3] && req.method==='DELETE') {
          await events.cancel(user,id);return json(200,{ok:true});
        }
      }
      throw new AppError(404,'Endpoint not found.');
    } catch(e) {
      if(!(e instanceof AppError)) console.error('Request failed:',e.code||e.name);
      json(e instanceof AppError?e.status:500,{message:e instanceof AppError?e.message:'Request could not be completed.'});
    }
  });
}
async function main() {
  try {
    if(require('./config/render-secrets.cjs').loadRenderSecrets()) console.log('Using Render .env secret file.');
  } catch {
    console.error('Cannot load Render .env secret file. Make sure it is readable and contains DATABASE_URL.');
    process.exitCode=1;
    return;
  }
  if(!process.env.DATABASE_URL) {console.error('Missing DATABASE_URL. See .env.example.');process.exitCode=1;return;}
  let store,phase='demo configuration';
  try {
    const demoPasswords=readDemoPasswords(process.env);
    phase='database configuration';
    store=openStore();
    phase='database migrations';
    await store.migrate();
    if(process.argv.includes('--seed')) {
      phase='demo seeding';
      const accounts=await store.seed(demoPasswords||undefined);
      if(accounts.length && !demoPasswords) {console.log('Local demo credentials. Keep this output private.');console.table(accounts);}
      else if(accounts.length) console.log('Configured demo accounts created.');
      else console.log('The database already contains accounts.');
      await store.close();
      return;
    }
    if(demoPasswords) {phase='demo seeding';await store.seed(demoPasswords);}
    phase='server startup';
    const secure=process.env.NODE_ENV==='production'||process.env.CODESPACES==='true';
    const port=Number(process.env.PORT||3000);
    createApp(store,{secureCookies:secure,...(process.env.GEMINI_API_KEY?{...createGeminiClients(),recommendationProvider:'gemini'}:{})}).listen(port,'0.0.0.0',()=>console.log('Club Events listening on port '+port));
  } catch(error) {
    if(store) await store.close().catch(()=>{});
    console.error(startupFailure(phase,error));
    process.exitCode=1;
  }
}
if(require.main===module) main().catch(()=>{console.error('Startup configuration is invalid.');process.exitCode=1;});
module.exports={createApp};
