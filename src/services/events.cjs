const {draftEvent}=require('../model/ollama.cjs');
const {EVENT_TAGS}=require('../domain/event-tags.cjs');
class AppError extends Error {
  constructor(status,message) {super(message);this.status=status;}
}
function requireUser(user) {
  if(!user) throw new AppError(401,'Please sign in.');
}
function positive(value) {
  return Number.isSafeInteger(value) && value>0;
}
function createServices(store,now=()=>new Date().toISOString()) {
  async function list(user) {
    requireUser(user);
    return store.upcoming(user.id,now());
  }
  async function register(user,eventId) {
    requireUser(user);
    return store.transaction(async tx=>{
      const event=await tx.getEvent(eventId);
      if(!event) throw new AppError(404,'Event not found.');
      if(event.starts_at<=now()) throw new AppError(409,'This event has already started.');
      if(await tx.findRegistration(user.id,eventId)) throw new AppError(409,'Already registered.');
      if(event.taken>=event.capacity) throw new AppError(409,'This event is full.');
      return tx.addRegistration(user.id,eventId);
    });
  }
  async function cancel(user,registrationId) {
    requireUser(user);
    return store.transaction(async tx=>{
      const row=await tx.getRegistration(registrationId);
      if(!row) throw new AppError(404,'Registration not found.');
      if(row.member_id!==user.id) throw new AppError(403,'Only the registered member can cancel.');
      await tx.removeRegistration(registrationId);
    });
  }
  async function save(user,fields,id=null) {
    requireUser(user);
    if(!user.club_id) throw new AppError(403,'Organizer access required.');
    const {title,venue,starts_at,capacity,summary='',tags=[]}=fields;
    const time=typeof starts_at==='string'?Date.parse(starts_at):NaN;
    if(typeof title!=='string' || !title.trim() || title.length>120 ||
       typeof venue!=='string' || !venue.trim() || venue.length>160 ||
       !positive(capacity) || !Number.isFinite(time) || time<=Date.parse(now())) {
      throw new AppError(400,'Enter a title, venue, future start time and a positive whole capacity.');
    }
    if(typeof summary!=='string' || summary.length>500 || !Array.isArray(tags) || tags.length>5 ||
       tags.some(tag=>!EVENT_TAGS.includes(tag)) || new Set(tags).size!==tags.length) {
      throw new AppError(400,'Enter a summary of up to 500 characters and up to five distinct event tags.');
    }
    const clean=[title.trim(),venue.trim(),new Date(time).toISOString(),capacity,summary.trim(),tags];
    return store.transaction(async tx=>{
      if(id===null) return tx.addEvent(user.club_id,clean);
      const event=await tx.getEvent(id);
      if(!event) throw new AppError(404,'Event not found.');
      if(event.club_id!==user.club_id) throw new AppError(403,'This event belongs to another club.');
      if(capacity<event.taken) throw new AppError(409,'Capacity is below the number already registered.');
      await tx.editEvent(id,clean);
      return id;
    });
  }
  async function draft(user,description,client) {
    requireUser(user);
    if(!user.club_id) throw new AppError(403,'Organizer access required.');
    if(typeof description!=='string' || !description.trim() || description.length>500) {
      throw new AppError(400,'Enter a description of up to 500 characters.');
    }
    return draftEvent(description.trim(),client);
  }
  return {list,register,cancel,save,draft};
}
module.exports={AppError,createServices};
