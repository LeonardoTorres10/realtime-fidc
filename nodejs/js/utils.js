/* ===== UTILITIES ===== */

function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

/* Create a slug from client name + 5 random digits to avoid conflicts */
function generateSlug(nome) {
  const slug = (nome || 'cliente')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9\s-]/g, '')   // remove especiais
    .trim()
    .replace(/\s+/g, '-')           // espaço → hífen
    .replace(/-+/g, '-')            // hifens duplicados
    .slice(0, 40);                  // limitar tamanho
  const rand = Math.floor(10000 + Math.random() * 90000); // 5 dígitos
  return `${slug}-${rand}`;
}

function today() {
  const d = new Date();
  return [
    String(d.getDate()).padStart(2, '0'),
    String(d.getMonth() + 1).padStart(2, '0'),
    d.getFullYear()
  ].join('/');
}

/* ===== LOGO (IMAGE) ===== */
function logoImg(height = 56) {
  return `<img src="img/logo.png" alt="Real Time FIDC" style="height:${height}px;width:auto;object-fit:contain;">`;
}

/* Keep legacy for backward compat but now returns image */
function logoSVG(size = 56) {
  return logoImg(size);
}

function logoBlock(variant = 'row', size = 48) {
  return `
    <div class="logo-wrap ${variant === 'row' ? 'row' : ''}">
      ${logoImg(size)}
    </div>`;
}

/* ===== TOAST ===== */
function ensureToastStack() {
  let el = document.getElementById('toast-stack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-stack';
    el.className = 'toast-stack';
    document.body.appendChild(el);
  }
  return el;
}

function toast(msg, type = 'info', duration = 3500) {
  const stack = ensureToastStack();
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${msg}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ===== MODAL ===== */
function showConfirm(title, text, onConfirm, danger = true) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `
    <div class="modal-box">
      <div class="modal-title">${title}</div>
      <div class="modal-text">${text}</div>
      <div class="modal-actions">
        <button class="btn btn-outline btn-sm" id="modal-cancel">Cancelar</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="modal-ok">Confirmar</button>
      </div>
    </div>`;
  document.body.appendChild(bg);
  document.getElementById('modal-cancel').onclick = () => bg.remove();
  document.getElementById('modal-ok').onclick = () => { bg.remove(); onConfirm(); };
  bg.addEventListener('click', e => { if (e.target === bg) bg.remove(); });
}

/* ===== CLIPBOARD ===== */
function copyText(text) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => toast('Link copiado!', 'success'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('Link copiado!', 'success');
  }
}

function getClientUrl(id) {
  const base = window.location.href.split('#')[0].replace(/[^/]*(\?.*)?$/, '');
  return `${base}cliente.html#${id}`;
}

/* ===== MONEY FORMAT ===== */
function formatMoney(v) {
  if (!v) return '';
  const num = parseFloat(String(v).replace(/[^\d,]/g, '').replace(',', '.'));
  if (isNaN(num)) return v;
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ===== STATUS ===== */
const STATUSES = [
  { value: 'aprovado',       label: 'Aprovado',             color: '#22C55E' },
  { value: 'buscando',       label: 'Buscando informações', color: '#3B82F6' },
  { value: 'em-analise',     label: 'Em análise',           color: '#F59E0B' },
  { value: 'quarentena',     label: 'Quarentena',           color: '#A855F7' },
  { value: 'reprovado',      label: 'Reprovado',            color: '#EF4444' },
  { value: 'saida-de-risco', label: 'Saída de risco',       color: '#14B8A6' },
];

function statusInfo(value) {
  return STATUSES.find(s => s.value === value) || null;
}

function statusBadgeHtml(value) {
  if (!value) return '';
  const s = statusInfo(value);
  if (!s) return '';
  return `<span class="status-badge" style="background:${s.color}22;color:${s.color};border:1px solid ${s.color}55;">${s.label}</span>`;
}

/* ===== FILE HELPERS ===== */
function fileTypeIcon(mimeType) {
  const t = (mimeType || '').toLowerCase();
  if (t.includes('pdf')) return '📄';
  if (t.includes('word') || t.includes('msword') || t.includes('officedocument.wordprocessing')) return '📝';
  if (t.includes('excel') || t.includes('spreadsheet') || t.includes('xls') || t.includes('csv')) return '📊';
  if (t.includes('powerpoint') || t.includes('presentation') || t.includes('ppt')) return '📑';
  if (t.includes('image')) return '🖼';
  if (t.includes('audio') || t.includes('mp3') || t.includes('wav') || t.includes('ogg') || t.includes('flac')) return '🎵';
  if (t.includes('video') || t.includes('mp4') || t.includes('avi') || t.includes('mov')) return '🎬';
  if (t.includes('zip') || t.includes('rar') || t.includes('7z') || t.includes('tar') || t.includes('compressed')) return '🗜';
  if (t.includes('text')) return '📋';
  return '📎';
}

function fileSize(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(1) + ' GB';
}

/* ===== MASK CNPJ ===== */
function maskCNPJ(v) {
  return v.replace(/\D/g, '')
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
    .slice(0, 18);
}
