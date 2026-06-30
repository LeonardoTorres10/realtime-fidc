/* ===== ADD / EDIT FORM ===== */
requireAuth();

// Impede o browser de abrir arquivos arrastados fora da zona de upload
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop',     e => e.preventDefault());

document.getElementById('header-logo').innerHTML = `
  <a href="dashboard.html" style="display:flex;align-items:center;gap:10px;text-decoration:none;">
    ${logoSVG(36)}
    <div>
      <div style="font-size:0.85rem;font-weight:700;letter-spacing:0.1em;color:#C4952A;">REAL TIME</div>
      <div style="font-size:0.6rem;letter-spacing:0.2em;color:rgba(196,149,42,0.55);">FIDC</div>
    </div>
  </a>`;

const editId = window.location.hash.slice(1) || null;
let editClientData = null;
let socioCount = 0;
let enderecoCount = 0;
let uploadedFiles = [];
let pendingFiles  = [];

// ===== MASKS =====
document.getElementById('cnpj').addEventListener('input', function() {
  this.value = maskCNPJ(this.value);
});

function maskDate(el) {
  if (!el) return;
  el.addEventListener('input', function() {
    let v = this.value.replace(/\D/g, '');
    if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
    if (v.length >= 6) v = v.slice(0, 5) + '/' + v.slice(5, 9);
    this.value = v;
  });
}
maskDate(document.getElementById('fundacao'));
maskDate(document.getElementById('data-relatorio'));

// ===== DOCUMENTOS ADICIONAIS — UPLOAD INLINE POR TIPO =====
const DOC_KEYS = ['consultaSerasa','faturamento','balancoPatrimonial','endividamento','relatorioVisita','pocExpansao','comunicacaoDisponivel'];

// Armazena arquivos por tipo: { consultaSerasa: [{name,file,size,type,docType},...], ... }
let docFilesUploaded = {};
let docFilesPending  = {};

function handleInlineDocSelect(input, docType) {
  const files = Array.from(input.files);
  input.value = '';
  if (!files.length) return;
  if (!docFilesPending[docType]) docFilesPending[docType] = [];
  files.forEach(f => f.docType = docType);
  if (editId) {
    uploadInlineDocFiles(files, editId, docType);
  } else {
    docFilesPending[docType].push(...files);
    renderInlineDocFiles(docType);
  }
}

function handleInlineDocDrop(e, docType) {
  e.preventDefault();
  const zone = document.getElementById('zone-' + docType);
  if (zone) zone.classList.remove('drag-over');
  const files = Array.from(e.dataTransfer.files);
  if (!files.length) return;
  if (!docFilesPending[docType]) docFilesPending[docType] = [];
  files.forEach(f => f.docType = docType);
  if (editId) {
    uploadInlineDocFiles(files, editId, docType);
  } else {
    docFilesPending[docType].push(...files);
    renderInlineDocFiles(docType);
  }
}

