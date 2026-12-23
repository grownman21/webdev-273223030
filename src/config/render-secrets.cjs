const {readFileSync}=require('node:fs');
const {parseEnv}=require('node:util');

const keys=['DATABASE_URL','APP_ORIGIN','GEMINI_API_KEY','GEMINI_MODEL',
  'GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GITHUB_CLIENT_ID','GITHUB_CLIENT_SECRET',
  'SEED_DEMO_DATA','DEMO_ORGANIZER_PASSWORD','DEMO_MEMBER_PASSWORD','DEMO_OTHER_PASSWORD'];

function loadRenderSecrets(env=process.env,read=readFileSync) {
  let settings;
  try {settings=parseEnv(read('/etc/secrets/.env','utf8'));}
  catch(error) {
    if(error.code==='ENOENT') return false;
    throw error;
  }
  if(!settings.DATABASE_URL?.trim()) throw Error('DATABASE_URL missing from Render secret file.');
  for(const key of keys) {
    if(Object.hasOwn(settings,key)) env[key]=settings[key];
    else delete env[key];
  }
  return true;
}
module.exports={loadRenderSecrets};
