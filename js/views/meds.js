import { db } from '../db.js';
import { $app, q, esc, iso, view } from '../util.js';

let current=[];
let appointments=[];
const appointmentReminded=new Set();
const parseTimes=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const validTimes=s=>parseTimes(s).length>0&&parseTimes(s).every(x=>/^([01]?\d|2[0-3]):[0-5]\d$/.test(x));
const activeOn=(m,day)=>m.status==='active'&&(!m.start_date||m.start_date<=day)&&(!m.end_date||m.end_date>=day);
const dateLabel=d=>new Date(`${d}T00:00:00`).toLocaleDateString();

export async function meds(){
  const today=iso(new Date());
  const [{data:medicines=[],error:mErr},{data:logs=[],error:lErr}]=await Promise.all([
    db.from('medicines').select('*').order('name'),
    db.from('medicine_logs').select('*').gte('taken_on',new Date(Date.now()-30*86400000).toISOString().slice(0,10)).order('taken_on',{ascending:false})
  ]);
  if(mErr||lErr)return view(`<section class="card"><h2>Medicines</h2><p class="err">${esc((mErr||lErr).message)}</p></section>`);
  current=medicines;
  const todayLogs=new Map(logs.filter(x=>x.taken_on===today).map(x=>[`${x.medicine_id}|${x.slot}`,x]));
  const form=(m={})=>`<form class="card" id="medicine-form"><h2>${m.id?'Edit medicine schedule':'Add prescribed medicine'}</h2><input type="hidden" id="medicine-id" value="${esc(m.id||'')}">
    <label for="medicine-name">Medicine name</label><input id="medicine-name" required maxlength="120" value="${esc(m.name||'')}">
    <div class="form-grid"><div><label for="medicine-dose">Dose / instructions</label><input id="medicine-dose" maxlength="120" value="${esc(m.dose||'')}" placeholder="As prescribed"></div><div><label for="medicine-times">Scheduled times (24-hour, comma separated)</label><input id="medicine-times" required value="${esc(m.times||'')}" placeholder="08:00, 20:00"></div></div>
    <div class="form-grid"><div><label for="medicine-start">Start date</label><input id="medicine-start" type="date" value="${esc(m.start_date||today)}"></div><div><label for="medicine-end">End date (optional)</label><input id="medicine-end" type="date" value="${esc(m.end_date||'')}"></div></div>
    <label for="medicine-prescriber">Prescribed by</label><input id="medicine-prescriber" maxlength="120" value="${esc(m.prescriber||'')}" placeholder="Doctor / clinic">
    <label for="medicine-notes">Notes</label><textarea id="medicine-notes" rows="2" maxlength="1000">${esc(m.notes||'')}</textarea>
    <p class="status" id="medicine-message" role="status"></p><div class="form-actions"><button type="submit">${m.id?'Save changes':'Save schedule'}</button>${m.id?'<button type="button" class="ghost" id="medicine-cancel-edit">Cancel</button>':''}</div></form>`;
  const due=medicines.filter(m=>activeOn(m,today));
  const todayHtml=due.map(m=>parseTimes(m.times).map(slot=>{const log=todayLogs.get(`${m.id}|${slot}`);return `<div class="dose-row"><div><strong>${esc(m.name)}</strong><p>${esc(m.dose||'')} · ${esc(slot)} ${log?`· Recorded: ${esc(log.status||'taken')}`:''}</p></div><div class="dose-actions"><button class="small ${log?.status==='taken'?'':'ghost'}" data-dose="${m.id}" data-slot="${esc(slot)}" data-dose-status="taken">Taken</button><button class="small ghost" data-dose="${m.id}" data-slot="${esc(slot)}" data-dose-status="skipped">Skipped</button><button class="small ghost" data-dose="${m.id}" data-slot="${esc(slot)}" data-dose-status="missed">Missed</button></div></div>`;}).join('')).join('')||'<p class="mute">No active medicine schedules for today.</p>';
  const manage=medicines.map(m=>`<article class="medicine-item"><div><strong>${esc(m.name)}</strong><p>${esc(m.dose||'')} · ${parseTimes(m.times).map(esc).join(', ')}</p><p>${m.start_date?`From ${dateLabel(m.start_date)}`:'Start date not set'}${m.end_date?` · Until ${dateLabel(m.end_date)}`:''} · <span class="status-chip ${esc(m.status||'active')}">${esc(m.status||'active')}</span></p>${m.prescriber?`<p>Prescriber: ${esc(m.prescriber)}</p>`:''}</div><div class="record-actions"><button class="small ghost" data-medicine-edit="${m.id}">Edit</button>${(m.status||'active')==='active'?`<button class="small ghost" data-medicine-status="${m.id}" data-status="paused">Pause</button><button class="small ghost" data-medicine-status="${m.id}" data-status="discontinued">Discontinue</button>`:m.status==='paused'?`<button class="small" data-medicine-status="${m.id}" data-status="active">Resume</button>`:''}<button class="small danger" data-medicine-delete="${m.id}">Delete</button></div></article>`).join('')||'<p class="mute">No medicines added yet.</p>';
  const history=logs.map(l=>{const med=medicines.find(m=>m.id===l.medicine_id);return `<div class="row"><span><strong>${esc(med?.name||'Medicine')}</strong><p>${dateLabel(l.taken_on)} · ${esc(l.slot)} · ${esc(l.status||'taken')}</p>${l.notes?`<small>${esc(l.notes)}</small>`:''}</span>${l.status==='taken'?'<span class="mute">Recorded</span>':''}</div>`;}).join('')||'<p class="mute">Dose records from the last 30 days will appear here.</p>';
  view(`<header class="page-heading"><p class="eyebrow">DOCTOR-PRESCRIBED SCHEDULES</p><h1>Medicines</h1><p class="muted">Use this as a personal reminder and record. Follow your prescriber's instructions for any changes.</p></header>${form()}
    <section class="card section-gap"><h2>Today's schedule</h2>${todayHtml}<p class="mute">A dose is not marked automatically. Record it only after you have taken it.</p><button type="button" class="ghost small" id="enable-medicine-notifications">Enable browser reminders</button><p class="mute" id="notification-status" role="status">Reminders work only while this app is open in this browser.</p></section>
    <section class="card section-gap"><h2>Manage schedules</h2>${manage}</section><section class="card section-gap"><h2>Adherence history · last 30 days</h2>${history}</section>`);
  const bindForm=(editing=false)=>{q('#medicine-form').onsubmit=async e=>{e.preventDefault();const id=q('#medicine-id').value,times=q('#medicine-times').value;if(!validTimes(times))return(q('#medicine-message').textContent='Enter one or more valid times, for example 08:00, 20:00.');const start=q('#medicine-start').value,end=q('#medicine-end').value;if(start&&end&&end<start)return(q('#medicine-message').textContent='End date cannot be earlier than start date.');const payload={name:q('#medicine-name').value.trim(),dose:q('#medicine-dose').value.trim(),times:parseTimes(times).join(', '),start_date:start||null,end_date:end||null,prescriber:q('#medicine-prescriber').value.trim(),notes:q('#medicine-notes').value.trim()};const result=id?await db.from('medicines').update(payload).eq('id',id):await db.from('medicines').insert(payload);if(result.error)return(q('#medicine-message').textContent=result.error.message);meds();};q('#medicine-cancel-edit')?.addEventListener('click',()=>meds());};
  bindForm();
  q('#enable-medicine-notifications').onclick=async()=>{const status=q('#notification-status');if(!('Notification'in window)){status.textContent='This browser does not support notifications.';return;}const permission=await Notification.requestPermission();if(permission==='granted')localStorage.setItem('momjourney.medicineReminders','enabled');status.textContent=permission==='granted'?'Notifications enabled. Reminders appear while MomJourney is open.':`Notification permission: ${permission}.`;};
  $app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.dose){const status=b.dataset.doseStatus||'taken';const payload={medicine_id:b.dataset.dose,taken_on:today,slot:b.dataset.slot,status};const {error}=await db.from('medicine_logs').upsert(payload,{onConflict:'medicine_id,taken_on,slot'});if(error)alert(error.message);else meds();}
    if(b.dataset.medicineEdit){const m=medicines.find(x=>x.id===b.dataset.medicineEdit);if(!m)return;q('#medicine-form').outerHTML=form(m);bindForm(true);window.scrollTo({top:0,behavior:'smooth'});}
    if(b.dataset.medicineStatus){const {error}=await db.from('medicines').update({status:b.dataset.status}).eq('id',b.dataset.medicineStatus);if(error)alert(error.message);else meds();}
    if(b.dataset.medicineDelete&&confirm('Delete this medicine schedule? Its dose history will be retained only if your database relationship permits it.')){const {error}=await db.from('medicines').delete().eq('id',b.dataset.medicineDelete);if(error)alert(error.message);else meds();}
  };
}

