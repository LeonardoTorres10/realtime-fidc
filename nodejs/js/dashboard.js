/* ===== DASHBOARD PAGE ===== */
requireAuth();

document.getElementById('header-logo').innerHTML = `
  <a href="dashboard.html" style="display:flex;align-items:center;gap:10px;text-decoration:none;">
    ${logoSVG(36)}
    <div>
      <div style="font-size:0.85rem;font-weight:700;letter-spacing:0.1em;color:#C4952A;">REAL TIME</div>
      <div style="font-size:0.6rem;letter-spacing:0.2em;color:rgba(196,149,42,0.55);">FIDC</div>
    </div>
  </a>`;

const creds = getCredentials();
document.getElementById('header-user').textContent = creds.user;

let allClients = [];
let filtered   = [];
let activeStatus = 'todos';

// Single delegated listener on the grid — set up once
const grid = document.getElementById('clients-grid');
grid.addEventListener('click', function(e) {
  if (e.target.closest('a.cc-action')) return;

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    e.stopPropagation();
    copyText(getClientUrl(copyBtn.dataset.copy));
    return;
  }

  const delBtn = e.target.closest('[data-delid]');
  if (delBtn) {
    e.stopPropagation();
    const id   = delBtn.dataset.delid;
    const name = delBtn.dataset.name;
    showConfirm(
      'Excluir cliente?',
      `Deseja excluir permanentemente <strong>${name}</strong>? Essa ação não pode ser desfeita.`,
      () => {
        deleteClient(id)
          .then(() => { toast('Cliente excluído.', 'success'); load(); })
          .catch(() => toast('Erro ao excluir.', 'error'));
      }
    );
    return;
  }

  const card = e.target.closest('.client-card');
  if (card && card.dataset.id && !e.target.closest('.cc-footer')) {
    window.location.href = 'cliente.html#' + card.dataset.id;
  }
});

function renderStats(list) {
  document.getElementById('stats').innerHTML = `
    <div class="stat-card">
      <div class="stat-val">${list.length}</div>
      <div class="stat-lbl">Clientes cadastrados</div>
    </div>`;
}

function renderStatusFilter() {
  const container = document.getElementById('status-filter');
  if (!container) return;

  const counts = {};
  STATUSES.forEach(s => { counts[s.value] = 0; });
  allClients.forEach(c => {
    if (c.status && counts[c.status] !== undefined) counts[c.status]++;
  });

  const tabs = [
    { value: 'todos', label: 'Todos', color: null, count: allClients.length },
    ...STATUSES.map(s => ({ ...s, count: counts[s.value] || 0 }))
  ];

  container.innerHTML = tabs.map(t => {
    const isActive = activeStatus === t.value;
    const dot = t.color
      ? `<span class="sf-dot" style="background:${t.color};"></span>`
      : '';
    const activeStyle = isActive && t.color
      ? `style="border-color:${t.color};color:${t.color};background:${t.color}11;"`
      : '';
    return `<button class="sf-tab${isActive ? ' active' : ''}" data-status="${t.value}" ${activeStyle}>
      ${dot}${t.label}<span class="sf-count">${t.count}</span>
    </button>`;
  }).join('');

  container.querySelectorAll('.sf-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activeStatus = btn.dataset.status;
      renderStatusFilter();
      applyFilters();
    });
  });
}