function renderInlineDocFiles(docType) {
  const el = document.getElementById('files-' + docType);
  if (!el) return;
  const uploaded = (docFilesUploaded[docType] || []).map((f, i) => ({ ...f, pending: false, idx: i }));
  const pending  = (docFilesPending[docType]  || []).map((f, i) => ({ name: f.name, size: f.size, type: f.type, pending: true, idx: i }));
  const rows = [...uploaded, ...pending];
  if (!rows.length) { el.innerHTML = ''; return; }
  el.innerHTML = rows.map(f => `
    <div style="display:flex;align-items:center;gap:10px;padding:9px 12px;background:var(--card-bg);border:1px solid var(--border);border-radius:7px;margin-top:6px;">
      <span style="font-size:1.4rem;line-height:1;flex-shrink:0;">${fileTypeIcon(f.type)}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.83rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.name)}</div>
        <div style="font-size:0.7rem;color:var(--text-muted);">${fileSize(f.size)}${f.pending ? ' · aguardando envio' : ''}</div>
      </div>
      ${!f.pending && editId ? `<a href="/uploads/${editId}/${encodeURIComponent(f.file)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="flex-shrink:0;font-size:0.8rem;" title="Abrir">↗</a>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" style="flex-shrink:0;color:#e55;font-size:0.8rem;" title="Remover"
        onclick="${f.pending ? `removeInlinePending('${docType}',${f.idx})` : `removeInlineUploaded('${f.file}','${docType}')`}">✕</button>
    </div>`).join('');
}

async function uploadInlineDocFiles(files, clientId, docType) {
  for (const file of files) {
    try {
      const res = await fetch(`/api/upload/${clientId}`, {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + getAuthToken(),
          'Content-Type': file.type || 'application/octet-stream',
          'X-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || res.status); }
      const data = await res.json();
      if (data.file) {
        data.file.docType = docType;
        if (!docFilesUploaded[docType]) docFilesUploaded[docType] = [];
        docFilesUploaded[docType].push(data.file);
      }
    } catch (e) {
      toast('Erro ao enviar "' + file.name + '": ' + e.message, 'error');
    }
  }
  renderInlineDocFiles(docType);
}

async function removeInlineUploaded(storedName, docType) {
  if (!editId) return;
  try {
    await fetch(`/api/upload/${editId}/${encodeURIComponent(storedName)}`, {
      method: 'DELETE', headers: { 'Authorization': 'Basic ' + getAuthToken() },
    });
  } catch { /* ignore */ }
  if (docFilesUploaded[docType]) docFilesUploaded[docType] = docFilesUploaded[docType].filter(f => f.file !== storedName);
  renderInlineDocFiles(docType);
}

function removeInlinePending(docType, idx) {
  if (docFilesPending[docType]) docFilesPending[docType].splice(idx, 1);
  renderInlineDocFiles(docType);
}

// Funções de modal antigas (ainda usadas pelo modal de limites, não remover)
function openDocModal() {}
function closeDocUploadModal() {}
function handleDocFileSelect() {}
function handleDocFileDrop() {}

function openDocModal(docType, docTitle) {
  currentDocType = docType;
  document.getElementById('doc-upload-title').textContent = '📎 ' + docTitle;
  document.getElementById('doc-upload-modal-bg').classList.remove('hidden');
  renderDocFiles();
}

function closeDocUploadModal(e) {
  if (e && e.target !== document.getElementById('doc-upload-modal-bg')) return;
  document.getElementById('doc-upload-modal-bg').classList.add('hidden');
  currentDocType = '';
}

function handleDocFileSelect(input) {
  const files = Array.from(input.files);
  input.value = '';
  if (!files.length) return;
  if (!docFilesPending[currentDocType]) docFilesPending[currentDocType] = [];
  files.forEach(f => f.docType = currentDocType);
  if (editId) {
    uploadDocFilesToServer(files, editId, currentDocType);
  } else {
    docFilesPending[currentDocType].push(...files);
    renderDocFiles();
  }
  updateDocBtnStatus(currentDocType);
}

function handleDocFileDrop(e) {
  e.preventDefault();
  document.getElementById('doc-upload-zone').style.borderColor = '';
  const files = Array.from(e.dataTransfer.files);
  if (!files.length) return;
  if (!docFilesPending[currentDocType]) docFilesPending[currentDocType] = [];
  files.forEach(f => f.docType = currentDocType);
  if (editId) {
    uploadDocFilesToServer(files, editId, currentDocType);
  } else {
    docFilesPending[currentDocType].push(...files);
    renderDocFiles();
  }
  updateDocBtnStatus(currentDocType);
}

function renderDocFiles() {
  const el = document.getElementById('doc-files-list');
  if (!el) return;
  const uploaded = (docFilesUploaded[currentDocType] || []).map((f, i) => ({ ...f, pending: false, idx: i }));
  const pending  = (docFilesPending[currentDocType] || []).map((f, i) => ({ name: f.name, size: f.size, type: f.type, pending: true, idx: i }));
  const rows = [...uploaded, ...pending];
  if (!rows.length) { el.innerHTML = '<p style="font-size:0.82rem;color:var(--text-muted);text-align:center;margin-top:8px;">Nenhum arquivo anexado ainda.</p>'; return; }
  el.innerHTML = rows.map(f => `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">
      <span style="font-size:1.5rem;line-height:1;">${fileTypeIcon(f.type)}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.85rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.name)}</div>
        <div style="font-size:0.72rem;color:var(--text-muted);">${fileSize(f.size)}${f.pending ? ' · aguardando envio' : ''}</div>
      </div>
      ${!f.pending && editId ? `<a href="/uploads/${editId}/${encodeURIComponent(f.file)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="flex-shrink:0;" title="Abrir">↗</a>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" style="flex-shrink:0;color:#e55;" title="Remover"
        onclick="${f.pending ? `removeDocPendingFile('${currentDocType}',${f.idx})` : `removeDocUploadedFile('${f.file}','${currentDocType}')`}">✕</button>
    </div>`).join('');
}

