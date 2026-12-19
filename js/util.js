export const $app = document.getElementById('app');
export const $nav = document.getElementById('nav');
export const state = {
  user: null,
  profile: null,
  partnerMode: false,
  partnerShare: null,
  partnerShares: [],
  tab: 'home',
  boot: null,
  render: null
};
export const q = s => $app.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
// Replaces the page and clears old click/change handlers so views don't stack them.
export const view = html => { $app.innerHTML = html; $app.onclick = null; $app.onchange = null; };
export function pregnancy() {
  const today = iso(new Date()), d = Math.max(0, daysBetween(state.profile.lmp, today));
  const week = Math.min(42, Math.floor(d / 7) + 1);
  return { week, day: d % 7, tri: week < 14 ? 1 : week < 28 ? 2 : 3, left: daysBetween(today, state.profile.due_date) };
}
