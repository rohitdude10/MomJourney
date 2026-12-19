import { db } from '../db.js';
import { $app, q, esc, state, view } from '../util.js';

export async function records() {
  const { data = [] } = await db.from('records').select('*').order('created_at', { ascending: false });
  view(`<h2>Reports and prescriptions</h2><form class="card" id="f"><label for="t">Title</label><input id="t" required placeholder="20-week scan report">
  <label for="c">Record type</label><select id="c">${['Scan', 'Blood test', 'Prescription', 'Other'].map(x => `<option>${x}</option>`).join('')}</select>
  <label for="u">File (PDF or image, up to 10 MB)</label><input id="u" type="file" accept="image/*,application/pdf" required><p class="err" id="msg"></p><button>Upload</button></form>
  <div class="card">${data.map(r => `<div class="row"><span><b>${esc(r.title)}</b> <span class="mute">${esc(r.category || 'Other')}</span><br><span class="mute">${new Date(r.created_at).toLocaleDateString()}</span></span>
  <span><button class="small" data-open="${esc(r.file_path)}">Open</button> <button class="small ghost" data-del="${r.id}" data-path="${esc(r.file_path)}">Delete</button></span></div>`).join('') || '<p class="mute">No records yet. Upload your first report above.</p>'}</div>`);
  q('#f').onsubmit = async e => {
    e.preventDefault();
    const f = q('#u').files[0];
    if (f.size > 10 * 1048576) return (q('#msg').textContent = 'File is larger than 10 MB.');
    const path = `${state.user.id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`;
    const up = await db.storage.from('records').upload(path, f);
    if (up.error) return (q('#msg').textContent = up.error.message);
    const saved = await db.from('records').insert({ title: q('#t').value, category: q('#c').value, file_path: path });
    if (saved.error) {
      const cleanup = await db.storage.from('records').remove([path]);
      q('#msg').textContent = cleanup.error
        ? `${saved.error.message} The uploaded file could not be removed: ${cleanup.error.message}`
        : saved.error.message;
      return;
    }
    records();
  };
  $app.onclick = async e => {
    const d = e.target.dataset;
    if (d.open) { const { data } = await db.storage.from('records').createSignedUrl(d.open, 60); if (data) window.open(data.signedUrl, '_blank', 'noopener'); }
    if (d.del) { await db.storage.from('records').remove([d.path]); await db.from('records').delete().eq('id', d.del); records(); }
  };
}
