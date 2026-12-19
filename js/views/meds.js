import { db } from '../db.js';
import { $app, q, esc, iso, view } from '../util.js';

let current = [], lastPing = '';

export function setReminderMedicines(medicines) {
  current = medicines;
}

export async function meds() {
  const today = iso(new Date());
  const [{ data: m = [] }, { data: logs = [] }] = await Promise.all([
    db.from('medicines').select('*').order('name'),
    db.from('medicine_logs').select('*').eq('taken_on', today)
  ]);
  current = m;
  const taken = new Set(logs.map(l => l.medicine_id + l.slot));
  view(`<h2>Medicines</h2><p class="mute">Only add medicines your doctor has prescribed.</p>
  <form class="card" id="f"><label for="n">Medicine</label><input id="n" required><label for="d">Dose</label><input id="d" placeholder="1 tablet">
  <label for="t">Times (24h, comma separated)</label><input id="t" required placeholder="09:00, 21:00" pattern="^\\s*\\d{1,2}:\\d{2}(\\s*,\\s*\\d{1,2}:\\d{2})*\\s*$">
  <button>Add medicine</button></form>
  <div class="card"><h3>Today</h3>${m.map(x => x.times.split(',').map(s => s.trim()).map(s => `<div class="row"><span class="${taken.has(x.id + s) ? 'done' : ''}"><b>${esc(x.name)}</b> ${esc(x.dose)} at ${esc(s)}</span>
  ${taken.has(x.id + s) ? '<span class="mute">Taken</span>' : `<button class="small" data-log="${x.id}" data-slot="${esc(s)}">Mark taken</button>`}</div>`).join('')).join('') || '<p class="mute">No medicines added.</p>'}</div>
  <div class="card"><h3>Manage</h3>${m.map(x => `<div class="row"><span>${esc(x.name)}</span><button class="small ghost" data-del="${x.id}">Delete</button></div>`).join('')}
  <button class="ghost" id="notif">Turn on reminders</button><p class="mute">Reminders appear while MomJourney is open in your browser.</p></div>`);
  q('#f').onsubmit = async e => { e.preventDefault(); await db.from('medicines').insert({ name: q('#n').value, dose: q('#d').value, times: q('#t').value }); meds(); };
  q('#notif').onclick = () => Notification.requestPermission();
  $app.onclick = async e => {
    const d = e.target.dataset;
    if (d.log) { await db.from('medicine_logs').insert({ medicine_id: d.log, taken_on: today, slot: d.slot }); meds(); }
    if (d.del) { await db.from('medicines').delete().eq('id', d.del); meds(); }
  };
}

// Fires a browser notification at each scheduled time while the app is open.
export function startReminders() {
  setInterval(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = new Date().toTimeString().slice(0, 5);
    if (now === lastPing) return;
    lastPing = now;
    current.filter(x => x.times.split(',').map(s => s.trim().padStart(5, '0')).includes(now))
      .forEach(x => new Notification('Medicine reminder', { body: `${x.name} ${x.dose || ''}` }));
  }, 20000);
}
