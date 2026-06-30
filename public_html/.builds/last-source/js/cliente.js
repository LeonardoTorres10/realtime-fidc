/* ===== CLIENT VIEW PAGE (PUBLIC) ===== */
/* This page does NOT require auth — anyone with the link can view */

const clientId = window.location.hash.slice(1) || null;

if (!clientId) {
  renderError('Nenhum cliente especificado no link.');
} else {
  initClientPage();
}

async function initClientPage() {
  const c = await getClient(clientId);
  if (!c) {
    renderError('Cliente não encontrado. O link pode estar incorreto ou o cliente foi removido.');
  } else {
    renderClient(c);
    document.title = (c.nome || 'Cliente') + ' — Real Time FIDC';
  }
}

function renderError(msg) {
  document.getElementById('cv-page').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;color:#888;gap:16px;padding:24px;text-align:center;">
      <div style="font-size:3rem;opacity:0.2;">⚠️</div>
      <div style="font-size:1rem;max-width:360px;">${msg}</div>
    </div>`;
}

/* ===== ENDEREÇO — DESIGN LIMPO ===== */
function buildAddressCard(e) {
  const label = e.descricao || '';
  const addr  = e.endereco || label;

  if (e.lat && e.lon) {
    const lat = parseFloat(e.lat), lon = parseFloat(e.lon);
    const gMapsUrl = `https://www.google.com/maps?q=${e.lat},${e.lon}`;
    // Use OpenStreetMap static tile as clean map preview
    const staticMap = `https://www.openstreetmap.org/export/embed.html?bbox=${lon-0.003},${lat-0.003},${lon+0.003},${lat+0.003}&layer=mapnik&marker=${e.lat},${e.lon}`;

    return `
      <div class="cv-endereco-card">
        <a href="${gMapsUrl}" target="_blank" rel="noopener" class="cv-map-link">
          <div class="cv-map-frame">
            <iframe src="${staticMap}" width="100%" height="140" frameborder="0" scrolling="no"></iframe>
          </div>
          <div class="cv-map-overlay">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
            Abrir no Google Maps
          </div>
        </a>
        ${label ? `<div class="cv-endereco-label">${label}</div>` : ''}
        ${addr && addr !== label ? `<div class="cv-endereco-addr">${addr}</div>` : ''}
      </div>`;
  }

  /* fallback sem coordenadas */
  const query = addr;
  const gUrl  = query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '#';
  return `
    <div class="cv-endereco-card">
      <a href="${gUrl}" target="_blank" rel="noopener" class="cv-map-link cv-map-placeholder">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="#C4952A" opacity="0.6"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
        <span>Ver no Google Maps</span>
      </a>
      ${label ? `<div class="cv-endereco-label">${label}</div>` : ''}
    </div>`;
}

