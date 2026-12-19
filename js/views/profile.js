import { db } from '../db.js';
import { q, esc, addDays, iso, state, view } from '../util.js';

export function profile() {
  let saved = state.profile;
  view(`<section class="profile-page">
    <p class="eyebrow">YOUR ACCOUNT</p><h1>Personal profile</h1>
    <p class="muted">Keep your pregnancy dates and contact details up to date.</p>
    <form class="card" id="profile-form">
      <label for="profile-name">Your name</label><input id="profile-name" required autocomplete="name" value="${esc(saved.name)}">
      <label for="profile-email">Account email</label><input id="profile-email" type="email" readonly value="${esc(state.user.email)}" aria-describedby="email-note">
      <p class="mute" id="email-note">Your sign-in email is managed by your authentication account.</p>
      <fieldset class="profile-dates">
        <legend>Pregnancy dates</legend>
        <label for="date-basis">I know my</label><select id="date-basis"><option value="lmp">Last menstrual period (LMP)</option><option value="edd">Doctor-confirmed due date</option></select>
        <label for="pregnancy-date">Date</label><input id="pregnancy-date" type="date" required>
        <p class="mute">Use the date you trust. When you enter an LMP, the due date is estimated as 280 days later. A doctor-confirmed date takes priority.</p>
        <p class="date-preview" id="due-preview"></p>
      </fieldset>
      <fieldset class="profile-dates">
        <legend>Emergency contact</legend>
        <label for="emergency-name">Contact name</label><input id="emergency-name" autocomplete="off" value="${esc(saved.emergency_name)}">
        <label for="emergency-phone">Phone number</label><input id="emergency-phone" type="tel" autocomplete="tel" value="${esc(saved.emergency_phone)}">
      </fieldset>
      <p class="status" id="profile-msg" role="status" aria-live="polite"></p>
      <div class="profile-actions"><button type="submit">Save changes</button><button type="button" class="ghost" id="discard-profile">Discard changes</button></div>
    </form>
  </section>`);

  const dateInput = q('#pregnancy-date');
  const basis = q('#date-basis');
  dateInput.value = saved.lmp;
  let lastBasis = basis.value;
  const preview = () => {
    const date = dateInput.value;
    if (!date) {
      q('#due-preview').textContent = '';
      return;
    }
    const due = basis.value === 'edd' ? date : addDays(date, 280);
    q('#due-preview').textContent = `Estimated due date: ${new Date(`${due}T00:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}`;
  };
  basis.onchange = () => {
    dateInput.value = lastBasis === 'lmp' ? addDays(dateInput.value, 280) : addDays(dateInput.value, -280);
    lastBasis = basis.value;
    preview();
  };
  dateInput.onchange = preview;
  preview();

  q('#discard-profile').onclick = () => profile();
  q('#profile-form').onsubmit = async e => {
    e.preventDefault();
    const date = dateInput.value;
    const isEdd = basis.value === 'edd';
    const lmp = isEdd ? addDays(date, -280) : date;
    if (lmp > iso(new Date())) {
      q('#profile-msg').textContent = 'The last menstrual period date cannot be in the future.';
      q('#profile-msg').classList.add('error');
      return;
    }
    const update = {
      name: q('#profile-name').value.trim(),
      lmp,
      due_date: isEdd ? date : addDays(date, 280),
      emergency_name: q('#emergency-name').value.trim(),
      emergency_phone: q('#emergency-phone').value.trim()
    };
    const { data, error } = await db.from('profiles').update(update)
      .eq('user_id', state.user.id).select('*').single();
    if (error) {
      q('#profile-msg').textContent = error.message;
      q('#profile-msg').classList.add('error');
      return;
    }
    const contactChanged = saved.emergency_name !== update.emergency_name || saved.emergency_phone !== update.emergency_phone;
    state.profile = data;
    saved = data;
    if (contactChanged) {
      const { error: shareError } = await db.from('partner_access').update({
        shared_emergency_name: update.emergency_name,
        shared_emergency_phone: update.emergency_phone
      }).eq('owner_user_id', state.user.id).eq('can_emergency_contact', true);
      if (shareError) {
        q('#profile-msg').textContent = `Profile saved, but the shared emergency contact could not be updated: ${shareError.message}`;
        q('#profile-msg').classList.add('error');
        return;
      }
    }
    q('#profile-msg').textContent = 'Profile saved.';
    q('#profile-msg').classList.remove('error');
  };
}
