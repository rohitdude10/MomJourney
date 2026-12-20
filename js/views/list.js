import { db } from '../db.js';
import { DEFAULT_CHECKLIST, POSTPARTUM_RESOURCES } from '../data.js';
import { $app, q, esc, view } from '../util.js';

const BAG_DEFAULTS = [
  ['Documents','ID and insurance documents'],['Documents','Pregnancy records and scan reports'],['Mother','Comfortable clothes and nightwear'],['Mother','Toiletries and personal care items'],['Mother','Phone and charger'],['Baby','Newborn outfits'],['Baby','Baby blanket'],['Baby','Diapers and wipes'],['Other','Items recommended by hospital']
];

export async function list() {
  const [checklistRes, bagRes, prefRes, tasksRes] = await Promise.all([
    db.from('checklist_items').select('*').order('label'),
    db.from('hospital_bag_items').select('*').order('category').order('created_at'),
    db.from('birth_preferences').select('*').maybeSingle(),
    db.from('partner_tasks').select('*').order('due_on', { nullsFirst: false })
  ]);
  const failed = [checklistRes, bagRes, prefRes, tasksRes].find(x => x.error);
  if (failed) return view(`<h1>Delivery preparation</h1><p class="err">${esc(failed.error.message)}. Apply migration_advanced_features.sql if this is a new section.</p>`);
  let checklist = checklistRes.data || [];
  let bag = bagRes.data || [];
  if (!checklist.length) {
    await db.from('checklist_items').insert(DEFAULT_CHECKLIST.map(label => ({ label })));
    ({ data: checklist = [] } = await db.from('checklist_items').select('*').order('label'));
  }
  if (!bag.length) {
    await db.from('hospital_bag_items').insert(BAG_DEFAULTS.map(([category, label]) => ({ category, label })));
    ({ data: bag = [] } = await db.from('hospital_bag_items').select('*').order('category').order('created_at'));
  }
  const prefs = prefRes.data?.preferences || {};
  const tasks = tasksRes.data || [];
  view(`<header class="page-heading"><p class="eyebrow">GETTING READY</p><h1>Delivery preparation</h1><p class="muted">Organize practical details and preferences to discuss with your care team.</p></header>
  <section class="card"><h2>Preparation checklist</h2>${checklist.map(i => `<div class="row"><label class="check-row"><input type="checkbox" data-checklist="${i.id}" ${i.done ? 'checked' : ''}><span class="${i.done ? 'done' : ''}">${esc(i.label)}</span></label></div>`).join('')}</section>
  <form class="card section-gap" id="checklist-form"><h2>Add a preparation task</h2><label for="checklist-label">Task</label><input id="checklist-label" required maxlength="120"><button>Add task</button></form>
  <section class="card section-gap"><h2>Hospital bag checklist</h2><p class="mute">A starter list only. Follow the list and rules provided by your chosen hospital.</p>${bag.map(i=>`<div class="row"><label class="check-row"><input type="checkbox" data-bag="${i.id}" ${i.packed?'checked':''}><span class="${i.packed?'done':''}"><small class="eyebrow">${esc(i.category)}</small><br>${esc(i.label)}</span></label><button class="small ghost" data-bag-delete="${i.id}">Remove</button></div>`).join('')}
  <form id="bag-form" class="inline-form"><label for="bag-category">Category</label><select id="bag-category"><option>Mother</option><option>Baby</option><option>Documents</option><option>Other</option></select><label for="bag-label">Item</label><input id="bag-label" required maxlength="120" placeholder="Add an item"><button>Add to bag</button></form></section>
  <form class="card section-gap" id="birth-form"><h2>Birth preferences to discuss</h2><p class="mute">These are conversation notes, not medical instructions or a birth plan. Discuss every preference with your maternity team.</p>
    <label for="birth-support">Who would you like as a support person?</label><input id="birth-support" value="${esc(prefs.support_person||'')}">
    <label for="birth-environment">Comfort or environment preferences</label><textarea id="birth-environment" rows="2">${esc(prefs.comfort||'')}</textarea>
    <label for="birth-questions">Questions for your care team about delivery</label><textarea id="birth-questions" rows="3">${esc(prefs.questions||'')}</textarea>
    <label for="birth-notes">Other notes</label><textarea id="birth-notes" rows="2">${esc(prefs.notes||'')}</textarea><p class="status" id="birth-msg"></p><button>Save discussion notes</button></form>
  <form class="card section-gap" id="task-form"><h2>Tasks to coordinate with family or partner</h2><label for="task-name">Task</label><input id="task-name" required maxlength="160" placeholder="Arrange transport, prepare meals..."><label for="task-assignee">Assigned to</label><input id="task-assignee" maxlength="80" value="Partner"><label for="task-due">Due date (optional)</label><input id="task-due" type="date"><button>Add task</button></form>
  <section class="card section-gap"><h2>Shared preparation tasks</h2>${tasks.map(t=>`<div class="row"><label class="check-row"><input type="checkbox" data-task="${t.id}" ${t.is_done?'checked':''}><span class="${t.is_done?'done':''}">${esc(t.task)}<br><small class="mute">${esc(t.assigned_to)} ${t.due_on?`· due ${esc(t.due_on)}`:''}</small></span></label><button class="small ghost" data-task-delete="${t.id}">Delete</button></div>`).join('')||'<p class="mute">No tasks added yet.</p>'}</section>
  <section class="card postpartum-card section-gap"><p class="eyebrow">AFTER BABY ARRIVES</p><h2>Postpartum resources</h2>${POSTPARTUM_RESOURCES.map(item=>`<article class="postpartum-resource"><h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p></article>`).join('')}</section>`);

  $app.onchange = async e => {
    const d=e.target.dataset; let result;
    if(d.checklist) result=await db.from('checklist_items').update({done:e.target.checked}).eq('id',d.checklist);
    if(d.bag) result=await db.from('hospital_bag_items').update({packed:e.target.checked}).eq('id',d.bag);
    if(d.task) result=await db.from('partner_tasks').update({is_done:e.target.checked}).eq('id',d.task);
    if(result?.error)alert(result.error.message);else if(d.checklist||d.bag||d.task)list();
  };
  q('#checklist-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('checklist_items').insert({label:q('#checklist-label').value.trim()});if(error)alert(error.message);else list();};
  q('#bag-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('hospital_bag_items').insert({category:q('#bag-category').value,label:q('#bag-label').value.trim()});if(error)alert(error.message);else list();};
  q('#birth-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('birth_preferences').upsert({preferences:{support_person:q('#birth-support').value,comfort:q('#birth-environment').value,questions:q('#birth-questions').value,notes:q('#birth-notes').value}},{onConflict:'user_id'});if(error){q('#birth-msg').textContent=error.message;return;}q('#birth-msg').textContent='Your discussion notes were saved.';};
  q('#task-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('partner_tasks').insert({task:q('#task-name').value.trim(),assigned_to:q('#task-assignee').value.trim()||'Me',due_on:q('#task-due').value||null});if(error)alert(error.message);else list();};
  $app.onclick=async e=>{const d=e.target.dataset;let result;if(d.bagDelete)result=await db.from('hospital_bag_items').delete().eq('id',d.bagDelete);if(d.taskDelete)result=await db.from('partner_tasks').delete().eq('id',d.taskDelete);if(result?.error)alert(result.error.message);else if(d.bagDelete||d.taskDelete)list();};
}