function updateDocBtnStatus(docType) {
  const btn   = document.getElementById('docbtn-' + docType);
  const check = document.getElementById('doccheck-' + docType);
  const count = document.getElementById('doccount-' + docType);
  if (!btn) return;
  const n = ((docFilesUploaded[docType] || []).length) + ((docFilesPending[docType] || []).length);
  if (n > 0) {
    btn.classList.add('active');
    check.classList.add('active');
    if (count) count.textContent = n + ' arquivo' + (n > 1 ? 's' : '');
  } else {
    btn.classList.remove('active');
    check.classList.remove('active');
    if (count) count.textContent = '';
  }
}

async function uploadDocFilesToServer(files, clientId, docType) {
  const txtEl = document.getElementById('doc-upload-zone-text');
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (txtEl) txtEl.textContent = `Enviando ${i + 1} de ${files.length}…`;
    try {
      const res = await fetch(`/api/upload/${clientId}`, {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + getAuthToken(),
          'Content-Type': file.type || 'application/octet-stream',
          'X-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || res.status); }
      const data = await res.json();
      if (data.file) {
        data.file.docType = docType;
        if (!docFilesUploaded[docType]) docFilesUploaded[docType] = [];
        docFilesUploaded[docType].push(data.file);
      }
    } catch (e) {
      toast('Erro ao enviar "' + file.name + '": ' + e.message, 'error');
    }
  }
  if (txtEl) txtEl.textContent = 'Clique para selecionar ou arraste arquivos aqui';
  renderDocFiles();
  updateDocBtnStatus(docType);
}

async function removeDocUploadedFile(storedName, docType) {
  if (!editId) return;
  try {
    await fetch(`/api/upload/${editId}/${encodeURIComponent(storedName)}`, {
      method: 'DELETE', headers: { 'Authorization': 'Basic ' + getAuthToken() },
    });
  } catch { /* ignore */ }
  if (docFilesUploaded[docType]) {
    docFilesUploaded[docType] = docFilesUploaded[docType].filter(f => f.file !== storedName);
  }
  renderDocFiles();
  updateDocBtnStatus(docType);
}

function removeDocPendingFile(docType, idx) {
  if (docFilesPending[docType]) docFilesPending[docType].splice(idx, 1);
  renderDocFiles();
  updateDocBtnStatus(docType);
}

// ===== SÓCIOS =====
function addSocio(data = {}) {
  socioCount++;
  const n = socioCount;
  document.getElementById('socios-empty').style.display = 'none';

  const div = document.createElement('div');
  div.className = 'dyn-item';
  div.id = `socio-${n}`;
  div.innerHTML = `
    <div class="dyn-item-head">
      <span class="dyn-item-num">Sócio ${n}</span>
      <button type="button" class="btn btn-ghost btn-sm" onclick="removeDyn('socio-${n}','socios-list','socios-empty')">✕ Remover</button>
    </div>
    <div class="grid-2">
      <div class="form-group mb-0">
        <label class="form-label">Nome do Sócio *</label>
        <input class="form-control" type="text" data-field="socio-nome-${n}" placeholder="Nome completo" value="${(data.nome || '').replace(/"/g, '&quot;')}">
      </div>
      <div class="form-group mb-0">
        <label class="form-label">Sócio desde</label>
        <input class="form-control" type="text" data-field="socio-desde-${n}" placeholder="DD/MM/AAAA" maxlength="10" value="${data.desde || ''}">
      </div>
    </div>`;
  document.getElementById('socios-list').appendChild(div);
  maskDate(div.querySelector(`[data-field="socio-desde-${n}"]`));
}

// ===== ENDEREÇOS (com autocomplete Nominatim) =====
const acTimers = {};
const acResults = {};
const acUserQuery = {}; // armazena o texto exato que o usuário digitou (com número)

function addEndereco(data = {}) {
  enderecoCount++;
  const n = enderecoCount;
  document.getElementById('enderecos-empty').style.display = 'none';

  const div = document.createElement('div');
  div.className = 'dyn-item';
  div.id = `end-${n}`;

  const hasAddr = !!data.endereco;
  const mapHtml = hasAddr ? buildMapHtml(n, data.endereco) : '';

  div.innerHTML = `
    <div class="dyn-item-head">
      <span class="dyn-item-num">Endereço ${n}</span>
      <button type="button" class="btn btn-ghost btn-sm" onclick="removeDyn('end-${n}','enderecos-list','enderecos-empty')">✕ Remover</button>
    </div>
    <div class="grid-2">
      <div class="form-group mb-0">
        <label class="form-label">Rótulo / Descrição</label>
        <input class="form-control" type="text" data-field="end-desc-${n}"
          placeholder="Ex: Empresa, Sócio João..."
          value="${(data.descricao || '').replace(/"/g, '&quot;')}">
      </div>
      <div class="form-group mb-0 ac-wrap">
        <label class="form-label">Endereço (busca automática)</label>
        <input class="form-control" type="text" id="ac-input-${n}" data-field="end-addr-${n}" autocomplete="off"
          placeholder="Digite o endereço e selecione..."
          value="${(data.endereco || '').replace(/"/g, '&quot;')}">
        <ul class="ac-dropdown hidden" id="ac-drop-${n}"></ul>
      </div>
    </div>
    <input type="hidden" data-field="end-lat-${n}" value="${data.lat || ''}">
    <input type="hidden" data-field="end-lon-${n}" value="${data.lon || ''}">
    <div class="map-prev ${hasAddr ? '' : 'hidden'}" id="map-prev-${n}">
      ${mapHtml}
    </div>`;

  document.getElementById('enderecos-list').appendChild(div);
  setupAC(n);
}

function setupAC(n) {
  const input = document.getElementById(`ac-input-${n}`);
  const drop = document.getElementById(`ac-drop-${n}`);
  if (!input) return;

  let iframeTimer;
  input.addEventListener('input', () => {
    clearTimeout(acTimers[n]);
    clearTimeout(iframeTimer);
    const q = input.value.trim();

    // Salva SEMPRE o texto atual (com número) — é ele que vai pro Google Maps
    acUserQuery[n] = q;

    // Atualiza link do Google Maps com o texto atual
    const gmapsBtn = document.getElementById(`gmaps-btn-${n}`);
    if (gmapsBtn) {
      gmapsBtn.href = q ? `https://www.google.com/maps?q=${encodeURIComponent(q)}` : '#';
    }

    // Atualiza o mapa embutido com o texto atual (incluindo número)
    if (q.length >= 5) {
      iframeTimer = setTimeout(() => {
        const prev = document.getElementById(`map-prev-${n}`);
        if (prev) {
          prev.innerHTML = buildMapHtml(n, q);
          prev.classList.remove('hidden');
        }
      }, 1200);
    }

    if (q.length < 3) { hideDrop(n); return; }
    drop.innerHTML = '<li class="ac-item ac-loading">Buscando endereço...</li>';
    drop.classList.remove('hidden');
    acTimers[n] = setTimeout(() => fetchAddresses(n, q), 500);
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideDrop(n);
  });

  input.addEventListener('blur', () => {
    setTimeout(() => hideDrop(n), 220);
  });
}

async function fetchAddresses(n, query) {
  const drop = document.getElementById(`ac-drop-${n}`);
  if (!drop) return;
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=6&addressdetails=1&accept-language=pt`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'pt' } });
    const data = await res.json();
    acResults[n] = data;

    if (!data.length) {
      drop.innerHTML = '<li class="ac-item ac-empty">Nenhum endereço encontrado.</li>';
      return;
    }

    drop.innerHTML = data.map((item, i) => {
      const parts = item.display_name.split(', ');
      const main = parts.slice(0, 3).join(', ');
      const sub = parts.slice(3, 6).join(', ');
      return `<li class="ac-item" data-idx="${i}" data-n="${n}">
        <div class="ac-main">${main}</div>
        ${sub ? `<div class="ac-sub">${sub}</div>` : ''}
      </li>`;
    }).join('');

    drop.querySelectorAll('.ac-item[data-idx]').forEach(li => {
      li.addEventListener('click', () => {
        const item = acResults[n][li.dataset.idx];
        selectAddress(n, item.display_name, item.lat, item.lon);
      });
    });
  } catch {
    drop.innerHTML = '<li class="ac-item ac-empty">Erro ao buscar. Verifique a conexão.</li>';
  }
}

function selectAddress(n, displayName, lat, lon) {
  const input = document.getElementById(`ac-input-${n}`);

  // Mantém o texto que o usuário digitou (com número) se ele já tinha algo
  // O Nominatim não retorna número da casa — preservar o que foi digitado
  const userTyped = acUserQuery[n] || '';

  // Usa o texto do usuário se contiver número (dígito), senão usa o display_name
  const hasNumber = /\d/.test(userTyped);
  const addressForMaps = hasNumber ? userTyped : displayName;

  // Mantém o campo com o texto do usuário (para não perder o número)
  input.value = hasNumber ? userTyped : displayName;
  // Salva também o endereço resolvido para referência futura
  acUserQuery[n] = input.value;

  document.querySelector(`[data-field="end-lat-${n}"]`).value = lat;
  document.querySelector(`[data-field="end-lon-${n}"]`).value = lon;
  hideDrop(n);

  // Atualiza link e mapa com o endereço correto (com número)
  const gmapsBtn = document.getElementById(`gmaps-btn-${n}`);
  if (gmapsBtn) gmapsBtn.href = `https://www.google.com/maps?q=${encodeURIComponent(addressForMaps)}`;

  const prev = document.getElementById(`map-prev-${n}`);
  prev.innerHTML = buildMapHtml(n, addressForMaps);
  prev.classList.remove('hidden');
}

function buildMapHtml(n, address) {
  if (!address) return '';
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
  const mapsUrl  = `https://www.google.com/maps?q=${encodeURIComponent(address)}`;

  return `
    <iframe src="${embedUrl}" width="100%" height="180" frameborder="0" scrolling="no"
      style="border-radius:6px;border:1px solid var(--border);display:block;"></iframe>
    <div style="display:flex;gap:8px;margin-top:8px;">
      <a href="${mapsUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" id="gmaps-btn-${n}">🗺 Abrir no Google Maps</a>
    </div>`;
}

function hideDrop(n) {
  const drop = document.getElementById(`ac-drop-${n}`);
  if (drop) drop.classList.add('hidden');
}

// ===== DOCUMENTOS ADICIONAIS (UPLOAD) =====
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function setUploadZoneState(loading, msg, type = 'gerais') {
  const zoneId = type === 'gerais' ? 'upload-zone' : 'doc-upload-zone';
  const txtId  = type === 'gerais' ? 'upload-zone-text' : 'doc-upload-zone-text';
  const zone = document.getElementById(zoneId);
  const txt  = document.getElementById(txtId);
  if (!zone) return;
  zone.style.pointerEvents = loading ? 'none' : '';
  zone.style.opacity = loading ? '0.65' : '';
  if (txt) txt.textContent = loading ? (msg || 'Enviando…') : 'Clique para selecionar ou arraste arquivos aqui';
}

function renderFiles(docType = 'gerais') {
  const el = docType === 'gerais' ? document.getElementById('files-list') : document.getElementById('doc-files-list');
  if (!el) return;
  const filteredUploaded = uploadedFiles.map((f, i) => ({ ...f, pending: false, idx: i })).filter(f => (f.docType || 'gerais') === docType);
  const filteredPending = pendingFiles.map((f, i) => ({ ...f, pending: true, idx: i })).filter(f => (f.docType || 'gerais') === docType);
  
  const rows = [...filteredUploaded, ...filteredPending];
  
  if (!rows.length) { el.innerHTML = ''; return; }
  el.innerHTML = rows.map(f => `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">
      <span style="font-size:1.5rem;line-height:1;">${fileTypeIcon(f.type)}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.85rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.name)}</div>
        <div style="font-size:0.72rem;color:var(--text-muted);">${fileSize(f.size)}${f.pending ? ' · aguardando envio' : ''}</div>
      </div>
      ${!f.pending && editId ? `<a href="/uploads/${editId}/${encodeURIComponent(f.file)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="flex-shrink:0;" title="Abrir arquivo">↗</a>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" style="flex-shrink:0;color:#e55;" title="Remover"
        onclick="${f.pending ? `removePendingFile(${f.idx}, '${docType}')` : `removeUploadedFile('${f.file}', '${docType}')`}">✕</button>
    </div>`).join('');
    
  if (docType !== 'gerais') updateCheckStatus(docType);
}

function handleFileSelect(input, docType = 'gerais') {
  const files = Array.from(input.files);
  input.value = '';
  if (!files.length) return;
  files.forEach(f => f.docType = docType);
  if (editId) { uploadFilesToServer(files, editId, docType); }
  else { pendingFiles.push(...files); renderFiles(docType); }
}

function handleFileDrop(e, docType = 'gerais') {
  e.preventDefault();
  const zoneId = docType === 'gerais' ? 'upload-zone' : 'doc-upload-zone';
  document.getElementById(zoneId).style.borderColor = '';
  const files = Array.from(e.dataTransfer.files);
  if (!files.length) return;
  files.forEach(f => f.docType = docType);
  if (editId) { uploadFilesToServer(files, editId, docType); }
  else { pendingFiles.push(...files); renderFiles(docType); }
}

function handleDocFileSelect(input) { handleFileSelect(input, currentDocType); }
function handleDocFileDrop(e) { handleFileDrop(e, currentDocType); }

async function uploadFilesToServer(files, clientId, defaultDocType = 'gerais') {
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const docType = file.docType || defaultDocType;
    setUploadZoneState(true, `Enviando ${i + 1} de ${files.length}…`, docType);
    try {
      const res = await fetch(`/api/upload/${clientId}`, {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + getAuthToken(),
          'Content-Type': file.type || 'application/octet-stream',
          'X-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Falha no servidor (' + res.status + ')');
      }
      const data = await res.json();
      if (data.file) {
        data.file.docType = docType;
        uploadedFiles.push(data.file);
      }
      renderFiles(docType);
    } catch (e) {
      toast('Erro ao enviar "' + file.name + '": ' + e.message, 'error');
    }
    setUploadZoneState(false, null, docType);
  }
}

async function removeUploadedFile(storedName, docType = 'gerais') {
  if (!editId) return;
  try {
    await fetch(`/api/upload/${editId}/${encodeURIComponent(storedName)}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Basic ' + getAuthToken() },
    });
  } catch { /* ignore */ }
  uploadedFiles = uploadedFiles.filter(f => f.file !== storedName);
  renderFiles(docType);
}

