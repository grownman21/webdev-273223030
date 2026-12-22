// The model runs on the same machine as the application.
const MODEL = 'llama3.2';
function createModelClient(base = process.env.OLLAMA_URL || 'http://127.0.0.1:11434', fetcher=fetch) {
  const url = new URL(base);
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.protocol !== 'http:') {
    throw Error('The model must run on the local machine.');
  }
  return async (query, events) => {
    const response = await fetcher(url.origin+'/api/generate',{
      method:'POST',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.timeout(2500),
      body:JSON.stringify({model:MODEL,stream:false,format:'json',
        prompt:'Rank up to three event IDs for this preference. Return JSON {"ids":[number]}. Preference and events: '+
          JSON.stringify({preference:query,events:events.map(({id,title})=>({id,title}))})})
    });
    if (!response.ok) throw Error('Model unavailable.');
    return JSON.parse((await response.json()).response).ids;
  };
}
async function recommend(query, events, client) {
  const available = events.filter(e=>e.free>0 && !e.registration);
  const fallback = ()=>available.slice(0,3).map(e=>e.id);
  if (!available.length) return {ids:[],source:'default'};
  try {
    const ids = await client(query,available);
    if (!Array.isArray(ids) || !ids.length || ids.some(id=>!available.some(e=>e.id===id))) {
      return {ids:fallback(),source:'default'};
    }
    return {ids:[...new Set(ids)].slice(0,3),source:'model'};
  } catch {
    return {ids:fallback(),source:'default'};
  }
}
module.exports={createModelClient,recommend};
