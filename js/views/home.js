import { PREGNANCY_MILESTONES, TRIMESTERS, WEEKLY_JOURNEY } from '../data.js';
import { q, esc, pregnancy, state, view } from '../util.js';

let journeyWeek = null;
let journeyUserId = null;

export function home() {
  const p = pregnancy(), prof = state.profile, [title, text] = TRIMESTERS[p.tri];
  if (journeyUserId !== state.user.id) {
    journeyUserId = state.user.id;
    journeyWeek = p.week;
  }
  const displayWeek = Math.max(1, Math.min(WEEKLY_JOURNEY.length, journeyWeek));
  const week = WEEKLY_JOURNEY[displayWeek - 1];
  const milestoneItems = PREGNANCY_MILESTONES.map(m => `<button type="button" class="milestone-item ${m.week < p.week ? 'past' : ''}" data-milestone="${m.week}">
    <span class="milestone-week">Week ${m.week}</span><span><strong>${m.title}</strong><small>${m.detail}</small></span></button>`).join('');
  const ticks = Array.from({ length: 40 }, (_, i) => `<i class="${i + 1 < p.week ? 'p' : i + 1 === p.week ? 'n' : ''}"></i>`).join('');
  const dueDate = new Date(prof.due_date + 'T00:00:00');
  view(`<section class="welcome">
    <p class="eyebrow">YOUR JOURNEY, YOUR PACE</p>
    <h1>Good to see you, ${esc(prof.name)}</h1>
    <p class="muted">A little progress, one day at a time.</p>
  </section>
  <section class="journey-card" aria-label="Pregnancy progress">
    <div class="journey-copy"><p class="eyebrow">YOU'RE IN WEEK</p>
      <div class="week">${p.week}<span>${p.day ? `+ ${p.day} ${p.day === 1 ? 'day' : 'days'}` : 'weeks'}</span></div>
      <p class="journey-date">Estimated due date <strong>${dueDate.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</strong></p>
      <p class="journey-count">${p.left >= 0 ? `${p.left} days to go` : 'Your estimated due date has passed'}</p>
    </div>
    <div class="journey-art" aria-hidden="true"><span>♡</span></div>
    <div class="progress-track" role="progressbar" aria-label="Pregnancy progress" aria-valuemin="0" aria-valuemax="40" aria-valuenow="${Math.min(p.week, 40)}"><div style="width:${Math.min(p.week / 40 * 100, 100)}%"></div></div>
    <div class="progress-labels"><span>Week 1</span><span>Week 40</span></div>
    <div class="ticks" aria-hidden="true">${ticks}</div>
  </section>
  <article class="card week-card" id="weekly-content">
    <div class="week-card-heading"><div><p class="eyebrow">YOUR WEEKLY JOURNEY</p><h2>Week ${displayWeek}: ${week.title}</h2></div>
      <div class="week-controls">
        <button type="button" class="ghost small" data-week-step="-1" aria-label="View previous pregnancy week"${displayWeek <= 1 ? ' disabled' : ''}>Previous</button>
        <button type="button" class="ghost small" data-week-step="1" aria-label="View next pregnancy week"${displayWeek >= WEEKLY_JOURNEY.length ? ' disabled' : ''}>Next</button>
      </div>
    </div>
    ${displayWeek !== p.week ? `<p class="week-preview">Previewing week ${displayWeek}. Your current pregnancy week is ${p.week}.</p><button type="button" class="small" data-current-week>Back to my current week</button>` : ''}
    <div class="week-detail-grid">
      <section><h3>Baby's development</h3><p>${week.baby}</p></section>
      <section><h3>How you may feel</h3><p>${week.mother}</p></section>
    </div>
    <p class="week-disclaimer">Milestones and experiences vary. This general information is educational, not medical advice; your clinician's guidance comes first.</p>
  </article>
  <section class="card milestones-card">
    <p class="eyebrow">MILESTONES TO EXPLORE</p><h2>Pregnancy milestones</h2>
    <p class="milestone-intro">Common reference points along the journey. Timing and care plans vary.</p>
    <div class="milestone-list">${milestoneItems}</div>
  </section>
  <section class="dashboard-grid">
    <article class="card trimester-card"><p class="eyebrow">YOUR TRIMESTER</p><h2>${title}</h2><p>${text}</p><p class="disclaimer">Every pregnancy is different. Your clinician's advice comes first.</p></article>
    <article class="card contact-card"><div class="section-title"><div><p class="eyebrow">HERE FOR YOU</p><h2>Emergency contact</h2></div><span class="soft-icon" aria-hidden="true">♡</span></div>
      <p><strong>${esc(prof.emergency_name || 'No contact added yet')}</strong>${prof.emergency_phone ? `<br>${esc(prof.emergency_phone)}` : ''}</p>
      <button class="small ghost" type="button" id="edit-profile">Edit personal profile</button></article>
  </section>
  <p class="safety-note"><strong>Need medical help?</strong> Contact your doctor or hospital about symptoms that worry you. MomJourney offers organization and general education, not medical advice or diagnosis.</p>`);
  q('#edit-profile').onclick = () => {
    state.tab = 'profile';
    state.partnerMode = false;
    state.render();
  };
  q('.week-card').onclick = e => {
    const step = e.target.closest('[data-week-step]');
    if (step) journeyWeek = Math.max(1, Math.min(WEEKLY_JOURNEY.length, displayWeek + Number(step.dataset.weekStep)));
    else if (e.target.closest('[data-current-week]')) journeyWeek = p.week;
    else return;
    home();
  };
  q('.milestone-list').onclick = e => {
    const milestone = e.target.closest('[data-milestone]');
    if (!milestone) return;
    journeyWeek = Number(milestone.dataset.milestone);
    home();
    q('.week-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}