function removePendingFile(idx, docType = 'gerais') {
  pendingFiles.splice(idx, 1);
  renderFiles(docType);
}

// ===== REMOVE =====
function removeDyn(id, listId, emptyId) {
  document.getElementById(id)?.remove();
  const list = document.getElementById(listId);
  if (!list.children.length) document.getElementById(emptyId).style.display = '';
}

// ===== COLLECT =====
function collectSocios() {
  return [...document.querySelectorAll('[id^="socio-"]')].reduce((acc, el, i) => {
    const n = el.id.replace('socio-', '');
    const nome = el.querySelector(`[data-field="socio-nome-${n}"]`)?.value?.trim() || '';
    const desde = el.querySelector(`[data-field="socio-desde-${n}"]`)?.value?.trim() || '';
    if (nome) acc.push({ numero: i + 1, nome, desde });
    return acc;
  }, []);
}

function collectEnderecos() {
  return [...document.querySelectorAll('[id^="end-"]')].reduce((acc, el) => {
    const n = el.id.replace('end-', '');
    const desc = el.querySelector(`[data-field="end-desc-${n}"]`)?.value?.trim() || '';
    const addr = el.querySelector(`[data-field="end-addr-${n}"]`)?.value?.trim() || '';
    const lat  = el.querySelector(`[data-field="end-lat-${n}"]`)?.value || '';
    const lon  = el.querySelector(`[data-field="end-lon-${n}"]`)?.value || '';
    if (desc || addr) acc.push({ descricao: desc, endereco: addr, lat, lon });
    return acc;
  }, []);
}

