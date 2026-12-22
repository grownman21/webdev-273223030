const {EVENT_TAGS}=require('../domain/event-tags.cjs');
const MODEL='llama3.2';

// All model traffic stays on the application machine.
function createGenerator(base=process.env.OLLAMA_URL||'http://127.0.0.1:11434',fetcher=fetch) {
  const url=new URL(base);
  if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.protocol!=='http:') {
    throw Error('The model must run on the local machine.');
  }
  return async prompt=>{
    const response=await fetcher(url.origin+'/api/generate',{
      method:'POST',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.timeout(30000),
      body:JSON.stringify({model:MODEL,stream:false,format:'json',prompt})
    });
    if(!response.ok) throw Error('Model unavailable.');
    return JSON.parse((await response.json()).response);
  };
}
function createModelClient(base,fetcher) {
  const generate=createGenerator(base,fetcher);
  return async (query,events)=>{
    const result=await generate('Rank up to three event IDs for this preference. Return JSON {"ids":[number]}. Preference and events: '+
      JSON.stringify({preference:query,events:events.map(({id,title})=>({id,title}))}));
    return result.ids;
  };
}
function createDraftClient(base,fetcher) {
  const generate=createGenerator(base,fetcher);
  return description=>generate('Draft a club event from the following description. Return JSON with title (up to 120 characters), '+
    'summary (up to 500 characters), and tags (up to five values from '+EVENT_TAGS.join(', ')+'). Description: '+
    JSON.stringify(description));
}
async function recommend(query,events,client) {
  const available=events.filter(e=>e.free>0&&!e.registration);
  const fallback=()=>available.slice(0,3).map(e=>e.id);
  if(!available.length) return {ids:[],source:'default'};
  try {
    const ids=await client(query,available);
    if(!Array.isArray(ids)||!ids.length||ids.some(id=>!available.some(e=>e.id===id))) {
      return {ids:fallback(),source:'default'};
    }
    return {ids:[...new Set(ids)].slice(0,3),source:'model'};
  } catch {return {ids:fallback(),source:'default'};}
}
async function draftEvent(description,client) {
  const fallback=()=>({title:description.slice(0,120),summary:description,tags:[],source:'default'});
  try {
    const result=await client(description);
    if(!result || typeof result.title!=='string' || !result.title.trim() || result.title.length>120 ||
       typeof result.summary!=='string' || !result.summary.trim() || result.summary.length>500 ||
       !Array.isArray(result.tags) || result.tags.length>5 ||
       result.tags.some(tag=>!EVENT_TAGS.includes(tag)) || new Set(result.tags).size!==result.tags.length) return fallback();
    return {title:result.title.trim(),summary:result.summary.trim(),tags:result.tags,source:'model'};
  } catch {return fallback();}
}
module.exports={createModelClient,createDraftClient,recommend,draftEvent};