function renderGrid(list) {
  if (!list.length) {
    grid.innerHTML = `
      <div class="empty" style="grid-column:1/-1">
        <div class="empty-icon">🗂</div>
        <p>Nenhum cliente encontrado.</p>
        <a href="adicionar.html" class="btn btn-primary">Adicionar primeiro cliente</a>
      </div>`;
    return;
  }

  grid.innerHTML = list.map(c => {
    const initial  = (c.nome || '?')[0].toUpperCase();
    const cidade   = [c.cidade, c.estado].filter(Boolean).join(' - ');
    const safeName = (c.nome || '').replace(/"/g, '&quot;');
    const badge    = statusBadgeHtml(c.status);
    return `
      <div class="client-card" data-id="${c.id}">
        <div class="cc-header">
          <div class="cc-initial">${initial}</div>
          <div style="flex:1;min-width:0;">
            <div class="cc-name">${c.nome || '—'}</div>
            <div class="cc-cnpj">${c.cnpj || ''}</div>
          </div>
          ${badge ? `<div style="flex-shrink:0;padding-left:6px;">${badge}</div>` : ''}
        </div>
        <div class="cc-body">
          <div class="cc-row">
            <span class="cc-row-lbl">Segmento</span>
            <span class="cc-row-val">${c.segmento || '—'}</span>
          </div>
          <div class="cc-row">
            <span class="cc-row-lbl">Localização</span>
            <span class="cc-row-val">${cidade || '—'}</span>
          </div>
          <div class="cc-row">
            <span class="cc-row-lbl">Gerente</span>
            <span class="cc-row-val">${c.gerente || '—'}</span>
          </div>
          <div class="cc-row">
            <span class="cc-row-lbl">Faturamento</span>
            <span class="cc-row-val" style="color:var(--gold);">${c.faturamento ? 'R$ ' + c.faturamento : '—'}</span>
          </div>
        </div>
        <div class="cc-footer">
          <a href="cliente.html#${c.id}" class="btn btn-outline btn-sm cc-action">
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Ver
          </a>
          <a href="adicionar.html#${c.id}" class="btn btn-outline btn-sm cc-action">
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path stroke-linecap="round" d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Editar
          </a>
          <button class="btn btn-ghost btn-sm" data-copy="${c.id}" title="Copiar link público">
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path stroke-linecap="round" d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Link
          </button>
          <button class="btn btn-danger btn-sm" data-delid="${c.id}" data-name="${safeName}" style="margin-left:auto;" title="Excluir">
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path stroke-linecap="round" d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path stroke-linecap="round" d="M10 11v6m4-6v6"/><path stroke-linecap="round" d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      </div>`;
  }).join('');
}

function applyFilters() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  filtered = allClients.filter(c => {
    if (activeStatus !== 'todos' && c.status !== activeStatus) return false;
    if (!q) return true;
    return (c.nome     || '').toLowerCase().includes(q) ||
           (c.cnpj     || '').includes(q) ||
           (c.cidade   || '').toLowerCase().includes(q) ||
           (c.estado   || '').toLowerCase().includes(q) ||
           (c.gerente  || '').toLowerCase().includes(q) ||
           (c.segmento || '').toLowerCase().includes(q);
  });
  renderGrid(filtered);
}

async function load() {
  allClients = await getClients();
  filtered = [...allClients];
  const total = allClients.length;
  document.getElementById('subtitle').textContent =
    total === 0 ? 'Nenhum cliente cadastrado'
    : total === 1 ? '1 cliente cadastrado'
    : `${total} clientes cadastrados`;
  renderStats(allClients);
  renderStatusFilter();
  renderGrid(filtered);
}

// Search
let searchTimer;
document.getElementById('search').addEventListener('input', function() {
  clearTimeout(searchTimer);
  const q = this.value.trim();
  document.getElementById('btn-clear-search').style.display = q ? 'inline-flex' : 'none';
  searchTimer = setTimeout(() => applyFilters(), 250);
});

function clearSearch() {
  document.getElementById('search').value = '';
  document.getElementById('btn-clear-search').style.display = 'none';
  applyFilters();
}

/* ===== ADMIN MANAGEMENT ===== */
async function openAdminsModal() {
  const modal = document.getElementById('admins-modal-bg');
  modal.classList.remove('hidden');
  await loadAdmins();
}

function closeAdminsModal() {
  const modal = document.getElementById('admins-modal-bg');
  modal.classList.add('hidden');
  clearNewAdminForm();
}

async function loadAdmins() {
  try {
    const token = getToken();
    const res = await fetch('/api/auth/admins', {
      headers: { 'Authorization': 'Basic ' + token }
    });
    if (!res.ok) {
      toast('Erro ao carregar admins', 'error');
      return;
    }
    const admins = await res.json();
    renderAdminsList(admins);
  } catch (err) {
    console.error('Erro ao carregar admins:', err);
    toast('Erro ao carregar admins', 'error');
  }
}

