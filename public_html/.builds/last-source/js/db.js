/* ===== SERVER DATABASE (fetch API) ===== */

// Auth token is stored in sessionStorage after login
function getAuthToken() {
  return sessionStorage.getItem('rtfidc_token') || '';
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': 'Basic ' + getAuthToken(),
  };
}

/* ===== ASYNC CLIENT OPERATIONS ===== */

async function getClients() {
  try {
    const res = await fetch('/api/clients', { headers: authHeaders() });
    if (!res.ok) throw new Error('Falha ao carregar');
    return await res.json();
  } catch (err) {
    console.error('getClients error:', err);
    return [];
  }
}

async function getClient(id) {
  try {
    // This endpoint is PUBLIC — no auth needed
    const res = await fetch('/api/clients/' + id);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('getClient error:', err);
    return null;
  }
}

async function saveClient(client) {
  const res = await fetch('/api/clients', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(client),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao salvar');
  }
  return await res.json();
}

async function deleteClient(id) {
  const res = await fetch('/api/clients/' + id, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Erro ao excluir');
}
