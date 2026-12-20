import { db } from '../db.js';
import { q, esc, iso, state, view } from '../util.js';

export async function timeline(){
  const [events,appointments,records,journal]=await Promise.all([
    db.from('pregnancy_events').select('*').order('event_date',{ascending:false}),
    db.from('appointments').select('*').order('at',{ascending:false}).limit(100),
    db.from('records').select('*').order('created_at',{ascending:false}).limit(100),
    db.from('journal').select('day,mood').order('day',{ascending:false}).limit(100)
  ]);
  const error=events.error||appointments.error||records.error||journal.error;
  if(error)return view(`<h1>Pregnancy timeline</h1><p class="err">${esc(error.message)}</p>`);
  const items=[...events.data.map(x=>({date:x.event_date,title:x.title,detail:x.notes||x.event_type,kind:'Personal event',id:x.id})),...appointments.data.map(x=>({date:x.at.slice(0,10),title:x.title,detail:`${x.kind||'Appointment'} · ${x.notes||''}`,kind:'Appointment'})),...records.data.map(x=>({date:x.created_at.slice(0,10),title:x.title,detail:x.category||'Medical record',kind:'Medical record'})),...journal.data.map(x=>({date:x.day,title:'Daily journal',detail:x.mood||'Wellness entry',kind:'Journal'}))].sort((a,b)=>b.date.localeCompare(a.date));
  view(`<header class="page-heading"><p class="eyebrow">YOUR STORY IN ONE PLACE</p><h1>Pregnancy timeline</h1><p class="muted">A chronological view of appointments, records, journal entries and personal milestones.</p></header>
  <form class="card" id="event-form"><h2>Add a personal event</h2><label for="event-title">Title</label><input id="event-title" required maxlength="120" placeholder="First baby movement, family visit..."><label for="event-type">Category</label><select id="event-type"><option value="milestone">Milestone</option><option value="personal">Personal</option><option value="care">Care note</option></select><label for="event-date">Date</label><input id="event-date" type="date" value="${iso(new Date())}" required><label for="event-notes">Notes</label><textarea id="event-notes" rows="2"></textarea><button>Add to timeline</button></form>
  <section class="card section-gap"><h2>Journey history</h2><div class="timeline-list">${items.map(x=>`<article class="timeline-entry"><span class="timeline-dot"></span><div><small class="eyebrow">${esc(x.date)} · ${esc(x.kind)}</small><h3>${esc(x.title)}</h3><p>${esc(x.detail)}</p>${x.id&&x.kind==='Personal event'?`<button class="small ghost" data-delete-event="${x.id}">Delete</button>`:''}</div></article>`).join('')||'<p class="mute">Your journey events will appear here as you use MomJourney.</p>'}</div></section>`);
  q('#event-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('pregnancy_events').insert({title:q('#event-title').value.trim(),event_type:q('#event-type').value,event_date:q('#event-date').value,notes:q('#event-notes').value});if(error)alert(error.message);else timeline();};
  $app.onclick=async e=>{const id=e.target.dataset.deleteEvent;if(!id)return;const {error}=await db.from('pregnancy_events').delete().eq('id',id);if(error)alert(error.message);else timeline();};
}
