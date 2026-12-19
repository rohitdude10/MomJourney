import { db } from '../db.js';
import { $app, $nav, q, esc, state, view } from '../util.js';

export function authView(msg = '') {
  $nav.hidden = true;
  view(`<section class="auth-page">
  <div class="auth-intro"><span class="brand-mark" aria-hidden="true">m</span><p class="eyebrow">A GENTLER WAY TO STAY ORGANIZED</p>
    <h1>Welcome to MomJourney</h1><p class="muted">Your pregnancy companion, here for every little milestone. It supports you; it does not replace your doctor.</p></div>
  <form class="card" id="f"><label for="em">Email</label><input id="em" type="email" required autocomplete="email">
  <label for="pw">Password (6+ characters)</label><input id="pw" type="password" minlength="6" required autocomplete="current-password">
  <p class="err" id="msg" role="alert">${esc(msg)}</p>
  <div class="auth-actions"><button>Log in</button><button type="button" class="ghost" id="up">Create account</button></div></form></section>`);
  const creds = () => ({ email: q('#em').value, password: q('#pw').value });
  q('#f').onsubmit = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword(creds());
    error ? authView(error.message) : state.boot();
  };
  q('#up').onclick = async () => {
    const c = creds();
    if (!c.email || c.password.length < 6) return authView('Enter an email and a password of 6+ characters.');
    const { data, error } = await db.auth.signUp(c);
    if (error) authView(error.message);
    else if (!data.session) authView('Check your email to confirm your account, then log in.');
    else state.boot();
  };
}
