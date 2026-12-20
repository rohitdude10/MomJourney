import { db } from './db.js';
import { $nav, esc, state, view } from './util.js';
import { authView } from './views/auth.js';
import { setupView } from './views/setup.js';
import { home } from './views/home.js';
import { appts } from './views/appts.js';
import { records } from './views/records.js';
import { meds, startReminders, setReminderMedicines, setReminderAppointments } from './views/meds.js';
import { journal } from './views/journal.js';
import { list } from './views/list.js';
import { privacy } from './views/privacy.js';
import { sharedHome } from './views/shared.js';
import { profile } from './views/profile.js';
import { landingView } from './views/landing.js';
import { health } from './views/health.js';
import { nutrition } from './views/nutrition.js';
import { timeline } from './views/timeline.js';
import { baby } from './views/baby.js';

const TABS = { home: ['Home', home], appts: ['Visits', appts], records: ['Records', records], meds: ['Medicines', meds], health: ['Health', health], journal: ['Journal', journal], nutrition: ['Nutrition', nutrition], timeline: ['Timeline', timeline], list: ['Delivery', list], baby: ['Baby', baby], shared: ['Shared with me', sharedHome], profile: ['Profile', profile], privacy: ['Privacy', privacy] };
const $topbar = document.getElementById('topbar');

function shell() {
  $topbar.hidden = false;
  $nav.hidden = false;
  document.getElementById('session-message').textContent = '';
  document.getElementById('session-message').classList.remove('error');
  const tabs = state.partnerMode
    ? [['shared', TABS.shared]]
    : Object.entries(TABS).filter(([key]) => key !== 'shared' || state.partnerShares.length > 0);
  document.querySelector('.brand').onclick = e => {
    e.preventDefault();
    if (!state.profile) {
      state.partnerMode = true;
      state.tab = 'shared';
    } else {
      state.partnerMode = false;
      state.tab = 'home';
    }
    shell();
  };
  $nav.innerHTML = tabs.map(([k, [label]]) =>
    `<button type="button" data-t="${k}" class="${k === state.tab ? 'on' : ''}"${k === state.tab ? ' aria-current="page"' : ''}>${label}</button>`
  ).join('');
  $nav.onclick = e => {
    const button = e.target.closest('button[data-t]');
    if (button && TABS[button.dataset.t]) {
      state.tab = button.dataset.t;
      state.partnerMode = state.tab === 'shared';
      if (state.partnerMode && !state.partnerShare) state.partnerShare = state.partnerShares[0] || null;
      shell();
    }
  };
  document.getElementById('out').onclick = async () => {
    const { error } = await db.auth.signOut();
    if (error) {
      const message = document.getElementById('session-message');
      message.textContent = error.message;
      message.classList.add('error');
      return;
    }
    state.user = state.profile = null;
    state.tab = 'home';
    state.partnerMode = false;
    state.partnerShare = null;
    state.partnerShares = [];
    $topbar.hidden = true;
    landingView();
  };
  TABS[state.tab][1]();
}

async function boot() {
  $topbar.hidden = true;
  $nav.hidden = true;
  const sessionResult = await db.auth.getSession();
  if (sessionResult.error) return bootError('Could not load your account', sessionResult.error.message);
  state.user = sessionResult.data.session?.user || null;
  if (!state.user) return landingView();
  const medicineResult = await db.from('medicines').select('*').eq('status', 'active');
  if (!medicineResult.error) setReminderMedicines(medicineResult.data || []);
  const appointmentResult = await db.from('appointments').select('id,title,at,status').gte('at', new Date().toISOString());
  if (!appointmentResult.error) setReminderAppointments(appointmentResult.data || []);
  const res = await db.from('profiles').select('*').eq('user_id', state.user.id).maybeSingle();
  if (res.error) return bootError('Could not load your profile', res.error.message);
  state.profile = res.data;
  const shares = await db.from('partner_access').select('*').eq('partner_user_id', state.user.id);
  if (shares.error) return bootError('Database update required', `${shares.error.message} Run migration_partner_access.sql in the Supabase SQL Editor.`);
  state.partnerShares = shares.data || [];
  state.partnerShare = state.partnerShares[0] || null;
  state.partnerMode = !state.profile && state.partnerShares.length > 0;
  state.tab = state.partnerMode ? 'shared' : 'home';
  if (state.profile || state.partnerMode) shell();
  else setupView();
}

function bootError(title, detail) {
  $topbar.hidden = true;
  $nav.hidden = true;
  view(`<section class="card"><h1>${title}</h1><p class="err" role="alert">${esc(detail)}</p></section>`);
}

state.boot = boot;
state.render = shell;
startReminders();
boot();
