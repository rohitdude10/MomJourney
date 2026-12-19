import { db } from '../db.js';
import { $app, q, esc, view } from '../util.js';

export async function appts() {
  const { data = [] } = await db.from('appointments').select('*').order('at');
  view(`<h2>Visits and scans</h2><form class="card" id="f"><label for="t">What</label><input id="t" required placeholder="Anomaly scan">
  <label for="k">Type</label><select id="k"><option>Doctor visit</option><option>Scan</option><option>Blood test</option><option>Other</option></select>
  <label for="a">When</label><input id="a" type="datetime-local" required><label for="o">Notes</label><textarea id="o" rows="2"></textarea><button>Add visit</button></form>
  <div class="card">${data.map(a => `<div class="row"><span><b>${esc(a.title)}</b> <span class="mute">${esc(a.kind)}</span><br><span class="mute">${new Date(a.at).toLocaleString()} ${esc(a.notes)}</span></span>
  <button class="small ghost" data-del="${a.id}">Delete</button></div>`).join('') || '<p class="mute">No visits yet. Add your next appointment above.</p>'}</div>`);
  q('#f').onsubmit = async e => {
    e.preventDefault();
    await db.from('appointments').insert({ title: q('#t').value, kind: q('#k').value, at: new Date(q('#a').value).toISOString(), notes: q('#o').value });
    appts();
  };
  $app.onclick = async e => { if (e.target.dataset.del) { await db.from('appointments').delete().eq('id', e.target.dataset.del); appts(); } };
}