/* ===== RENDERIZA PÁGINA DO CLIENTE ===== */
function renderClient(c) {
  const loggedIn = isLoggedIn();
  const docs      = c.documentos || {};
  const socios    = c.socios     || [];
  const enderecos = c.enderecos  || [];
  const gerais    = docs.gerais  || [];

  /* Colunas de docs — layout fixo igual ao design */
  const leftDocMap = [
    { key: 'consultaSerasa',     label: 'Consulta Serasa atualizada'  },
    { key: 'balancoPatrimonial', label: 'Balanço patrimonial'         },
    { key: 'relatorioVisita',    label: 'Relatório de visita completo'},
    { key: 'pocExpansao',        label: 'POC de expansão anexado'     },
  ];
  const rightDocMap = [
    { key: 'faturamento',          label: 'Faturamento'          },
    { key: 'endividamento',        label: 'Endividamento'        },
    { key: 'comunicacaoDisponivel', label: 'Comunicação disponível' },
  ];

  const leftDocs  = leftDocMap.filter(d => docs[d.key]);
  const rightDocs = rightDocMap.filter(d => docs[d.key]);
  const hasDocs   = leftDocs.length || rightDocs.length || gerais.length;

  const chevrons = Array(10).fill('<div class="cv-chevron"></div>').join('');

  /* Status badge */
  const statusHtml = c.status ? statusBadgeHtml(c.status) : '';

  /* Sócios */
  const sociosHtml = socios.length
    ? socios.map((s, i) => `
        <div class="cv-socio">
          <span class="cv-socio-num">${i + 1} -</span>
          <span style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-right:4px;">NOME | DESDE:</span>
          <span class="cv-socio-name">${s.nome}</span>
          ${s.desde ? `<span class="cv-socio-since"> - ${s.desde}</span>` : ''}
        </div>`).join('')
    : '<span style="color:#bbb;font-size:0.85rem;">—</span>';

  /* Endereços */
  const enderecosHtml = enderecos.length
    ? `<div class="cv-enderecos-grid">${enderecos.map(buildAddressCard).join('')}</div>`
    : '<span style="color:#bbb;font-size:0.85rem;">—</span>';

  /* Helper: render a doc indicator with optional file links */
  function docIndicatorHtml(doc) {
    const esc = s => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const specificFiles = docs[doc.key + '_files'] || [];
    const legacyFiles = gerais.filter(g => g && g.file && (g.docType === doc.key));
    
    // Combine and remove duplicates
    const seen = new Set();
    const files = [];
    [...specificFiles, ...legacyFiles].forEach(f => {
      if (f && f.file && !seen.has(f.file)) {
        seen.add(f.file);
        files.push(f);
      }
    });

    if (files.length) {
      const filesHtml = files.map(f => `
        <a href="/uploads/${c.id}/${encodeURIComponent(f.file)}" target="_blank" rel="noopener" class="cv-file-row-compact" title="${esc(f.name)}">
          <span style="font-size: 1.1rem; line-height: 1; flex-shrink: 0;">${fileTypeIcon(f.type)}</span>
          <span style="flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(f.name)}</span>
          <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal; flex-shrink: 0; margin-left: auto;">${fileSize(f.size)} ↗</span>
        </a>
      `).join('');
      
      return `
        <div class="cv-doc-item" style="margin-bottom: 14px;">
          <div class="cv-doc-label" style="font-size: 0.84rem; font-weight: 600; color: var(--text); display: flex; align-items: center; gap: 6px;">
            <span style="color: var(--gold);">•</span> ${doc.label}
          </div>
          <div class="cv-doc-files" style="padding-left: 12px; display: flex; flex-direction: column; gap: 4px;">
            ${filesHtml}
          </div>
        </div>
      `;
    }

    return `
      <div class="cv-doc-item" style="margin-bottom: 14px;">
        <div class="cv-doc-label" style="font-size: 0.84rem; color: var(--text-muted); display: flex; align-items: center; gap: 6px;">
          <span style="opacity: 0.5;">•</span> ${doc.label} <span style="font-size: 0.72rem; color: #ccc; font-weight: normal; margin-left: 6px;">(Não enviado)</span>
        </div>
      </div>
    `;
  }

  const geraisFiles = gerais.filter(g => g && g.file && (!g.docType || g.docType === 'gerais'));

  /* Limites */
  const limites = c.limites || {};
  const hasLimites = Object.values(limites).some(v => v);
  
  function buildLimitesTable() {
    const items = [
      { label: 'Limite', value: limites.limite, taxa: limites.taxaLimite },
      { label: 'Tranche', value: limites.tranche },
      { label: 'Duplicata', value: limites.duplicata, taxa: limites.taxaDuplicata },
      { label: 'Intragrupo', value: limites.intragrupo, taxa: limites.taxaIntragrupo },
      { label: 'CCB', value: limites.ccb, taxa: limites.taxaCcb },
      { label: 'Comissária', value: limites.comissaria, taxa: limites.taxaComissaria },
    ].filter(item => item.value);

    if (!items.length) return '';
    
    return `
      <table class="cv-limites-table" style="width:100%;border-collapse:collapse;font-size:0.85rem;margin-bottom:12px;">
        <tbody>
          ${items.map(item => `
            <tr>
              <td style="padding:6px 8px;border-bottom:1px solid var(--border);font-weight:600;color:#333;width:120px;">${item.label}</td>
              <td style="padding:6px 8px;border-bottom:1px solid var(--border);text-align:right;">R$ ${item.value}</td>
              ${item.taxa ? `<td style="padding:6px 8px;border-bottom:1px solid var(--border);text-align:right;color:#888;">${item.taxa}%</td>` : '<td style="padding:6px 8px;border-bottom:1px solid var(--border);"></td>'}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }
  
  const limitesObservacoes = limites.observacoes ? `<div style="font-size:0.8rem;color:#666;margin-top:8px;padding:8px;background:var(--bg-light);border-radius:4px;border-left:3px solid var(--gold);">${limites.observacoes}</div>` : '';

  /* Admin bar (only shows when logged in) */
  const adminBar = loggedIn ? `
    <div class="cv-admin-bar">
      <span class="cv-admin-bar-left">Logado como admin</span>
      <div class="cv-admin-bar-right">
        <button class="btn btn-outline btn-sm" style="color:rgba(255,255,255,.7);border-color:rgba(255,255,255,.2);"
          onclick="copyText(getClientUrl('${c.id}'))">📋 Copiar link</button>
        <a href="adicionar.html#${c.id}" class="btn btn-primary btn-sm">✏ Editar cliente</a>
        <a href="dashboard.html" class="btn btn-ghost btn-sm" style="color:rgba(255,255,255,.6);">← Painel</a>
      </div>
    </div>` : '';

  document.getElementById('cv-page').innerHTML = `
    ${adminBar}

    <!-- CABEÇALHO -->
    <div class="cv-header">
      <div style="display:flex;align-items:center;gap:12px;">
        ${logoSVG(52)}
        <div>
          <div style="font-size:0.82rem;font-weight:700;letter-spacing:0.12em;color:#C4952A;">REAL TIME</div>
          <div style="font-size:0.6rem;letter-spacing:0.25em;color:rgba(196,149,42,0.5);">FIDC</div>
        </div>
      </div>
      <div class="cv-header-date">DATA: ${c.data || today()}</div>
    </div>

    <!-- NOME -->
    <div class="cv-name-row">
      <div>
        <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.07em;color:#888;margin-bottom:4px;">NOME:</div>
        <div class="cv-company-name">${c.nome || '—'}</div>
      </div>
      ${statusHtml ? `<div style="flex-shrink:0;">${statusHtml}</div>` : ''}
    </div>

    <!-- META -->
    <div class="cv-meta">
      ${c.segmento ? `<div class="cv-meta-item"><span>Segmento</span><strong>${c.segmento}</strong></div>` : ''}
      ${c.cnpj     ? `<div class="cv-meta-item"><span>CNPJ:</span><strong>${c.cnpj}</strong></div>` : ''}
      ${c.fundacao ? `<div class="cv-meta-item"><span>Fundação em:</span><strong>${c.fundacao}</strong></div>` : ''}
      ${(c.estado||c.cidade) ? `<div class="cv-meta-item"><span>Estado/Cidade:</span><strong>${[c.cidade,c.estado].filter(Boolean).join(' - ')}</strong></div>` : ''}
      ${c.gerente  ? `<div class="cv-meta-item"><span>Gerente:</span><strong>${c.gerente}</strong></div>` : ''}
    </div>

    <!-- BARRA DOURADA -->
    <div class="cv-timeline">${chevrons}</div>

    <!-- CONTEÚDO PRINCIPAL -->
    <div class="cv-main">

      <!-- ESQUERDA: Faturamento + Sócios + Limites -->
      <div class="cv-col-left">
        <div class="cv-section-title">Faturamento</div>
        <div class="cv-faturamento-val">${c.faturamento ? 'R$ ' + c.faturamento : '—'}</div>

        ${hasLimites ? `
        <div class="cv-section-title" style="margin-top:20px;">Limites Financeiros</div>
        ${buildLimitesTable()}
        ${limitesObservacoes}
        ` : ''}

        <div class="cv-section-title" style="margin-top:${hasLimites ? 20 : 8}px;">Sócios:</div>
        ${sociosHtml}
      </div>

      <!-- DIREITA: Documentação + Endereços -->
      <div class="cv-col-right">

        <div class="cv-section-title">🗂 Documentos Adicionais</div>

        ${hasDocs ? `
        <div class="cv-docs-cols" style="margin-bottom:22px;">
          <div>
            ${leftDocs.map(d => docIndicatorHtml(d)).join('')}
          </div>
          <div>
            ${rightDocs.map(d => docIndicatorHtml(d)).join('')}
            ${geraisFiles.length ? `<a class="cv-doc-link" href="docs.html#${c.id}" target="_blank" rel="noopener">• Arquivos enviados ↗</a>` : ''}
          </div>
        </div>` : `
        <p style="font-size:0.84rem;color:#bbb;margin-bottom:20px;">Nenhum documento adicional disponível.</p>`}


        <div class="cv-section-title">Endereços:</div>
        ${enderecosHtml}
      </div>

    </div>`;
}
