import { db } from '../db.js';
import { $nav, q, addDays, esc, state, view } from '../util.js';

export function setupView() {
  $nav.hidden = true;
  view(`<section class="setup-page"><p class="eyebrow">LET'S GET STARTED</p><h1>Set up your pregnancy</h1>
  <p class="muted">A few details help us make your journey feel more personal.</p><form class="card" id="f">
  <label for="n">Your name</label><input id="n" required>
  <label for="m">I know my</label><select id="m"><option value="lmp">Last menstrual period (LMP)</option><option value="edd">Doctor-confirmed due date</option></select>
  <label for="d">Date</label><input id="d" type="date" required>
  <p class="mute">Dates are estimates. Your doctor's dating always comes first.</p><p class="err" id="msg" role="alert"></p><button>Save and open dashboard</button></form></section>`);
  q('#f').onsubmit = async e => {
    e.preventDefault();
    const edd = q('#m').value === 'edd', date = q('#d').value;
    const lmp = edd ? addDays(date, -280) : date, due = edd ? date : addDays(date, 280);
    const { error } = await db.from('profiles').upsert({ user_id: state.user.id, name: q('#n').value, lmp, due_date: due });
    error ? (q('#msg').textContent = error.message) : state.boot();
  };
  const partner = document.createElement('section');
  partner.className = 'card partner-option';
  partner.innerHTML = `<h2>Joining as a partner?</h2><p class="mute">You do not need a pregnancy profile. Share this account ID with the person who wants to give you read-only access.</p>
    <code class="account-id">${esc(state.user.id)}</code><div class="partner-actions"><button class="ghost small" id="copy-partner-id" type="button">Copy account ID</button>
    <button class="small" id="check-partner-access" type="button">Check for shared access</button></div><p class="status" id="partner-msg" role="status" aria-live="polite"></p>`;
  document.querySelector('.setup-page').appendChild(partner);
  q('#copy-partner-id').onclick = async () => {
    try {
      await navigator.clipboard.writeText(state.user.id);
      q('#partner-msg').textContent = 'Account ID copied.';
    } catch (error) {
      q('#partner-msg').textContent = 'Could not copy automatically. Select and copy the account ID above.';
      q('#partner-msg').classList.add('error');
    }
  };
  q('#check-partner-access').onclick = () => state.boot();
}
