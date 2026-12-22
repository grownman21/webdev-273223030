class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireUser(user) {
  if (!user) throw new AppError(401, 'Please sign in.');
}
function positive(value) {
  return Number.isSafeInteger(value) && value > 0;
}
function createServices(store, now = () => new Date().toISOString()) {
  function list(user) {
    requireUser(user);
    return store.upcoming(user.id, now());
  }
  function register(user, eventId) {
    requireUser(user);
    return store.transaction(() => {
      const event = store.getEvent(eventId);
      if (!event) throw new AppError(404, 'Event not found.');
      if (event.starts_at <= now()) throw new AppError(409, 'This event has already started.');
      if (store.findRegistration(user.id, eventId)) throw new AppError(409, 'Already registered.');
      if (event.taken >= event.capacity) throw new AppError(409, 'This event is full.');
      return store.addRegistration(user.id, eventId);
    });
  }
  function cancel(user, registrationId) {
    requireUser(user);
    return store.transaction(() => {
      const row = store.getRegistration(registrationId);
      if (!row) throw new AppError(404, 'Registration not found.');
      if (row.member_id !== user.id) throw new AppError(403, 'Only the registered member can cancel.');
      store.removeRegistration(registrationId);
    });
  }
  function save(user, fields, id = null) {
    requireUser(user);
    if (!user.club_id) throw new AppError(403, 'Organizer access required.');
    const {title, venue, starts_at, capacity} = fields;
    const time = typeof starts_at === 'string' ? Date.parse(starts_at) : NaN;
    if (typeof title !== 'string' || !title.trim() || title.length > 120 ||
        typeof venue !== 'string' || !venue.trim() || venue.length > 160 ||
        !positive(capacity) || !Number.isFinite(time) || time <= Date.parse(now())) {
      throw new AppError(400, 'Enter a title, venue, future start time and a positive whole capacity.');
    }
    const clean = [title.trim(), venue.trim(), new Date(time).toISOString(), capacity];
    return store.transaction(() => {
      if (id === null) return store.addEvent(user.club_id, clean);
      const event = store.getEvent(id);
      if (!event) throw new AppError(404, 'Event not found.');
      if (event.club_id !== user.club_id) throw new AppError(403, 'This event belongs to another club.');
      if (capacity < event.taken) throw new AppError(409, 'Capacity is below the number already registered.');
      store.editEvent(id, clean);
      return id;
    });
  }
  return {list, register, cancel, save};
}
module.exports = {AppError, createServices};
