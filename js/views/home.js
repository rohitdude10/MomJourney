import { PREGNANCY_MILESTONES, TRIMESTERS, WEEKLY_JOURNEY } from '../data.js';
import { db } from '../db.js';
import { q, esc, pregnancy, state, view } from '../util.js';

let journeyWeek = null;
let journeyUserId = null;

export async function home() {
  const today = new Date().toISOString().slice(0,10);
  const [appointmentResult, medicineResult, recordResult] = await Promise.all([
    db.from('appointments').select('id,title,kind,at,status').gte('at', new Date().toISOString()).order('at').limit(3),
    db.from('medicines').select('id,name,status,times').eq('status','active'),
    db.from('records').select('id,title,category,created_at').order('created_at',{ascending:false}).limit(3)
  ]);
  const dashboardAppointments = (appointmentResult.data || []).filter(a => (a.status || 'Upcoming') === 'Upcoming');
  const dashboardMedicines = medicineResult.data || [];
  const dashboardRecords = recordResult.data || [];
  const p = pregnancy(), prof = state.profile, [title, text] = TRIMESTERS[p.tri];
  if (journeyUserId !== state.user.id) {
    journeyUserId = state.user.id;
    journeyWeek = p.week;
  }
  const displayWeek = Math.max(1, Math.min(WEEKLY_JOURNEY.length, journeyWeek));
  const week = WEEKLY_JOURNEY[displayWeek - 1];
  const nextMilestone = PREGNANCY_MILESTONES.find(milestone => milestone.week >= p.week);
  const milestoneItems = PREGNANCY_MILESTONES.map(m => `<button type="button" class="milestone-item ${m.week < p.week ? 'past' : ''}" data-milestone="${m.week}">
    <span class="milestone-week">Week ${m.week}</span><span><strong>${m.title}</strong><small>${m.detail}</small></span></button>`).join('');
  const ticks = Array.from({ length: 40 }, (_, i) => `<i class="${i + 1 < p.week ? 'p' : i + 1 === p.week ? 'n' : ''}"></i>`).join('');
  const dueDate = new Date(prof.due_date + 'T00:00:00');
  view(`<section class="welcome">
    <div><p class="eyebrow">YOUR JOURNEY, YOUR PACE</p>
      <h1>Good to see you, ${esc(prof.name)}</h1>
      <p class="muted">Your pregnancy, one step at a time.</p></div>
    <button class="welcome-profile" type="button" id="edit-profile" aria-label="View or edit your profile">
      <span class="welcome-avatar" aria-hidden="true">${esc((prof.name || 'M').trim().charAt(0).toUpperCase())}</span>
      <span>My profile <span aria-hidden="true">→</span></span>
    </button>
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
  <section class="dashboard-grid operational-dashboard" aria-label="Health management overview">
    <article class="card"><p class="eyebrow">COMING UP</p><h2>Appointments</h2>${dashboardAppointments.length ? dashboardAppointments.map(a=>`<div class="dashboard-mini-row"><strong>${esc(a.title)}</strong><span>${new Date(a.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</span></div>`).join('') : '<p class="mute">No upcoming appointments.</p>'}<button type="button" class="small ghost" data-home-tab="appts">Manage appointments</button></article>
    <article class="card"><p class="eyebrow">YOUR ROUTINE</p><h2>Medicine schedules</h2><p class="dashboard-number">${dashboardMedicines.length}</p><p class="mute">Active prescribed schedules</p><button type="button" class="small ghost" data-home-tab="meds">Review medicines</button></article>
    <article class="card"><p class="eyebrow">RECENTLY SAVED</p><h2>Medical records</h2>${dashboardRecords.length ? dashboardRecords.map(r=>`<div class="dashboard-mini-row"><strong>${esc(r.title)}</strong><span>${new Date(r.created_at).toLocaleDateString()}</span></div>`).join('') : '<p class="mute">No reports uploaded yet.</p>'}<button type="button" class="small ghost" data-home-tab="records">View records</button></article>
  </section>
  <section class="home-shortcuts" aria-label="Quick actions">
    <div class="shortcuts-heading"><div><p class="eyebrow">MAKE TODAY A LITTLE EASIER</p><h2>Your shortcuts</h2></div></div>
    <div class="shortcut-grid">
      <button class="shortcut-card" type="button" data-home-tab="appts"><span class="shortcut-icon icon-calendar" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3.5v3M16.5 3.5v3M4 9.5h16M8 13h3M8 16.5h2"/></svg></span><span><strong>Appointments</strong><small>Plan visits and scans</small></span><span class="shortcut-arrow" aria-hidden="true">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="journal"><span class="shortcut-icon icon-journal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h10a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2z"/><path d="M6 17.5H4.5a1 1 0 0 0 0 2H6M10 8h5M10 12h5M10 16h3"/></svg></span><span><strong>Daily journal</strong><small>Check in with yourself</small></span><span class="shortcut-arrow" aria-hidden="true">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="meds"><span class="shortcut-icon icon-medicine" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m8 4 12 12a4.25 4.25 0 0 1-6 6L2 10a4.25 4.25 0 0 1 6-6Z"/><path d="m6 12 6-6"/></svg></span><span><strong>Medicines</strong><small>Review today's schedule</small></span><span class="shortcut-arrow" aria-hidden="true">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="records"><span class="shortcut-icon icon-records" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h8l4 4v13H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M14 3.5v5h5M8 13h8M8 16.5h6"/></svg></span><span><strong>Health records</strong><small>Keep reports together</small></span><span class="shortcut-arrow" aria-hidden="true">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="health"><span class="shortcut-icon">♡</span><span><strong>Health journal</strong><small>Symptoms and measurements</small></span><span class="shortcut-arrow">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="nutrition"><span class="shortcut-icon">✿</span><span><strong>Nutrition</strong><small>Keep a meal diary</small></span><span class="shortcut-arrow">→</span></button>
      <button class="shortcut-card" type="button" data-home-tab="timeline"><span class="shortcut-icon">◷</span><span><strong>Journey timeline</strong><small>See your milestones</small></span><span class="shortcut-arrow">→</span></button>
    </div>
  </section>
  <section class="next-milestone card">
    <span class="next-milestone-icon" aria-hidden="true">✦</span>
    <div><p class="eyebrow">${nextMilestone ? 'COMING UP IN YOUR JOURNEY' : 'A MOMENT TO CELEBRATE'}</p>
      <h2>${nextMilestone ? esc(nextMilestone.title) : 'You’ve reached the end of the weekly guide'}</h2>
      <p>${nextMilestone ? `Week ${nextMilestone.week} · ${esc(nextMilestone.detail)}` : 'Your due date is an estimate; your care team can guide you on next steps.'}</p>
    </div>
    ${nextMilestone ? `<button type="button" class="ghost small" data-milestone="${nextMilestone.week}">Explore</button>` : ''}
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
  const navigateHome = e => {
    const shortcut = e.target.closest('[data-home-tab]');
    if (!shortcut) return;
    state.tab = shortcut.dataset.homeTab;
    state.partnerMode = false;
    state.render();
  };
  q('.home-shortcuts').onclick = navigateHome;
  q('.operational-dashboard').onclick = navigateHome;
  q('.next-milestone').onclick = e => {
    const milestone = e.target.closest('[data-milestone]');
    if (!milestone) return;
    journeyWeek = Number(milestone.dataset.milestone);
    home();
    q('.week-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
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
