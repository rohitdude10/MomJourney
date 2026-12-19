import { db } from '../db.js';
import { FOOD_GUIDANCE } from '../data.js';
import { q, esc, iso, state, view } from '../util.js';

export async function journal() {
  const { data = [] } = await db.from('journal').select('*').order('day', { ascending: false }).limit(14);
  const t = data.find(j => j.day === iso(new Date())) || {};
  view(`<h2>Today's journal</h2><form class="card" id="f"><label for="m">Mood</label><select id="m">${['Good', 'Okay', 'Tired', 'Anxious', 'Low'].map(x => `<option ${t.mood === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
  <label for="s">Sleep (hours)</label><input id="s" type="number" min="0" max="24" step="0.5" value="${t.sleep_hours ?? ''}">
  <label for="w">Water (glasses)</label><input id="w" type="number" min="0" max="30" value="${t.water_glasses ?? ''}">
  <label for="activity">Activity</label><select id="activity"><option value="">No activity selected</option>${['Walking', 'Prenatal exercise', 'Stretching', 'Other'].map(x => `<option ${t.activity_type === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
  <label for="minutes">Activity duration (minutes)</label><input id="minutes" type="number" min="0" max="1440" step="5" value="${t.activity_minutes ?? ''}">
  <label for="activity-note">Activity notes</label><input id="activity-note" value="${esc(t.activity_note)}" placeholder="Optional">
  <label for="o">Symptoms and notes</label><textarea id="o" rows="3">${esc(t.note)}</textarea>
  <p class="status" id="journal-msg" role="status" aria-live="polite"></p><button>Save today</button></form>
  <div class="card"><h3>Recent days</h3>${data.map(j => `<div class="row"><span><b>${j.day}</b> ${esc(j.mood)} &middot; ${j.sleep_hours ?? '-'}h sleep &middot; ${j.water_glasses ?? '-'} glasses${j.activity_type ? ` &middot; ${esc(j.activity_type)} ${j.activity_minutes ?? ''} min` : ''}<br><span class="mute">${esc(j.note)}${j.activity_note ? ` ${esc(j.activity_note)}` : ''}</span></span></div>`).join('') || '<p class="mute">Nothing saved yet.</p>'}</div>
  <section class="card nutrition-card"><p class="eyebrow">GENTLE GUIDANCE</p><h2>Food and nutrition</h2>
    ${FOOD_GUIDANCE.map(item => `<div class="nutrition-tip"><h3>${item.title}</h3><p>${item.detail}</p></div>`).join('')}
    <p class="week-disclaimer">General information only. Nutrition needs vary; ask your clinician about advice specific to you.</p>
  </section>`);
  q('#f').onsubmit = async e => {
    e.preventDefault();
    const { error } = await db.from('journal').upsert({
      user_id: state.user.id,
      day: iso(new Date()),
      mood: q('#m').value,
      sleep_hours: q('#s').value || null,
      water_glasses: q('#w').value || null,
      activity_type: q('#activity').value || null,
      activity_minutes: q('#minutes').value || null,
      activity_note: q('#activity-note').value,
      note: q('#o').value
    }, { onConflict: 'user_id,day' });
    if (error) {
      q('#journal-msg').textContent = error.message;
      q('#journal-msg').classList.add('error');
      return;
    }
    journal();
  };
}