function collectDocs() {
  // Coleta todos os arquivos por tipo (uploaded + pending marcados como true se tem arquivo)
  const DOC_KEYS = ['consultaSerasa','faturamento','balancoPatrimonial','endividamento','relatorioVisita','pocExpansao','comunicacaoDisponivel'];
  const docs = { gerais: uploadedFiles };
  DOC_KEYS.forEach(key => {
    const files = docFilesUploaded[key] || [];
    docs[key] = files.length > 0 ? true : false;
    docs[key + '_files'] = files;
  });
  return docs;
}

// ===== SAVE (async) =====
async function saveForm() {
  const nome = document.getElementById('nome').value.trim();
  if (!nome) { toast('Informe o nome do cliente.', 'error'); document.getElementById('nome').focus(); return; }
  const cnpj = document.getElementById('cnpj').value.trim();
  if (!cnpj) { toast('Informe o CNPJ.', 'error'); document.getElementById('cnpj').focus(); return; }

  const btn = document.getElementById('btn-save');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  const client = {
    id: editId || null,
    nome: nome.toUpperCase(),
    cnpj,
    site: document.getElementById('site').value.trim(),
    segmento: (document.getElementById('segmento').value || '').toUpperCase(),
    fundacao: document.getElementById('fundacao').value,
    estado: document.getElementById('estado').value,
    cidade: (document.getElementById('cidade').value || '').toUpperCase(),
    gerente: (document.getElementById('gerente').value || '').toUpperCase(),
    status: document.getElementById('status').value || '',
    data: document.getElementById('data-relatorio').value || today(),
    faturamento: document.getElementById('faturamento').value,
    socios: collectSocios(),
    enderecos: collectEnderecos(),
    documentos: collectDocs(),
    limites: limitesData,
  };

  try {
    const saved = await saveClient(client);
    // Upload pending geral
    if (pendingFiles.length) {
      btn.textContent = 'Enviando arquivos...';
      await uploadFilesToServer(pendingFiles, saved.id);
      pendingFiles = [];
    }
    // Upload pending por tipo de documento
    const docKeys = Object.keys(docFilesPending);
    for (const key of docKeys) {
      const files = docFilesPending[key] || [];
      if (files.length) {
        btn.textContent = 'Enviando documentos...';
        await uploadDocFilesToServer(files, saved.id, key);
        docFilesPending[key] = [];
      }
    }
    // Re-salva com todos os arquivos
    saved.documentos = collectDocs();
    saved.documentos.gerais = [...uploadedFiles];
    await saveClient(saved);
    toast('Cliente salvo com sucesso!', 'success');
    setTimeout(() => { window.location.href = 'cliente.html#' + saved.id; }, 900);
  } catch (err) {
    console.error(err);
    toast('Erro ao salvar. Tente novamente.', 'error');
    btn.disabled = false;
    btn.textContent = 'Salvar Cliente';
  }
}

