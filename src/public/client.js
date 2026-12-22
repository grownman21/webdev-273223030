const view=document.querySelector('#view'), statusLine=document.querySelector('#status');
const heading=document.querySelector('h1'), nav=document.querySelector('nav');
const path=location.pathname;
function node(tag,text,props={}) {
  const el=Object.assign(document.createElement(tag),props);
  if(text!==null) el.textContent=text;
  return el;
}
function status(text,error=false) {statusLine.textContent=text;statusLine.classList.toggle('error',error);}
async function api(url,method='GET',body) {
  const options={method};
  if(body!==undefined){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(body);}
  const res=await fetch('/api'+url,options);
  const data=await res.json();
  if(!res.ok){
    if(res.status===401 && path!=='/login')location.assign('/login');
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}
function action(label,fn) {
  const btn=node('button',label,{type:'button'});
  btn.onclick=async()=>{btn.disabled=true;try{await fn();}catch(e){status(e.message,true);}finally{btn.disabled=false;}};
  return btn;
}
let fieldSequence=0;
function labelled(form,label,name,type,value='') {
  const id=name+'-'+(++fieldSequence);
  form.append(node('label',label,{htmlFor:id}));
  const field=node('input',null,{id,name,type,value,required:true});
  form.append(field);return field;
}
function formWith(label,save) {
  const form=node('form',null), submit=node('button',label,{type:'submit'});
  form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;form.setAttribute('aria-busy','true');status(label==='Suggest events'?'Finding suggestions…':'Working…');
    try{await save(Object.fromEntries(new FormData(form)));}catch(err){status(err.message,true);}
    finally{submit.disabled=false;form.setAttribute('aria-busy','false');}
  };
  return {form,submit};
}
function login(){
  heading.textContent='Sign in';
  const {form,submit}=formWith('Sign in',async data=>{await api('/login','POST',data);location.assign('/events');});
  labelled(form,'Email','email','email').autocomplete='username';
  labelled(form,'Password','password','password').autocomplete='current-password';
  form.append(submit);view.append(form);status('');
  if(new URLSearchParams(location.search).has('error')) status('GitHub sign-in failed. If you already have an account, sign in with your password and link GitHub.',true);
  if(new URLSearchParams(location.search).get('error')==='google') status('Google sign-in failed. Try again or use a demo account.',true);
  api('/auth/options').then(options=>{if(options.google) view.append(node('a','Sign in with Google',{href:'/auth/google/start'}));if(options.github) view.append(node('a','Sign in with GitHub',{href:'/auth/github/start'}));}).catch(()=>{});
}
function eventForm(row) {
  const {form,submit}=formWith(row?'Save changes':'Create event',async data=>{
    data.starts_at=new Date(data.starts_at).toISOString();data.capacity=Number(data.capacity);
    data.tags=(data.tags||'').split(',').map(t=>t.trim().toLowerCase()).filter(Boolean);
    await api(row?'/events/'+row.id:'/events',row?'PUT':'POST',data);await render();
    status(row?'Changes saved.':'Event created.');
  });
  form.append(node('h2',row?'Edit event':'New event'));
  labelled(form,'Title','title','text',row?.title||'').maxLength=120;
  labelled(form,'Venue','venue','text',row?.venue||'').maxLength=160;
  const d=row?new Date(row.starts_at):null;
  const local=d?new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  labelled(form,'Starts at (local time)','starts_at','datetime-local',local);
  labelled(form,'Number of places','capacity','number',row?.capacity||1).min='1';
  const summary=labelled(form,'Summary (optional)','summary','text',row?.summary||'');summary.required=false;summary.maxLength=500;
  const tags=labelled(form,'Tags (optional, comma separated)','tags','text',(row?.tags||[]).join(', '));tags.required=false;
  form.append(submit);return form;
}
function draftForm(editor) {
  const {form,submit}=formWith('Draft event details',async data=>{
    const result=await api('/events/draft','POST',data);
    for(const key of ['title','summary','tags']) editor.elements.namedItem(key).value=key==='tags'?result.tags.join(', '):result[key];
    status(result.source==='default'?'Model unavailable or response invalid. Review the basic draft before saving.':'Draft ready. Review the fields before saving.');
    editor.elements.namedItem('title').focus();
  });
  form.append(node('h2','Draft from a description'),node('p','Enter a short description. Review the suggested fields before creating the event.'));
  labelled(form,'Event description','description','text').maxLength=500;
  form.append(submit);return form;
}
async function render() {
  view.replaceChildren();nav.replaceChildren();status('Loading…');
  if(path==='/login')return login();
  const me=await api('/me');
  for(const [text,href] of [['Events','/events'],['My registrations','/mine']])nav.append(node('a',text,{href}));
  if(me.club_id)nav.append(node('a','Organize',{href:'/organize'}));
  const options=await api('/auth/options');
  if(options.github) nav.append(action('Link GitHub',async()=>{
    const result=await api('/auth/github/link','POST',{});location.assign(result.location);
  }));
  nav.append(action('Sign out',async()=>{await api('/logout','POST',{});location.assign('/login');}));
  heading.textContent=path==='/organize'?'Manage club events':path==='/mine'?'My registrations':'Upcoming events';
  const rows=await api('/events');
  const managing=path==='/organize';
  if(managing && !me.club_id){status('Organizer access required.',true);return;}
  if(managing){const editor=eventForm(null);view.append(draftForm(editor),editor);}
  if(path==='/events') {
    const {form,submit}=formWith('Suggest events',async data=>{
      const result=await api('/recommendations','POST',data);
      const titles=result.ids.map(id=>rows.find(row=>row.id===id)?.title).filter(Boolean);
      status(!titles.length?'No available events to suggest.':(result.source==='default'?'Model unavailable or response invalid. Showing available events in date order. ':'Suggestions: ')+titles.join(', '));
    });
    labelled(form,'What interests you?','preference','text').maxLength=200;
    form.append(submit);view.append(form);
  }
  const shown=rows.filter(row=>managing?row.club_id===me.club_id:path==='/mine'?Boolean(row.registration):true);
  for(const row of shown){
    const card=node('article',null);
    card.append(node('h2',row.title),node('p',row.club+' · '+row.venue),
      node('p',new Date(row.starts_at).toLocaleString()),node('p',row.free+' of '+row.capacity+' places available'));
    if(row.summary) card.append(node('p',row.summary));
    if(row.tags?.length) card.append(node('p',row.tags.join(' · ')));
    if(managing)card.append(action('Edit',()=>{card.replaceChildren(eventForm(row));card.querySelector('input').focus();}));
    else if(row.registration)card.append(action('Cancel my registration',async()=>{
      await api('/registrations/'+row.registration,'DELETE',{});await render();status('Registration cancelled.');
    }));
    else if(row.free>0)card.append(action('Sign up',async()=>{
      await api('/events/'+row.id+'/register','POST',{});await render();status('You are registered.');
    }));
    else card.append(node('strong','This event is full.'));
    view.append(card);
  }
  status(shown.length?'':path==='/mine'?'No upcoming registrations. Open Events to find one.':'No upcoming events yet. Check back later.');
}
render().catch(e=>{status(e.message,true);view.append(action('Try again',()=>location.reload()));});
