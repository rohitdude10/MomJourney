import { db } from '../db.js';
import { $nav, q, esc, state, view } from '../util.js';
import { landingView } from './landing.js';

export function authView(msg = '', initialMode = 'login') {
  $nav.hidden = true;
  let mode = initialMode;
  view(`<section class="auth-page">
  <button class="auth-back" type="button" id="back-home"><span aria-hidden="true">←</span> Back to home</button>
  <div class="auth-intro"><span class="brand-mark" aria-hidden="true">m</span><p class="eyebrow">A GENTLER WAY TO STAY ORGANIZED</p>
    <h1 id="auth-title"></h1><p class="muted">Your pregnancy companion, here for every little milestone. It supports you; it does not replace your doctor.</p></div>
  <form class="card" id="f"><label for="em">Email</label><input id="em" type="email" required autocomplete="email">
  <label for="pw" id="password-label">Password</label><input id="pw" type="password" minlength="6" required autocomplete="current-password">
  <p class="password-help mute" id="password-help" hidden>Use at least 6 characters.</p>
  <p class="err" id="msg" role="alert">${esc(msg)}</p>
  <div class="auth-actions"><button id="submit-auth"></button><button type="button" class="ghost" id="toggle-auth"></button></div></form></section>`);
  const creds = () => ({ email: q('#em').value, password: q('#pw').value });
  const renderMode = () => {
    const signup = mode === 'signup';
    q('#auth-title').textContent = signup ? 'Create your account' : 'Welcome back';
    q('#password-label').textContent = signup ? 'Password (6+ characters)' : 'Password';
    q('#pw').autocomplete = signup ? 'new-password' : 'current-password';
    q('#pw').minLength = 6;
    q('#pw').setAttribute('aria-describedby', 'password-help');
    q('#password-help').hidden = !signup;
    q('#submit-auth').textContent = signup ? 'Create account' : 'Log in';
    q('#toggle-auth').textContent = signup ? 'I already have an account' : 'Create account';
    q('#msg').textContent = msg;
  };
  const setMessage = text => {
    msg = text;
    q('#msg').textContent = text;
  };
  renderMode();
  q('#back-home').onclick = landingView;
  q('#toggle-auth').onclick = () => {
    mode = mode === 'signup' ? 'login' : 'signup';
    setMessage('');
    renderMode();
  };
  q('#f').onsubmit = async e => {
    e.preventDefault();
    const c = creds();
    if (mode === 'signup') {
      const { data, error } = await db.auth.signUp(c);
      if (error) setMessage(error.message);
      else if (!data.session) {
        mode = 'login';
        renderMode();
        setMessage('Check your email to confirm your account, then log in.');
      } else state.boot();
      return;
    }
    const { error } = await db.auth.signInWithPassword(c);
    error ? setMessage(error.message) : state.boot();
  };
}