// ===== POPULATE (editing) =====
function populateForm(c) {
  document.getElementById('nome').value = c.nome || '';
  document.getElementById('cnpj').value = c.cnpj || '';
  document.getElementById('segmento').value = c.segmento || '';
  document.getElementById('fundacao').value = c.fundacao || '';
  document.getElementById('estado').value = c.estado || '';
  document.getElementById('cidade').value = c.cidade || '';
  document.getElementById('gerente').value = c.gerente || '';
  document.getElementById('site').value = c.site || '';
  document.getElementById('status').value = c.status || '';
  document.getElementById('data-relatorio').value = c.data || '';
  document.getElementById('faturamento').value = c.faturamento || '';

  (c.socios || []).forEach(s => addSocio(s));
  (c.enderecos || []).forEach(e => addEndereco(e));

  const docs = c.documentos || {};
  // Carrega arquivos por tipo de documento e renderiza inline
  const DOC_KEYS = ['consultaSerasa','faturamento','balancoPatrimonial','endividamento','relatorioVisita','pocExpansao','comunicacaoDisponivel'];
  DOC_KEYS.forEach(key => {
    const files = (docs[key + '_files'] || []).filter(f => f && f.file);
    if (files.length) {
      docFilesUploaded[key] = files;
    }
    renderInlineDocFiles(key);
  });
  uploadedFiles = (docs.gerais || []).filter(g => g && g.file);
  renderFiles();
  
  // Carrega dados de limites
  limitesData = c.limites || {};
  updateLimitesSummary();
}

