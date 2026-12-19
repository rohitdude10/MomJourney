import { db } from '../db.js';
import { DEFAULT_CHECKLIST, POSTPARTUM_RESOURCES } from '../data.js';
import { $app, q, esc, view } from '../util.js';

export async function list() {
  let { data = [] } = await db.from('checklist_items').select('*').order('label');
  if (!data.length) {
    await db.from('checklist_items').insert(DEFAULT_CHECKLIST.map(label => ({ label })));
    ({ data = [] } = await db.from('checklist_items').select('*').order('label'));
  }
  view(`<h2>Delivery preparation</h2><div class="card">${data.map(i => `<div class="row"><label style="margin:0;font-weight:400"><input type="checkbox" style="width:auto" data-id="${i.id}" ${i.done ? 'checked' : ''}>
  <span class="${i.done ? 'done' : ''}">${esc(i.label)}</span></label></div>`).join('')}</div>
  <form class="card" id="f"><label for="n">Add item</label><input id="n" required><button>Add</button></form>
  <section class="card postpartum-card"><p class="eyebrow">AFTER BABY ARRIVES</p><h2>Postpartum resources</h2>
    ${POSTPARTUM_RESOURCES.map(item => `<article class="postpartum-resource"><h3>${item.title}</h3><p>${item.detail}</p></article>`).join('')}
  </section>`);
  $app.onchange = async e => { if (e.target.dataset.id) { await db.from('checklist_items').update({ done: e.target.checked }).eq('id', e.target.dataset.id); list(); } };
  q('#f').onsubmit = async e => { e.preventDefault(); await db.from('checklist_items').insert({ label: q('#n').value }); list(); };
}
