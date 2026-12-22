// Demo credentials are optional and are never logged during application startup.
function readDemoPasswords(env) {
  if(env.SEED_DEMO_DATA!=='true') return null;
  const passwords=[env.DEMO_ORGANIZER_PASSWORD,env.DEMO_MEMBER_PASSWORD,env.DEMO_OTHER_PASSWORD];
  if(passwords.some(p=>typeof p!=='string'||p.length<12||p.length>256) || new Set(passwords).size!==3) {
    throw Error('Demo seeding requires three distinct passwords of 12 to 256 characters.');
  }
  return passwords;
}
module.exports={readDemoPasswords};
