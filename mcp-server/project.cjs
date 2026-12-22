// Club Events MCP server. All actions use the same services as the HTTP API.
const readline = require('node:readline');
const {join} = require('node:path');
const {homedir} = require('node:os');
const {openStore} = require('../src/data/store.cjs');
const {createServices} = require('../src/services/events.cjs');

const tools = [
  {name:'list_events',description:'List upcoming events and the signed-in member’s registrations.',
    inputSchema:{type:'object',properties:{}}},
  {name:'register_event',description:'Register the signed-in member for an available event.',
    inputSchema:{type:'object',properties:{eventId:{type:'integer',minimum:1}},required:['eventId']}},
  {name:'cancel_registration',description:'Cancel a registration owned by the signed-in member.',
    inputSchema:{type:'object',properties:{registrationId:{type:'integer',minimum:1}},required:['registrationId']}},
  {name:'create_event',description:'Create an event for the signed-in organizer’s club.',
    inputSchema:{type:'object',properties:{title:{type:'string'},venue:{type:'string'},
      starts_at:{type:'string'},capacity:{type:'integer',minimum:1}},required:['title','venue','starts_at','capacity']}}
];
function createHandler(store, token) {
  const service=createServices(store);
  const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const result=(id,value)=>({jsonrpc:'2.0',id,result:value});
  const toolResult=(id,value,isError=false)=>result(id,{content:[{type:'text',text:typeof value==='string'?value:JSON.stringify(value)}],isError});
  return msg=>{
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
      const user=token?store.user(token):null;
      if(name==='list_events') return toolResult(id,service.list(user));
      if(name==='create_event') return toolResult(id,{id:service.save(user,args)});
      const value=name==='register_event'?args.eventId:args.registrationId;
      if(!Number.isSafeInteger(value)||value<1) return toolResult(id,'A positive record number is required.',true);
      if(name==='register_event') return toolResult(id,{id:service.register(user,value)});
      service.cancel(user,value);
      return toolResult(id,{ok:true});
    } catch(e) {return toolResult(id,e.status?e.message:'Request could not be completed.',true);}
  };
}
async function main() {
  const filename=process.env.CLUB_DB||join(homedir(),'.local','share','tu-club-events','events.sqlite');
  const store=openStore(filename);
  if(!process.env.CLUB_EMAIL||!process.env.CLUB_PASSWORD) throw Error('Set CLUB_EMAIL and CLUB_PASSWORD for a local account.');
  const token=await store.login(process.env.CLUB_EMAIL,process.env.CLUB_PASSWORD);
  if(!token) throw Error('Invalid local account credentials.');
  const handle=createHandler(store,token);
  const lines=readline.createInterface({input:process.stdin});
  lines.on('line',line=>{
    let reply;
    try{reply=handle(JSON.parse(line));}
    catch{reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}};}
    if(reply) process.stdout.write(JSON.stringify(reply)+'\n');
  });
  lines.on('close',()=>store.close());
}
if(require.main===module) main().catch(()=>{console.error('Club Events MCP could not start. Check database and local account configuration.');process.exitCode=1;});
module.exports={createHandler};
