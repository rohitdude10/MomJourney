import { db } from '../db.js';
import { $app, q, esc, view } from '../util.js';
import { setReminderAppointments } from './meds.js';

const TYPES = ['Doctor visit', 'Scan', 'Blood test', 'Other'];
const STATUSES = ['Upcoming', 'Completed', 'Cancelled'];
const localDateTime = value => {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
};
const niceDate = value => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Date not set';

export async function appts() {
  const { data = [], error } = await db.from('appointments').select('*').order('at', { ascending: true });
  if (error) return view(`<section class="card"><h2>Appointments</h2><p class="err">${esc(error.message)}</p></section>`);
  setReminderAppointments(data);
  const now = new Date();
  const upcoming = data.filter(a => (a.status || 'Upcoming') === 'Upcoming' && new Date(a.at) >= now);
  const past = data.filter(a => !upcoming.includes(a));
  const month = new Date(); month.setDate(1);
  const monthLabel = month.toLocaleDateString([], { month: 'long', year: 'numeric' });
  const calendarStart = new Date(month); calendarStart.setDate(1 - month.getDay());
  const cells = Array.from({length:42}, (_,i) => { const d = new Date(calendarStart); d.setDate(d.getDate()+i); const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; const count = data.filter(a => a.at?.slice(0,10) === key && (a.status || 'Upcoming') !== 'Cancelled').length; return `<div class="calendar-day ${d.getMonth() !== month.getMonth() ? 'outside' : ''} ${key === new Date().toISOString().slice(0,10) ? 'today' : ''}"><span>${d.getDate()}</span>${count ? `<small>${count} visit${count > 1 ? 's' : ''}</small>` : ''}</div>`; }).join('');
  const form = (a = {}) => `<form class="card" id="appointment-form"><h2>${a.id ? 'Edit appointment' : 'Add an appointment'}</h2>
    <input type="hidden" id="appointment-id" value="${esc(a.id || '')}">
    <label for="appt-title">Appointment or test</label><input id="appt-title" required maxlength="120" value="${esc(a.title || '')}" placeholder="e.g. Follow-up consultation">
    <div class="form-grid"><div><label for="appt-kind">Type</label><select id="appt-kind">${TYPES.map(x=>`<option ${a.kind===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label for="appt-at">Date and time</label><input id="appt-at" type="datetime-local" required value="${localDateTime(a.at)}"></div></div>
    <div class="form-grid"><div><label for="appt-doctor">Doctor name</label><input id="appt-doctor" maxlength="120" value="${esc(a.doctor_name || '')}" placeholder="Doctor's name"></div><div><label for="appt-clinic">Clinic / hospital</label><input id="appt-clinic" maxlength="160" value="${esc(a.clinic || '')}" placeholder="Clinic or hospital"></div></div>
    <label for="appt-contact">Contact number</label><input id="appt-contact" maxlength="40" value="${esc(a.contact || '')}" placeholder="Optional contact number">
    <label for="appt-notes">Questions and notes</label><textarea id="appt-notes" rows="3" maxlength="2000">${esc(a.notes || '')}</textarea>
    <div class="form-actions"><button type="submit">${a.id ? 'Save changes' : 'Add appointment'}</button>${a.id ? '<button type="button" class="ghost" id="cancel-edit">Cancel</button>' : ''}</div><p class="status" id="appt-message" role="status"></p></form>`;
  const card = a => `<article class="appointment-item"><div class="appointment-main"><div class="appointment-title"><strong>${esc(a.title)}</strong><span class="status-chip ${String(a.status||'Upcoming').toLowerCase()}">${esc(a.status || 'Upcoming')}</span></div><p>${esc(a.kind || 'Appointment')} · ${niceDate(a.at)}</p><p>${[a.doctor_name, a.clinic].filter(Boolean).map(esc).join(' · ')}</p>${a.contact ? `<p>Contact: ${esc(a.contact)}</p>` : ''}${a.notes ? `<p class="appointment-notes">${esc(a.notes)}</p>` : ''}</div><div class="appointment-actions"><button class="small ghost" data-edit-appt="${a.id}">Edit</button>${(a.status||'Upcoming')==='Upcoming' ? `<button class="small ghost" data-status-appt="${a.id}" data-status="Completed">Complete</button><button class="small ghost" data-status-appt="${a.id}" data-status="Cancelled">Cancel</button>` : ''}<button class="small danger" data-delete-appt="${a.id}">Delete</button></div></article>`;
  view(`<header class="page-heading"><p class="eyebrow">CARE AND CHECK-INS</p><h1>Appointments</h1><p class="muted">Keep visits, scans and questions organized in one place.</p></header>
    ${form()}<section class="card section-gap"><div class="section-title"><div><p class="eyebrow">YOUR MONTH</p><h2>${monthLabel}</h2></div></div><div class="calendar-grid calendar-weekdays">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>`<span>${x}</span>`).join('')}</div><div class="calendar-grid">${cells}</div><p class="mute">Numbers indicate scheduled appointments or tests.</p></section>
    <section class="card section-gap"><div class="section-title"><h2>Upcoming appointments (${upcoming.length})</h2><button type="button" class="small ghost" id="enable-appointment-reminders">Enable reminders</button></div><p class="mute" id="appointment-reminder-status">Reminder appears up to one hour before a visit while MomJourney remains open.</p>${upcoming.length ? upcoming.map(card).join('') : '<p class="mute">No upcoming appointments. Add a visit when you have one scheduled.</p>'}</section>
    <section class="card section-gap"><h2>Appointment history (${past.length})</h2>${past.length ? past.slice().reverse().map(card).join('') : '<p class="mute">Completed and cancelled appointments will appear here.</p>'}</section>`);
  q('#enable-appointment-reminders').onclick = async () => { const status=q('#appointment-reminder-status'); if(!('Notification' in window)){status.textContent='This browser does not support notifications.';return;} const permission=await Notification.requestPermission(); if(permission==='granted'){localStorage.setItem('momjourney.appointmentReminders','enabled');status.textContent='Appointment reminders enabled. Keep MomJourney open to receive them.';}else status.textContent=`Notification permission: ${permission}.`; };
  q('#appointment-form').onsubmit = async e => {
    e.preventDefault(); const id=q('#appointment-id').value; const at=new Date(q('#appt-at').value);
    if (Number.isNaN(at.getTime())) return (q('#appt-message').textContent='Please enter a valid appointment date and time.');
    const payload={ title:q('#appt-title').value.trim(), kind:q('#appt-kind').value, at:at.toISOString(), doctor_name:q('#appt-doctor').value.trim(), clinic:q('#appt-clinic').value.trim(), contact:q('#appt-contact').value.trim(), notes:q('#appt-notes').value.trim() };
    const result = id ? await db.from('appointments').update(payload).eq('id',id) : await db.from('appointments').insert(payload);
    if(result.error) return (q('#appt-message').textContent=result.error.message);
    await appts();
  };
  q('#cancel-edit')?.addEventListener('click', () => appts());
  $app.onclick = async e => {
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.editAppt){ const a=data.find(x=>x.id===b.dataset.editAppt); if(a){ const f=q('#appointment-form'); f.outerHTML=form(a); bindForm(); window.scrollTo({top:0,behavior:'smooth'}); } }
    if(b.dataset.statusAppt){ const {error}=await db.from('appointments').update({status:b.dataset.status}).eq('id',b.dataset.statusAppt); if(error) alert(error.message); else appts(); }
    if(b.dataset.deleteAppt && confirm('Delete this appointment permanently?')){ const {error}=await db.from('appointments').delete().eq('id',b.dataset.deleteAppt); if(error) alert(error.message); else appts(); }
  };
  function bindForm(){ q('#appointment-form').onsubmit=async e=>{e.preventDefault(); const id=q('#appointment-id').value; const at=new Date(q('#appt-at').value); if(Number.isNaN(at.getTime())) return (q('#appt-message').textContent='Please enter a valid date and time.'); const payload={title:q('#appt-title').value.trim(),kind:q('#appt-kind').value,at:at.toISOString(),doctor_name:q('#appt-doctor').value.trim(),clinic:q('#appt-clinic').value.trim(),contact:q('#appt-contact').value.trim(),notes:q('#appt-notes').value.trim()}; const r=await db.from('appointments').update(payload).eq('id',id); if(r.error) q('#appt-message').textContent=r.error.message; else appts(); }; q('#cancel-edit')?.addEventListener('click',()=>appts()); }
}