let reminderTimer=null,lastReminderKey='';
export function setReminderMedicines(medicines){current=medicines||[];}
export function setReminderAppointments(items){appointments=items||[];}
export function startReminders(){if(reminderTimer)return;reminderTimer=setInterval(()=>{if(!('Notification'in window)||Notification.permission!=='granted')return;const now=new Date(),today=iso(now),time=now.toTimeString().slice(0,5),key=`${today}|${time}`;if(key!==lastReminderKey){lastReminderKey=key;if(localStorage.getItem('momjourney.medicineReminders')==='enabled')current.filter(m=>activeOn(m,today)&&parseTimes(m.times).includes(time)).forEach(m=>new Notification('MomJourney medicine reminder',{body:`${m.name} ${m.dose||''}`.trim(),tag:`${m.id}-${today}-${time}`}));}
  (localStorage.getItem('momjourney.appointmentReminders')==='enabled'?appointments:[]).filter(a=>(a.status||'Upcoming')==='Upcoming').forEach(a=>{const minutes=(new Date(a.at)-now)/60000;if(minutes>0&&minutes<=60&&!appointmentReminded.has(a.id)){appointmentReminded.add(a.id);new Notification('MomJourney appointment reminder',{body:`${a.title} is scheduled in about ${Math.max(1,Math.round(minutes))} minutes.`,tag:`appointment-${a.id}`});}});
},20000);}
