import { db } from '../db.js';
import { $app, q, esc, state, view } from '../util.js';

const CATEGORIES=['Scan','Blood test','Prescription','Discharge summary','Other'];
const fmtDate=s=>s?new Date(`${s}T00:00:00`).toLocaleDateString():'';

export async function records() {
  const {data=[],error}=await db.from('records').select('*').order('record_date',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false});
  if(error) return view(`<section class="card"><h2>Medical records</h2><p class="err">${esc(error.message)}</p></section>`);
  view(`<header class="page-heading"><p class="eyebrow">YOUR HEALTH DOCUMENTS</p><h1>Medical records</h1><p class="muted">Securely organize reports, scans and prescriptions.</p></header>
    <form class="card" id="record-form"><h2>Upload a document</h2><label for="record-title">Document title</label><input id="record-title" required maxlength="140" placeholder="e.g. 20-week ultrasound report">
    <div class="form-grid"><div><label for="record-category">Category</label><select id="record-category">${CATEGORIES.map(x=>`<option>${x}</option>`).join('')}</select></div><div><label for="record-date">Report date</label><input id="record-date" type="date" value="${new Date().toISOString().slice(0,10)}"></div></div>
    <label for="record-description">Description / notes</label><textarea id="record-description" rows="2" maxlength="1000" placeholder="Optional context for this document"></textarea>
    <label for="record-file">File (PDF, JPG, PNG; maximum 10 MB)</label><input id="record-file" type="file" accept="application/pdf,image/jpeg,image/png" required><p class="status" id="record-message" role="status"></p><button type="submit">Upload document</button></form>
    <section class="card section-gap"><h2>Find a document</h2><div class="form-grid"><div><label for="record-search">Search title or description</label><input id="record-search" type="search" placeholder="Search records"></div><div><label for="record-filter">Category</label><select id="record-filter"><option value="">All categories</option>${CATEGORIES.map(x=>`<option>${x}</option>`).join('')}</select></div></div><div class="form-grid"><div><label for="record-from">From</label><input id="record-from" type="date"></div><div><label for="record-to">To</label><input id="record-to" type="date"></div></div><p class="mute" id="record-count"></p><div id="record-results"></div></section>`);
  const renderRows=()=>{
    const term=q('#record-search').value.trim().toLowerCase(), cat=q('#record-filter').value, from=q('#record-from').value, to=q('#record-to').value;
    const filtered=data.filter(r=>{const date=r.record_date||r.created_at?.slice(0,10)||''; return (!term||`${r.title} ${r.description||''}`.toLowerCase().includes(term))&&(!cat||r.category===cat)&&(!from||date>=from)&&(!to||date<=to);});
    q('#record-count').textContent=`Showing ${filtered.length} of ${data.length} documents`;
    q('#record-results').innerHTML=filtered.map(r=>`<article class="record-item"><div><strong>${esc(r.title)}</strong><p>${esc(r.category||'Other')} · ${fmtDate(r.record_date||r.created_at?.slice(0,10))}</p>${r.description?`<p>${esc(r.description)}</p>`:''}</div><div class="record-actions"><button class="small" data-record-open="${esc(r.file_path)}">Open</button><button class="small ghost" data-record-edit="${r.id}">Edit details</button><button class="small danger" data-record-delete="${r.id}" data-record-path="${esc(r.file_path)}">Delete</button></div></article>`).join('')||'<p class="mute">No documents match these filters.</p>';
  };
  ['#record-search','#record-filter','#record-from','#record-to'].forEach(s=>q(s).addEventListener('input',renderRows)); renderRows();
  q('#record-form').onsubmit=async e=>{
    e.preventDefault(); const file=q('#record-file').files[0], msg=q('#record-message');
    if(!file) return (msg.textContent='Choose a document to upload.');
    if(file.size>10*1048576) return (msg.textContent='File is larger than 10 MB.');
    if(!['application/pdf','image/jpeg','image/png'].includes(file.type)) return (msg.textContent='Only PDF, JPG and PNG files are supported.');
    const path=`${state.user.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g,'_')}`;
    msg.textContent='Uploading…';
    const up=await db.storage.from('records').upload(path,file,{contentType:file.type,upsert:false});
    if(up.error) return (msg.textContent=up.error.message);
    const saved=await db.from('records').insert({title:q('#record-title').value.trim(),category:q('#record-category').value,file_path:path,description:q('#record-description').value.trim(),record_date:q('#record-date').value||null});
    if(saved.error){const cleanup=await db.storage.from('records').remove([path]); msg.textContent=cleanup.error?`${saved.error.message} File cleanup failed: ${cleanup.error.message}`:saved.error.message;return;}
    records();
  };
  $app.onclick=async e=>{
    const b=e.target.closest('button'); if(!b)return;
    if(b.dataset.recordOpen){const {data:link,error:linkError}=await db.storage.from('records').createSignedUrl(b.dataset.recordOpen,120); if(linkError) alert(linkError.message); else if(link?.signedUrl) window.open(link.signedUrl,'_blank','noopener,noreferrer');}
    if(b.dataset.recordEdit){const r=data.find(x=>x.id===b.dataset.recordEdit); if(!r)return; const title=prompt('Document title',r.title); if(title===null)return; const category=prompt(`Category (${CATEGORIES.join(', ')})`,r.category||'Other'); if(category===null)return; if(!CATEGORIES.includes(category))return alert(`Choose one of: ${CATEGORIES.join(', ')}`); const recordDate=prompt('Report date (YYYY-MM-DD)',r.record_date||r.created_at?.slice(0,10)||''); if(recordDate===null)return; if(recordDate&&!/^\d{4}-\d{2}-\d{2}$/.test(recordDate))return alert('Enter the date as YYYY-MM-DD.'); const description=prompt('Description / notes',r.description||''); if(description===null)return; const {error:saveError}=await db.from('records').update({title:title.trim(),category,record_date:recordDate||null,description:description.trim()}).eq('id',r.id); if(saveError)alert(saveError.message); else records();}
    if(b.dataset.recordDelete && confirm('Delete this document and its uploaded file?')){const {error:storageError}=await db.storage.from('records').remove([b.dataset.recordPath]); if(storageError)return alert(`Could not delete file: ${storageError.message}`); const {error:rowError}=await db.from('records').delete().eq('id',b.dataset.recordDelete); if(rowError)alert(rowError.message); else records();}
  };
}