// ===== LIMITES FINANCEIROS =====
let limitesData = {};

function openLimitesModal() {
  // Carrega dados existentes no modal
  document.querySelectorAll('[data-limite]').forEach(input => {
    const key = input.dataset.limite;
    input.value = limitesData[key] || '';
  });
  document.getElementById('limites-modal-bg').classList.remove('hidden');
}

function closeLimitesModal(e) {
  if (e && e.target !== document.getElementById('limites-modal-bg')) return;
  document.getElementById('limites-modal-bg').classList.add('hidden');
}

function saveLimites() {
  // Coleta dados do modal
  document.querySelectorAll('[data-limite]').forEach(input => {
    const key = input.dataset.limite;
    limitesData[key] = input.value.trim();
  });
  
  // Atualiza o resumo na tela principal
  updateLimitesSummary();
  
  // Fecha o modal
  closeLimitesModal();
  
  // Toast de confirmação
  toast('Limites salvos com sucesso!', 'success');
}

function updateLimitesSummary() {
  const summary = document.getElementById('limites-summary');
  const items = [];
  
  if (limitesData.limite) items.push(`Limite: R$ ${limitesData.limite}`);
  if (limitesData.duplicata) items.push(`Duplicata: R$ ${limitesData.duplicata}`);
  if (limitesData.intragrupo) items.push(`Intragrupo: R$ ${limitesData.intragrupo}`);
  if (limitesData.ccb) items.push(`CCB: R$ ${limitesData.ccb}`);
  if (limitesData.comissaria) items.push(`Comissária: R$ ${limitesData.comissaria}`);
  if (limitesData.tranche) items.push(`Tranche: R$ ${limitesData.tranche}`);
  
  if (items.length === 0) {
    summary.innerHTML = '<span style="color:var(--text-muted);font-size:0.85rem;">Nenhum limite configurado. Clique no botão acima para adicionar.</span>';
  } else {
    summary.innerHTML = `
      <div style="text-align:left;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;padding:12px 0;">
        ${items.map(item => `<div style="font-size:0.85rem;padding:8px;background:var(--bg-light);border-radius:6px;border-left:3px solid var(--gold);">${item}</div>`).join('')}
      </div>
    `;
  }
}

// ===== INIT (async) =====
async function initForm() {
  if (editId) {
    editClientData = await getClient(editId);
    if (!editClientData) {
      toast('Cliente não encontrado.', 'error');
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 1500);
    } else {
      document.getElementById('form-title').textContent = 'Editar Cliente';
      document.getElementById('form-subtitle').textContent = editClientData.nome || 'Editando...';
      populateForm(editClientData);
    }
  }
}

initForm();
