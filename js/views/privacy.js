import { db } from '../db.js';
import { q, iso, esc, state, view } from '../util.js';

const SHARE_OPTIONS = [
  ['appointments', 'Appointments and scans', 'can_appointments'],
  ['medicine-reminders', 'Medicine schedules and reminders', 'can_medication_reminders'],
  ['delivery-checklist', 'Delivery checklist', 'can_delivery_checklist'],
  ['emergency-contact', 'Emergency contact', 'can_emergency_contact'],
  ['medical-records', 'Medical reports and prescriptions', 'can_medical_records'],
  ['journal', 'Journal, symptoms, and wellness notes', 'can_journal']
];

export async function privacy() {
  const { data: access = [], error: accessError } = await db.from('partner_access')
    .select('*').eq('owner_user_id', state.user.id).order('created_at', { ascending: false });
  const accessList = accessError
    ? `<p class="err" role="alert">Could not load partner access: ${esc(accessError.message)}. Apply migration_partner_access.sql in Supabase.</p>`
    : access.length
      ? access.map(item => {
        const shared = SHARE_OPTIONS.filter(([, , key]) => item[key]).map(([, label]) => label);
        return `<div class="row"><span><strong>Account ending ${esc(item.partner_user_id.slice(-6))}</strong><br><span class="mute">${esc(shared.join(', ') || 'No data shared')}</span></span><button type="button" class="small ghost" data-revoke="${item.id}">Revoke</button></div>`;
      }).join('')
      : '<p class="mute">No partner accounts have access.</p>';

  view(`<h1>Privacy and your data</h1>
    <p class="muted">Download a copy of the information stored in your MomJourney account.</p>
    <section class="card privacy-card">
      <h2>Partner access</h2>
      <p>Share read-only access with a partner who already has a MomJourney account. They can copy their account ID from their Shared page. Access takes effect immediately and can be revoked here.</p>
      <div class="account-id"><span>Your account ID</span><code id="account-id">${esc(state.user.id)}</code><button id="copy-account" class="small ghost" type="button">Copy ID</button></div>
      <p class="mute">Only select information you are comfortable sharing. Reports and journal notes may contain sensitive health information.</p>
      <form id="share-form">
        <label for="partner-id">Partner account ID</label><input id="partner-id" required autocomplete="off" pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx">
        <fieldset class="share-options"><legend>Information to share</legend>
          ${SHARE_OPTIONS.map(([id, label]) => `<label><input type="checkbox" id="scope-${id}" checked> ${label}</label>`).join('')}
        </fieldset>
        <p class="status" id="share-msg" role="status" aria-live="polite"></p><button type="submit">Grant read-only access</button>
      </form>
      <h3>People with access</h3><div id="share-list">${accessList}</div>
    </section>
    <section class="card privacy-card">
      <h2>Export or back up your data</h2>
      <p>The JSON backup includes your profile, visits, reports metadata, medicines, medicine logs, journal, delivery checklist, health logs, meal logs, pregnancy events, baby logs, birth preferences, hospital bag and preparation tasks, and partner-access settings.</p>
      <p class="mute">Uploaded report files are not included in this JSON file. You can open and download them individually from Reports. Store your backup somewhere private.</p>
      <p class="status" id="export-msg" role="status" aria-live="polite"></p>
      <button id="export-data" type="button">Download data backup</button>
    </section>
    <section class="card privacy-card">
      <h2>Account privacy</h2>
      <p>MomJourney relies on Supabase row-level security and private file storage to keep account data restricted. Confirm the policies in <code>schema.sql</code> are applied to your Supabase project before using real health information.</p>
      <p class="mute">This app is a personal organizer, not a medical record system or replacement for your clinician's records.</p>
    </section>`);

  q('#copy-account').onclick = async () => {
    const message = q('#share-msg');
    try {
      await navigator.clipboard.writeText(state.user.id);
      message.textContent = 'Account ID copied.';
      message.classList.remove('error');
    } catch (error) {
      message.textContent = 'Could not copy automatically. Select and copy the account ID above.';
      message.classList.add('error');
    }
  };
  q('#share-form').onsubmit = async e => {
    e.preventDefault();
    const partnerId = q('#partner-id').value.trim();
    const message = q('#share-msg');
    if (partnerId.toLowerCase() === state.user.id.toLowerCase()) {
      message.textContent = 'You cannot share access with your own account.';
      message.classList.add('error');
      return;
    }
    message.classList.remove('error');
    const permissions = Object.fromEntries(SHARE_OPTIONS.map(([id, , key]) => [key, q(`#scope-${id}`).checked]));
    if (!Object.values(permissions).some(Boolean)) {
      message.textContent = 'Select at least one type of information to share.';
      message.classList.add('error');
      return;
    }
    const { error } = await db.from('partner_access').upsert({
      owner_user_id: state.user.id,
      partner_user_id: partnerId,
      ...permissions,
      shared_emergency_name: permissions.can_emergency_contact ? state.profile.emergency_name : null,
      shared_emergency_phone: permissions.can_emergency_contact ? state.profile.emergency_phone : null
    }, { onConflict: 'owner_user_id,partner_user_id' });
    if (error) {
      message.textContent = error.message;
      message.classList.add('error');
      return;
    }
    await privacy();
    q('#share-msg').textContent = 'Read-only access has been granted.';
  };
  q('#share-list').onclick = async e => {
    const button = e.target.closest('button[data-revoke]');
    if (!button) return;
    const { error } = await db.from('partner_access').delete().eq('id', button.dataset.revoke);
    if (error) {
      q('#share-msg').textContent = error.message;
      q('#share-msg').classList.add('error');
      return;
    }
    await privacy();
  };

  q('#export-data').onclick = async () => {
    const button = q('#export-data'), message = q('#export-msg');
    button.disabled = true;
    message.classList.remove('error');
    message.textContent = 'Preparing your backup…';
    const results = await Promise.all([
      db.from('profiles').select('*').eq('user_id', state.user.id).maybeSingle(),
      db.from('appointments').select('*').order('at'),
      db.from('records').select('*').order('created_at'),
      db.from('medicines').select('*').order('name'),
      db.from('medicine_logs').select('*').order('taken_on'),
      db.from('journal').select('*').order('day'),
      db.from('checklist_items').select('*').order('label'),
      db.from('partner_access').select('*').eq('owner_user_id', state.user.id),
      db.from('symptom_logs').select('*').order('logged_on'),
      db.from('health_metrics').select('*').order('measured_on'),
      db.from('consultation_questions').select('*').order('created_at'),
      db.from('meal_logs').select('*').order('eaten_on'),
      db.from('pregnancy_events').select('*').order('event_date'),
      db.from('baby_profiles').select('*'),
      db.from('baby_logs').select('*').order('logged_at'),
      db.from('birth_preferences').select('*'),
      db.from('hospital_bag_items').select('*'),
      db.from('partner_tasks').select('*')
    ]);
    const failed = results.find(result => result.error);
    if (failed) {
      message.textContent = `Backup failed: ${failed.error.message}`;
      message.classList.add('error');
      button.disabled = false;
      return;
    }

    const [profile, appointments, records, medicines, medicineLogs, journal, checklist, partnerAccess, symptoms, metrics, questions, meals, events, babyProfile, babyLogs, birthPreferences, hospitalBag, partnerTasks] = results;
    const backup = {
      app: 'MomJourney',
      format_version: 1,
      exported_at: new Date().toISOString(),
      profile: profile.data,
      appointments: appointments.data || [],
      records: records.data || [],
      medicines: medicines.data || [],
      medicine_logs: medicineLogs.data || [],
      journal: journal.data || [],
      checklist_items: checklist.data || [],
      partner_access: partnerAccess.data || [],
      symptom_logs: symptoms.data || [],
      health_metrics: metrics.data || [],
      consultation_questions: questions.data || [],
      meal_logs: meals.data || [],
      pregnancy_events: events.data || [],
      baby_profiles: babyProfile.data || [],
      baby_logs: babyLogs.data || [],
      birth_preferences: birthPreferences.data || [],
      hospital_bag_items: hospitalBag.data || [],
      partner_tasks: partnerTasks.data || []
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `momjourney-backup-${iso(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.textContent = 'Your data backup was downloaded.';
    button.disabled = false;
  };
}
