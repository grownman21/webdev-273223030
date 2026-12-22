// Club Events MCP server. All actions use the same services as the HTTP API.
const readline = require('node:readline');
const {openStore} = require('../src/data/store.cjs');
const {createDraftClient} = require('../src/model/ollama.cjs');
const {createServices} = require('../src/services/events.cjs');

const tools = [
  {name:'list_events',description:'List upcoming events and the signed-in member’s registrations.',
    inputSchema:{type:'object',properties:{}}},
  {name:'register_event',description:'Register the signed-in member for an available event.',
    inputSchema:{type:'object',properties:{eventId:{type:'integer',minimum:1}},required:['eventId']}},
  {name:'cancel_registration',description:'Cancel a registration owned by the signed-in member.',
    inputSchema:{type:'object',properties:{registrationId:{type:'integer',minimum:1}},required:['registrationId']}},
  {name:'draft_event',description:'Draft event details for organizer review without saving.',
    inputSchema:{type:'object',properties:{description:{type:'string',maxLength:500}},required:['description']}},
  {name:'create_event',description:'Create an event for the signed-in organizer’s club.',
    inputSchema:{type:'object',properties:{title:{type:'string'},venue:{type:'string'},
      starts_at:{type:'string'},capacity:{type:'integer',minimum:1}},required:['title','venue','starts_at','capacity']}}
];
function createHandler(store, token, {draftClient=createDraftClient()}={}) {
  const service=createServices(store);
  const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const result=(id,value)=>({jsonrpc:'2.0',id,result:value});
  const toolResult=(id,value,isError=false)=>result(id,{content:[{type:'text',text:typeof value==='string'?value:JSON.stringify(value)}],isError});
  return async msg=>{
    if(!msg || msg.jsonrpc!=='2.0' || typeof msg.method!=='string') return error(msg?.id??null,-32600,'Invalid request');
    const {id,method,params={}}=msg;
    if(id===undefined) return null;
    if(method==='initialize') return result(id,{protocolVersion:params.protocolVersion||'2024-11-05',
      capabilities:{tools:{}},serverInfo:{name:'club-events',version:'1.0.0'}});
    if(method==='tools/list') return result(id,{tools});
    if(method!=='tools/call') return error(id,-32601,'Unknown method');
    const {name,arguments:args={}}=params;
    if(!tools.some(t=>t.name===name)) return error(id,-32602,'Unknown tool');
    try {
      const user=token?await store.user(token):null;
      if(name==='list_events') return toolResult(id,await service.list(user));
      if(name==='draft_event') return toolResult(id,await service.draft(user,args.description,draftClient));
      if(name==='create_event') return toolResult(id,{id:await service.save(user,args)});
      const value=name==='register_event'?args.eventId:args.registrationId;
      if(!Number.isSafeInteger(value)||value<1) return toolResult(id,'A positive record number is required.',true);
      if(name==='register_event') return toolResult(id,{id:await service.register(user,value)});
      await service.cancel(user,value);
      return toolResult(id,{ok:true});
    } catch(e) {return toolResult(id,e.status?e.message:'Request could not be completed.',true);}
  };
}
async function main() {
  const token=process.env.CLUB_SESSION_TOKEN;
  if(!token) throw Error('A local session token is required.');
  const demoMode=process.argv.includes('--demo');
  if(demoMode&&!process.env.DEMO_DATABASE_URL) throw Error('Start the local demo first.');
  const store=openStore(demoMode?process.env.DEMO_DATABASE_URL:undefined);
  if(!await store.user(token)) {await store.close();throw Error('Session is invalid.');}
  const handle=createHandler(store,token);
  const lines=readline.createInterface({input:process.stdin});
  let pending=Promise.resolve();
  lines.on('line',line=>{
    pending=pending.then(async()=>{
      let reply;
      try{reply=await handle(JSON.parse(line));}
      catch{reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}};}
      if(reply) process.stdout.write(JSON.stringify(reply)+'\n');
    });
  });
  lines.on('close',()=>{pending.finally(()=>store.close());});
}
if(require.main===module) main().catch(()=>{console.error('Club Events MCP could not start. Check database and session configuration.');process.exitCode=1;});
module.exports={createHandler};
