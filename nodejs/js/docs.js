/* ===== PÁGINA DE DOCUMENTOS (DRIVE) ===== */
const clientId = window.location.hash.slice(1);

function renderDrive(client) {
  const files = ((client.documentos || {}).gerais || []).filter(g => g && g.file);

  const header = `
    <div class="dv-header">
      <div class="dv-header-inner">
        ${logoImg(38)}
        <div class="dv-header-company">
          <div class="dv-header-name">${client.nome || 'Cliente'}</div>
          <div class="dv-header-sub">Documentos Gerais</div>
        </div>
        <a href="javascript:history.back()" class="dv-back">← Voltar</a>
      </div>
    </div>`;

  const body = files.length ? `
    <div class="dv-body">
      <div class="dv-title">Documentos Gerais</div>
      <div class="dv-count">${files.length} documento${files.length !== 1 ? 's' : ''} disponível${files.length !== 1 ? 'is' : ''}</div>
      <div class="dv-grid">
        ${files.map(f => {
          const url = `/uploads/${clientId}/${encodeURIComponent(f.file)}`;
          return `
            <a class="dv-card" href="${url}" target="_blank" rel="noopener">
              <div class="dv-card-icon">${fileTypeIcon(f.type)}</div>
              <div class="dv-card-name" title="${f.name}">${f.name}</div>
              <div class="dv-card-size">${fileSize(f.size)}</div>
              <div class="dv-card-btn">Abrir ↗</div>
            </a>`;
        }).join('')}
      </div>
    </div>` : `
    <div class="dv-body">
      <div class="dv-empty">
        <div class="dv-empty-icon">📁</div>
        <div class="dv-empty-title">Nenhum documento disponível</div>
        <div class="dv-empty-sub">Os documentos aparecerão aqui quando forem adicionados.</div>
      </div>
    </div>`;

  document.getElementById('docs-root').innerHTML = header + body;
  document.title = 'Documentos — ' + (client.nome || 'Real Time FIDC');
}

async function init() {
  const root = document.getElementById('docs-root');
  if (!clientId) {
    root.innerHTML = '<div class="dv-body"><div class="dv-empty"><div class="dv-empty-icon">⚠️</div><div class="dv-empty-title">Cliente não especificado</div></div></div>';
    return;
  }
  try {
    const res = await fetch('/api/clients/' + clientId);
    if (!res.ok) throw new Error('Não encontrado');
    renderDrive(await res.json());
  } catch {
    root.innerHTML = '<div class="dv-body"><div class="dv-empty"><div class="dv-empty-icon">⚠️</div><div class="dv-empty-title">Erro ao carregar documentos</div></div></div>';
  }
}

init();
