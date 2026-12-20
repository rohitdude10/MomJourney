import { db } from '../db.js';
import { q, esc, iso, state, view } from '../util.js';

export async function health() {
  const [symptoms, metrics, questions] = await Promise.all([
    db.from('symptom_logs').select('*').order('logged_on', { ascending: false }).limit(30),
    db.from('health_metrics').select('*').order('measured_on', { ascending: false }).limit(30),
    db.from('consultation_questions').select('*').order('created_at', { ascending: false })
  ]);
  const error = symptoms.error || metrics.error || questions.error;
  if (error) return view(`<h1>Health journal</h1><p class="err">${esc(error.message)}. Apply migration_advanced_features.sql in Supabase.</p>`);
  view(`<header class="page-heading"><p class="eyebrow">PERSONAL HEALTH ORGANIZER</p><h1>Health journal</h1><p class="muted">Record observations and measurements you want to discuss with your care team.</p></header>
  <div class="feature-grid">
    <form class="card" id="symptom-form"><h2>Log a symptom</h2>
      <label for="symptom">Symptom</label><select id="symptom">${['Nausea','Vomiting','Fatigue','Headache','Back pain','Swelling','Heartburn','Dizziness','Other'].map(x=>`<option>${x}</option>`).join('')}</select>
      <label for="severity">How did it feel?</label><select id="severity"><option value="1">Mild</option><option value="2">Moderate</option><option value="3">Severe</option></select>
      <label for="symptom-date">Date</label><input id="symptom-date" type="date" value="${iso(new Date())}" required>
      <label for="symptom-note">Notes</label><textarea id="symptom-note" rows="2" placeholder="Duration, context, questions..."></textarea><p class="status" id="symptom-msg"></p><button>Save symptom</button>
    </form>
    <form class="card" id="metric-form"><h2>Record a measurement</h2>
      <label for="metric">Measurement</label><select id="metric"><option value="weight">Weight</option><option value="blood_pressure">Blood pressure</option><option value="blood_glucose">Blood glucose</option><option value="other">Other clinician-requested measurement</option></select>
      <label for="metric-value">Value</label><input id="metric-value" required maxlength="60" placeholder="e.g. 62.4 or 118/76">
      <label for="metric-unit">Unit (optional)</label><input id="metric-unit" maxlength="20" placeholder="kg, mmHg, mg/dL">
      <label for="metric-date">Date</label><input id="metric-date" type="date" value="${iso(new Date())}" required>
      <label for="metric-note">Notes</label><textarea id="metric-note" rows="2"></textarea><p class="status" id="metric-msg"></p><button>Save measurement</button>
    </form>
  </div>
  <form class="card section-gap" id="question-form"><h2>Questions for my next appointment</h2><label for="question">Question or concern</label><input id="question" required maxlength="300" placeholder="What should I ask my doctor?"><button>Add question</button></form>
  <section class="card section-gap"><h2>Appointment questions</h2>${questions.data.map(x=>`<div class="row"><span class="${x.is_done?'done':''}">${esc(x.question)}</span><span><button class="small ghost" data-question-done="${x.id}" data-done="${x.is_done}">${x.is_done?'Reopen':'Done'}</button> <button class="small ghost" data-question-delete="${x.id}">Delete</button></span></div>`).join('') || '<p class="mute">No questions saved.</p>'}</section>
  <section class="card section-gap"><h2>Recent symptoms</h2>${symptoms.data.map(x=>`<div class="row"><span><strong>${esc(x.symptom)}</strong> · ${['','Mild','Moderate','Severe'][x.severity]}<br><small class="mute">${esc(x.logged_on)} ${esc(x.notes||'')}</small></span><button class="small ghost" data-symptom-delete="${x.id}">Delete</button></div>`).join('') || '<p class="mute">No symptoms recorded.</p>'}</section>
  <section class="card section-gap"><h2>Measurements</h2>${metrics.data.map(x=>`<div class="row"><span><strong>${esc(x.metric_type.replaceAll('_',' '))}</strong>: ${esc(x.value)} ${esc(x.unit||'')}<br><small class="mute">${esc(x.measured_on)} ${esc(x.notes||'')}</small></span><button class="small ghost" data-metric-delete="${x.id}">Delete</button></div>`).join('') || '<p class="mute">No measurements recorded.</p>'}</section>
  <p class="safety-note">MomJourney does not interpret measurements or symptoms, assess urgency, or provide diagnosis. Follow your clinician's instructions and seek medical help for symptoms that concern you.</p>`);
  q('#symptom-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('symptom_logs').insert({symptom:q('#symptom').value,severity:Number(q('#severity').value),logged_on:q('#symptom-date').value,notes:q('#symptom-note').value});if(error){q('#symptom-msg').textContent=error.message;return;}health();};
  q('#metric-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('health_metrics').insert({metric_type:q('#metric').value,value:q('#metric-value').value.trim(),unit:q('#metric-unit').value.trim(),measured_on:q('#metric-date').value,notes:q('#metric-note').value});if(error){q('#metric-msg').textContent=error.message;return;}health();};
  q('#question-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('consultation_questions').insert({question:q('#question').value.trim()});if(error)alert(error.message);else health();};
  $app.onclick=async e=>{const d=e.target.dataset;let result;if(d.symptomDelete)result=await db.from('symptom_logs').delete().eq('id',d.symptomDelete);if(d.metricDelete)result=await db.from('health_metrics').delete().eq('id',d.metricDelete);if(d.questionDelete)result=await db.from('consultation_questions').delete().eq('id',d.questionDelete);if(d.questionDone)result=await db.from('consultation_questions').update({is_done:d.done!=='true'}).eq('id',d.questionDone);if(result?.error)alert(result.error.message);else if(d.symptomDelete||d.metricDelete||d.questionDelete||d.questionDone)health();};
}
