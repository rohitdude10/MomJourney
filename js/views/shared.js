import { db } from '../db.js';
import { $app, q, esc, state, view } from '../util.js';
import { setReminderMedicines } from './meds.js';

const emptyResult = Promise.resolve({ data: [], error: null });

export async function sharedHome() {
  const share = state.partnerShare;
  if (!share) {
    view('<section class="card"><h1>No shared journey selected</h1><p class="mute">Ask the MomJourney account owner to share access with your account ID.</p></section>');
    return;
  }

  const ownerId = share.owner_user_id;
  const requests = await Promise.all([
    share.can_appointments
      ? db.from('appointments').select('*').eq('user_id', ownerId).order('at')
      : emptyResult,
    share.can_medication_reminders
      ? db.from('medicines').select('*').eq('user_id', ownerId).order('name')
      : emptyResult,
    share.can_delivery_checklist
      ? db.from('checklist_items').select('*').eq('user_id', ownerId).order('label')
      : emptyResult,
    share.can_medical_records
      ? db.from('records').select('*').eq('user_id', ownerId).order('created_at', { ascending: false })
      : emptyResult,
    share.can_journal
      ? db.from('journal').select('*').eq('user_id', ownerId).order('day', { ascending: false }).limit(14)
      : emptyResult
  ]);
  const failed = requests.find(result => result.error);
  if (failed) {
    view(`<section class="card"><h1>Shared information unavailable</h1><p class="err" role="alert">${esc(failed.error.message)}</p></section>`);
    return;
  }

  const [appointments, medicines, checklist, records, journal] = requests.map(result => result.data || []);
  setReminderMedicines(medicines);
  const accountOptions = state.partnerShares.length > 1
    ? `<label for="shared-account">Shared account</label><select id="shared-account">${state.partnerShares.map(item => `<option value="${item.id}" ${item.id === share.id ? 'selected' : ''}>Account ending ${esc(item.owner_user_id.slice(-6))}</option>`).join('')}</select>`
    : '';
  const emergency = share.can_emergency_contact
    ? `<section class="card"><h2>Emergency contact</h2><p><strong>${esc(share.shared_emergency_name || 'Contact name not provided')}</strong><br>${esc(share.shared_emergency_phone || 'Phone number not provided')}</p></section>`
    : '';
  const appointmentSection = share.can_appointments
    ? `<section class="card shared-section"><h2>Appointments and scans</h2>${appointments.map(item => `<div class="row"><span><strong>${esc(item.title)}</strong> <span class="mute">${esc(item.kind)}</span><br><span class="mute">${new Date(item.at).toLocaleString()} ${esc(item.notes)}</span></span></div>`).join('') || '<p class="mute">No appointments shared yet.</p>'}</section>`
    : '';
  const medicineSection = share.can_medication_reminders
    ? `<section class="card shared-section"><h2>Medicine reminders</h2><p class="mute">Reminders are sent in this browser while MomJourney is open.</p>
      ${medicines.map(item => `<div class="row"><span><strong>${esc(item.name)}</strong> ${esc(item.dose)}<br><span class="mute">${item.times.split(',').map(time => esc(time.trim())).join(' · ')}</span></span></div>`).join('') || '<p class="mute">No medicine schedules shared yet.</p>'}
      ${medicines.length ? '<p class="status" id="reminder-msg" role="status" aria-live="polite"></p><button id="shared-notify" type="button">Enable shared reminders</button>' : ''}</section>`
    : '';
  const checklistSection = share.can_delivery_checklist
    ? `<section class="card shared-section"><h2>Delivery checklist</h2>${checklist.map(item => `<div class="row"><span class="${item.done ? 'done' : ''}">${item.done ? 'Done' : 'To do'} · ${esc(item.label)}</span></div>`).join('') || '<p class="mute">No checklist items shared yet.</p>'}</section>`
    : '';
  const recordsSection = share.can_medical_records
    ? `<section class="card shared-section"><h2>Medical reports</h2><p class="status" id="record-msg" role="status" aria-live="polite"></p>${records.map(item => `<div class="row"><span><strong>${esc(item.title)}</strong> <span class="mute">${esc(item.category || 'Other')}</span><br><span class="mute">${new Date(item.created_at).toLocaleDateString()}</span></span><button type="button" class="small" data-open="${esc(item.file_path)}">Open</button></div>`).join('') || '<p class="mute">No medical reports shared yet.</p>'}</section>`
    : '';
  const journalSection = share.can_journal
    ? `<section class="card shared-section"><h2>Journal and wellness notes</h2>${journal.map(item => `<div class="row"><span><strong>${item.day}</strong> ${esc(item.mood)}${item.sleep_hours != null ? ` · ${item.sleep_hours}h sleep` : ''}${item.water_glasses != null ? ` · ${item.water_glasses} glasses` : ''}${item.activity_type ? ` · ${esc(item.activity_type)} ${item.activity_minutes ?? ''} min` : ''}<br><span class="mute">${esc(item.note)} ${esc(item.activity_note)}</span></span></div>`).join('') || '<p class="mute">No journal entries shared yet.</p>'}</section>`
    : '';

  view(`<section class="shared-heading"><p class="eyebrow">READ-ONLY SHARED ACCESS</p><h1>Shared pregnancy journey</h1>
      <p class="muted">The account owner chose what to share. Contact them to make changes.</p>
      <p class="account-id">Your account ID: <code>${esc(state.user.id)}</code></p>${accountOptions}</section>
    ${emergency}${appointmentSection}${medicineSection}${checklistSection}${recordsSection}${journalSection}`);

  q('#shared-account')?.addEventListener('change', e => {
    state.partnerShare = state.partnerShares.find(item => item.id === e.target.value) || null;
    sharedHome();
  });
  q('#shared-notify')?.addEventListener('click', async () => {
    const message = q('#reminder-msg');
    if (!('Notification' in window)) {
      message.textContent = 'Browser notifications are not supported here.';
      return;
    }
    const permission = await Notification.requestPermission();
    message.textContent = permission === 'granted'
      ? 'Shared reminders are enabled while this page is open.'
      : 'Notifications were not enabled. You can change this in your browser settings.';
  });
  $app.onclick = async e => {
    const button = e.target.closest('button[data-open]');
    if (!button) return;
    const { data, error } = await db.storage.from('records').createSignedUrl(button.dataset.open, 60);
    if (error) {
      q('#record-msg').textContent = error.message;
      q('#record-msg').classList.add('error');
    } else if (data) {
      window.open(data.signedUrl, '_blank', 'noopener');
    }
  };
}
