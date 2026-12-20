import { db } from '../db.js';
import { FOOD_GUIDANCE } from '../data.js';
import { q, esc, iso, view } from '../util.js';

export async function nutrition(){
  const {data=[],error}=await db.from('meal_logs').select('*').order('eaten_on',{ascending:false}).limit(40);
  if(error)return view(`<h1>Nutrition journal</h1><p class="err">${esc(error.message)}. Apply migration_advanced_features.sql.</p>`);
  view(`<header class="page-heading"><p class="eyebrow">FOOD & WELLNESS</p><h1>Nutrition journal</h1><p class="muted">Plan and record meals that fit your preferences and clinician's advice.</p></header>
  <form class="card" id="meal-form"><h2>Add a meal</h2><label for="meal-date">Date</label><input id="meal-date" type="date" value="${iso(new Date())}" required><label for="meal-type">Meal</label><select id="meal-type"><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option></select><label for="meal-name">Food or meal</label><input id="meal-name" required maxlength="160" placeholder="Dal, rice, vegetables"><label for="meal-notes">Notes</label><textarea id="meal-notes" rows="2" placeholder="Portion, appetite, preferences..."></textarea><p class="status" id="meal-msg"></p><button>Save meal</button></form>
  <section class="card section-gap"><h2>Meal history</h2>${data.map(x=>`<div class="row"><span><strong>${esc(x.meal_type)}</strong> · ${esc(x.meal_name)}<br><small class="mute">${esc(x.eaten_on)} ${esc(x.notes||'')}</small></span><button class="small ghost" data-delete-meal="${x.id}">Delete</button></div>`).join('')||'<p class="mute">No meals recorded yet.</p>'}</section>
  <section class="card section-gap"><p class="eyebrow">GENERAL EDUCATION</p><h2>Nutrition reminders</h2>${FOOD_GUIDANCE.map(x=>`<article class="nutrition-tip"><h3>${esc(x.title)}</h3><p>${esc(x.detail)}</p></article>`).join('')}<p class="week-disclaimer">This is not a meal prescription. Pregnancy nutrition needs differ. Ask your clinician or qualified dietitian about supplements, food restrictions, allergies and individual needs.</p></section>`);
  q('#meal-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('meal_logs').insert({eaten_on:q('#meal-date').value,meal_type:q('#meal-type').value,meal_name:q('#meal-name').value.trim(),notes:q('#meal-notes').value});if(error){q('#meal-msg').textContent=error.message;return;}nutrition();};
  $app.onclick=async e=>{const id=e.target.dataset.deleteMeal;if(!id)return;const {error}=await db.from('meal_logs').delete().eq('id',id);if(error)alert(error.message);else nutrition();};
}
