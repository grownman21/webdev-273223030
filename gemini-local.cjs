const fs=require('node:fs');
const {parseEnv}=require('node:util');
const {EVENT_TAGS}=require('./src/domain/event-tags.cjs');
function gemini(fetcher=fetch){
  async function generate(prompt){
    const {GEMINI_API_KEY:key,GEMINI_MODEL:model='gemini-3.1-flash-lite'}=parseEnv(fs.readFileSync('.env.gemini','utf8'));
    if(!key?.trim()||!/^gemini-[a-z0-9.-]+$/.test(model)) throw Error('Check .env.gemini');
    const r=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}})
    });
    if(!r.ok){console.warn('Gemini HTTP',r.status);throw Error('Gemini unavailable');}
    const data=await r.json();
    return JSON.parse(data.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text).join(''));
  }
  return {
    modelClient:async(preference,events)=>(await generate('Rank up to 3 matching event IDs. Return JSON {"ids":[number]}. Input: '+JSON.stringify({preference,events:events.map(({id,title})=>({id,title}))}))).ids,
    draftClient:description=>generate('Return JSON with title (120 chars maximum), summary (500 chars maximum) and tags (array of up to five distinct strings from '+EVENT_TAGS.join(', ')+'). Description: '+JSON.stringify(description))
  };
}
module.exports=gemini;
