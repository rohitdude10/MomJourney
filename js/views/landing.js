import { $nav, q, state, view } from '../util.js';
import { authView } from './auth.js';

const icons = {
  journey: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z"/><path d="M8 12h2l1-2 2 4 1-2h2"/></svg>',
  organize: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h7"/></svg>',
  wellbeing: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z"/><path d="M9 12h6"/></svg>'
};

export function landingView() {
  $nav.hidden = true;
  view(`<div class="landing-page">
    <header class="landing-nav">
      <a class="landing-brand" href="#" aria-label="MomJourney home">
        <span class="brand-mark" aria-hidden="true">m</span>
        <span>MomJourney<small>your pregnancy companion</small></span>
      </a>
      <div class="landing-nav-actions">
        <button type="button" class="ghost small" data-auth="login">Sign in</button>
        <button type="button" class="small" data-auth="signup">Create account</button>
      </div>
    </header>
    <section class="landing-hero">
      <div class="landing-copy">
        <p class="eyebrow"><span class="eyebrow-dot"></span> A LITTLE MORE SUPPORTED, EVERY DAY</p>
        <h1>Your pregnancy journey, all in one gentle place.</h1>
        <p class="landing-lede">Follow your weeks, keep your appointments close, and make space for the little moments along the way.</p>
        <div class="landing-cta">
          <button type="button" class="landing-primary" data-auth="signup">Start your journey <span aria-hidden="true">→</span></button>
          <button type="button" class="landing-secondary" data-auth="login">I already have an account</button>
        </div>
        <p class="landing-reassurance"><span aria-hidden="true">♡</span> A supportive organizer, not a replacement for your care team.</p>
      </div>
      <div class="landing-art" aria-label="A preview of your pregnancy journey">
        <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
        <div class="art-flower flower-one" aria-hidden="true">✳</div>
        <div class="art-flower flower-two" aria-hidden="true">✦</div>
        <div class="art-card">
          <div class="art-card-top"><span class="art-heart" aria-hidden="true">♡</span><span class="art-kicker">YOUR JOURNEY</span></div>
          <p class="art-week">Week</p><p class="art-number">24<span> / 40</span></p>
          <div class="art-progress"><span></span></div>
          <div class="art-card-bottom"><span>One week at a time</span><span aria-hidden="true">✧</span></div>
        </div>
        <div class="art-note"><span class="art-note-icon" aria-hidden="true">✓</span><span><strong>All in one place</strong><small>Notes, visits & little wins</small></span></div>
        <div class="art-leaf leaf-one" aria-hidden="true"></div><div class="art-leaf leaf-two" aria-hidden="true"></div>
      </div>
    </section>
    <section class="landing-features">
      <div class="landing-section-heading"><p class="eyebrow">MADE FOR YOUR EVERYDAY</p><h2>A calmer way to keep track</h2><p>Small, thoughtful tools to help make a busy season feel more manageable.</p></div>
      <div class="landing-feature-grid">
        <article class="landing-feature feature-green"><span class="feature-icon">${icons.journey}</span><h3>Your week, at a glance</h3><p>See your estimated week, trimester, due date, and gentle weekly information in one place.</p></article>
        <article class="landing-feature feature-peach"><span class="feature-icon">${icons.organize}</span><h3>Keep the details together</h3><p>Organize appointments, medical reports, and prescribed medicine reminders without the scattered notes.</p></article>
        <article class="landing-feature feature-lilac"><span class="feature-icon">${icons.wellbeing}</span><h3>Make room for you</h3><p>Keep a simple daily journal for mood, sleep, hydration, activity, and anything you want to remember.</p></article>
      </div>
    </section>
    <section class="landing-bottom">
      <div><p class="eyebrow">YOUR JOURNEY IS YOURS</p><h2>Start with what matters today.</h2><p>Your information stays in your account. Share only what feels right for you.</p></div>
      <button type="button" data-auth="signup">Create your account <span aria-hidden="true">→</span></button>
    </section>
    <footer class="landing-footer"><a class="landing-footer-brand" href="#">MomJourney</a><span>Made to support you, never to replace medical advice.</span></footer>
  </div>`);

  q('.landing-nav').onclick = e => {
    const action = e.target.closest('[data-auth]');
    if (action) authView('', action.dataset.auth);
  };
  q('.landing-hero').onclick = e => {
    const action = e.target.closest('[data-auth]');
    if (action) authView('', action.dataset.auth);
  };
  q('.landing-bottom').onclick = e => {
    const action = e.target.closest('[data-auth]');
    if (action) authView('', action.dataset.auth);
  };
  q('.landing-footer-brand').onclick = e => {
    e.preventDefault();
    state.tab = 'home';
    landingView();
  };
}