function renderAdminsList(admins) {
  const container = document.getElementById('admins-list');
  if (!admins || admins.length === 0) {
    container.innerHTML = '<div style="text-align:center;color:#999;">Nenhum admin encontrado</div>';
    return;
  }

  container.innerHTML = admins.map(admin => `
    <div class="admin-item">
      <div class="admin-item-info">
        <div class="admin-item-user">👤 ${escapeHtml(admin.user)}</div>
        <div class="admin-item-nome">${escapeHtml(admin.nome)} • ${admin.criado ? new Date(admin.criado).toLocaleDateString('pt-BR') : ''}</div>
      </div>
      <div class="admin-item-actions">
        <button onclick="editAdminModal('${admin.id}', '${escapeHtml(admin.user)}', '${escapeHtml(admin.nome)}')">Editar</button>
        ${admins.length > 1 ? `<button class="btn-danger" onclick="deleteAdminConfirm('${admin.id}', '${escapeHtml(admin.user)}')">Deletar</button>` : ''}
      </div>
    </div>
  `).join('');
}

function editAdminModal(id, user, nome) {
  const newPass = prompt('Digite a nova senha para ' + user + ':\n(deixe em branco para manter a atual)', '');
  if (newPass === null) return;
  
  editAdmin(id, user, newPass, nome);
}

async function editAdmin(id, user, newPass, nome) {
  try {
    const token = getToken();
    const body = {};
    if (newPass) body.pass = newPass;
    
    const res = await fetch('/api/auth/admins/' + id, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + token
      },
      body: JSON.stringify(body)
    });
    
    if (!res.ok) {
      const data = await res.json();
      toast(data.error || 'Erro ao editar admin', 'error');
      return;
    }
    
    toast('Admin atualizado com sucesso', 'success');
    await loadAdmins();
  } catch (err) {
    console.error('Erro ao editar admin:', err);
    toast('Erro ao editar admin', 'error');
  }
}

async function deleteAdminConfirm(id, user) {
  const confirmed = confirm('Deseja deletar o admin "' + user + '"?\nEssa ação não pode ser desfeita.');
  if (!confirmed) return;
  
  await deleteAdmin(id);
}

async function deleteAdmin(id) {
  try {
    const token = getToken();
    const res = await fetch('/api/auth/admins/' + id, {
      method: 'DELETE',
      headers: { 'Authorization': 'Basic ' + token }
    });
    
    if (!res.ok) {
      const data = await res.json();
      toast(data.error || 'Erro ao deletar admin', 'error');
      return;
    }
    
    toast('Admin deletado com sucesso', 'success');
    await loadAdmins();
  } catch (err) {
    console.error('Erro ao deletar admin:', err);
    toast('Erro ao deletar admin', 'error');
  }
}

async function addAdmin() {
  const user = document.getElementById('new-admin-user').value.trim();
  const pass = document.getElementById('new-admin-pass').value.trim();
  const nome = document.getElementById('new-admin-nome').value.trim();
  
  if (!user || !pass || !nome) {
    toast('Preencha todos os campos', 'warning');
    return;
  }
  
  try {
    const token = getToken();
    const res = await fetch('/api/auth/admins', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + token
      },
      body: JSON.stringify({ user, pass, nome })
    });
    
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || 'Erro ao adicionar admin', 'error');
      return;
    }
    
    toast('Admin adicionado com sucesso', 'success');
    clearNewAdminForm();
    await loadAdmins();
  } catch (err) {
    console.error('Erro ao adicionar admin:', err);
    toast('Erro ao adicionar admin', 'error');
  }
}

function clearNewAdminForm() {
  document.getElementById('new-admin-user').value = '';
  document.getElementById('new-admin-pass').value = '';
  document.getElementById('new-admin-nome').value = '';
}

function getToken() {
  return sessionStorage.getItem('rtfidc_token') || '';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

load();
