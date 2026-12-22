const test=require('node:test');
const assert=require('node:assert/strict');
const {createServices,AppError}=require('../src/services/events.cjs');
const member={id:1,club_id:null}, organizer={id:2,club_id:7};
const now='2030-01-01T00:00:00.000Z',future='2030-01-02T00:00:00.000Z';
function fixture() {
  const state={event:{id:3,club_id:7,starts_at:future,capacity:2,taken:0},
    registration:{id:4,member_id:1},duplicate:null,added:[],removed:[],edits:[]};
  const store={
    transaction:fn=>fn(store),upcoming:(id,time)=>[id,time],
    getEvent:()=>state.event,findRegistration:()=>state.duplicate,
    addRegistration:(id,event)=>{state.added.push([id,event]);return 4;},
    getRegistration:()=>state.registration,removeRegistration:id=>state.removed.push(id),
    addEvent:(club,fields)=>{state.edits.push([club,fields]);return 5;},
    editEvent:(id,fields)=>state.edits.push([id,fields])
  };
  return {state,service:createServices(store,()=>now)};
}
const draft={title:' Workshop ',venue:' Lab ',starts_at:future,capacity:2};
const fails=(fn,status)=>assert.rejects(fn,e=>e instanceof AppError && e.status===status);
test('AC-1 signed-in members can list upcoming events',async()=>{
  const {service}=fixture();
  await fails(()=>service.list(null),401);
  assert.deepEqual(await service.list(member),[1,now]);
});
test('AC-2 registration rejects missing, started, duplicate and full events',async()=>{
  const {state,service}=fixture();
  await fails(()=>service.register(null,3),401);
  state.event=null;await fails(()=>service.register(member,3),404);
  state.event={starts_at:now,taken:0,capacity:2};await fails(()=>service.register(member,3),409);
  state.event.starts_at=future;state.duplicate={id:4};await fails(()=>service.register(member,3),409);
  state.duplicate=null;state.event.taken=2;await fails(()=>service.register(member,3),409);
  state.event.taken=1;assert.equal(await service.register(member,3),4);assert.deepEqual(state.added,[[1,3]]);
});
test('AC-3 only the owner can cancel an existing registration',async()=>{
  const {state,service}=fixture();
  await fails(()=>service.cancel(null,4),401);
  state.registration=null;await fails(()=>service.cancel(member,4),404);
  state.registration={member_id:2};await fails(()=>service.cancel(member,4),403);
  state.registration={member_id:1};await service.cancel(member,4);assert.deepEqual(state.removed,[4]);
});
test('AC-4 organizers create and edit only their own club events',async()=>{
  const {state,service}=fixture();
  await fails(()=>service.save(null,draft),401);await fails(()=>service.save(member,draft),403);
  assert.equal(await service.save(organizer,draft),5);
  assert.deepEqual(state.edits[0],[7,['Workshop','Lab',future,2,'',[]]]);
  state.event=null;await fails(()=>service.save(organizer,draft,3),404);
  state.event={club_id:8,taken:0};await fails(()=>service.save(organizer,draft,3),403);
  state.event={club_id:7,taken:3};await fails(()=>service.save(organizer,draft,3),409);
  state.event.taken=2;assert.equal(await service.save(organizer,draft,3),3);
  assert.equal(state.edits[1][0],3);
});
test('AC-5 invalid event fields are rejected before saving',async()=>{
  const {service}=fixture();
  for(const change of [{title:null},{title:''},{title:'x'.repeat(121)},{venue:null},{venue:' '},
    {venue:'x'.repeat(161)},{capacity:0},{capacity:1.5},{starts_at:null},{starts_at:'invalid'},{starts_at:now}]) {
    await fails(()=>service.save(organizer,{...draft,...change}),400);
  }
});

test('AC-10 organizers review validated drafts and event details before saving',async()=>{
  const {state,service}=fixture();
  const client=async()=>({title:'Workshop',summary:'Build a site',tags:['workshop']});
  await fails(()=>service.draft(null,'A workshop',client),401);
  await fails(()=>service.draft(member,'A workshop',client),403);
  for(const description of [null,' ','x'.repeat(501)]) await fails(()=>service.draft(organizer,description,client),400);
  const result=await service.draft(organizer,' A workshop ',client);
  assert.deepEqual(result,{title:'Workshop',summary:'Build a site',tags:['workshop'],source:'model'});
  assert.equal(state.edits.length,0);
  assert.equal((await service.draft(organizer,'A workshop',async()=>{throw Error('offline');})).source,'default');
  for(const change of [{summary:null},{summary:'x'.repeat(501)},{tags:null},{tags:Array(6).fill('talk')},
    {tags:['invalid']},{tags:['talk','talk']}]) await fails(()=>service.save(organizer,{...draft,...change}),400);
  await service.save(organizer,{...draft,summary:' Build a site ',tags:['workshop']});
  assert.deepEqual(state.edits[0][1].slice(4),['Build a site',['workshop']]);
});
