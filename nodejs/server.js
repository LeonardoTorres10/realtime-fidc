



const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT = 5500;
const DATA_DIR  = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'clients.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.webp': 'image/webp',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.pdf':  'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls':  'application/vnd.ms-excel',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc':  'application/msword',
  '.zip':  'application/zip',
  '.txt':  'text/plain; charset=utf-8',
  '.csv':  'text/csv; charset=utf-8',
};

/* ===== DATA HELPERS ===== */

const BACKUP_DIR = path.join(DATA_DIR, 'backups');

// Ensure data directory and file exist, restoring from backup if necessary
function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  let needsRestore = false;
  if (!fs.existsSync(DATA_FILE)) {
    needsRestore = true;
  } else {
    try {
      const content = fs.readFileSync(DATA_FILE, 'utf-8').trim();
      if (content === '' || content === '[]') {
        needsRestore = true;
      }
    } catch {
      needsRestore = true;
    }
  }

  if (needsRestore) {
    try {
      if (fs.existsSync(BACKUP_DIR)) {
        const files = fs.readdirSync(BACKUP_DIR);
        const backupFiles = files.filter(f => f.startsWith('clients_backup_') && f.endsWith('.json'));
        if (backupFiles.length > 0) {
          // Sort descending to get the most recent one (alphanumeric sort works since timestamp is YYYYMMDD_HHMMSS)
          backupFiles.sort((a, b) => b.localeCompare(a));
          const latestBackup = path.join(BACKUP_DIR, backupFiles[0]);
          const backupData = fs.readFileSync(latestBackup, 'utf-8');
          fs.writeFileSync(DATA_FILE, backupData, 'utf-8');
          console.log(`[Auto-Restore] Restaurado banco de dados a partir do backup: ${backupFiles[0]}`);
          return;
        }
      }
    } catch (err) {
      console.error('[Auto-Restore] Erro ao tentar restaurar do backup:', err);
    }
    fs.writeFileSync(DATA_FILE, '[]', 'utf-8');
  }
}
ensureDataFile();

function readClients() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeClients(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf-8');
  
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const backupPath = path.join(BACKUP_DIR, `clients_backup_${timestamp}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erro ao salvar backup dos clientes:', err);
  }
}

/* ===== AUTH (multiple admins) ===== */
const ADMINS_FILE = path.join(DATA_DIR, 'admins.json');

function getAdmins() {
  try {
    if (fs.existsSync(ADMINS_FILE)) {
      const admins = JSON.parse(fs.readFileSync(ADMINS_FILE, 'utf-8'));
      if (Array.isArray(admins) && admins.length > 0) return admins;
    }
  } catch { /* ignore */ }
  // Default admin if no file exists
  return [{ id: 'admin-1', user: 'admin', pass: 'realtime@2026', nome: 'Admin Padrão', criado: new Date().toISOString() }];
}

function saveAdmins(admins) {
  fs.writeFileSync(ADMINS_FILE, JSON.stringify(admins, null, 2), 'utf-8');
}

function generateAdminId() {
  return 'admin-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

function findAdminByCredentials(user, pass) {
  const admins = getAdmins();
  return admins.find(a => a.user === user && a.pass === pass);
}

function checkAuth(req) {
  const authHeader = req.headers['authorization'] || '';
  if (!authHeader.startsWith('Basic ')) return false;
  const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
  const [user, pass] = decoded.split(':');
  return !!findAdminByCredentials(user, pass);
}

function sendJSON(res, code, data) {
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function generateSlug(nome) {
  const base = (nome || 'CLIENTE')
    .toUpperCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 25);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 7);
  return (base || 'CLIENTE') + '-' + rand;
}

function isUUID(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function migrateClients() {
  const list = readClients();
  const usedIds = new Set(list.map(c => c.id));
  let changed = false;
  list.forEach(c => {
    if (isUUID(c.id)) {
      let newId;
      do { newId = generateSlug(c.nome); } while (usedIds.has(newId));
      usedIds.delete(c.id);
      usedIds.add(newId);
      c.id = newId;
      changed = true;
    }
  });
  if (changed) {
    writeClients(list);
    console.log('  ✓ URLs dos clientes migradas para formato amigável');
  }
}

/* ===== FILE UPLOADS ===== */

const UPLOADS_DIR = path.join(__dirname, 'data', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

/* ===== SERVER ===== */

http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  let pathname = parsed.pathname;

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Filename, X-Filesize',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    });
    return res.end();
  }

  /* ===== API ROUTES ===== */

  // GET /api/clients — list all clients (requires auth)
  if (pathname === '/api/clients' && req.method === 'GET') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    return sendJSON(res, 200, readClients());
  }

  // POST /api/clients/:id/reslug — gera novo slug amigável para o cliente (requer auth)
  const reslugeMatch = pathname.match(/^\/api\/clients\/([A-Za-z0-9-]+)\/reslug$/);
  if (reslugeMatch && req.method === 'POST') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    const list = readClients();
    const oldId = reslugeMatch[1];
    const idx = list.findIndex(c => c.id === oldId);
    if (idx < 0) return sendJSON(res, 404, { error: 'Cliente não encontrado' });
    const client = { ...list[idx] };
    const newId = generateSlug(client.nome);
    client.id = newId;
    list.splice(idx, 1);
    list.unshift(client);
    writeClients(list);
    return sendJSON(res, 200, { id: newId });
  }

  // GET /api/clients/:id — get a single client (PUBLIC — no auth!)
  const clientMatch = pathname.match(/^\/api\/clients\/([A-Za-z0-9-]+)$/);
  if (clientMatch && req.method === 'GET') {
    const clients = readClients();
    const client = clients.find(c => c.id === clientMatch[1]);
    if (!client) return sendJSON(res, 404, { error: 'Cliente não encontrado' });
    return sendJSON(res, 200, client);
  }

  // POST /api/clients — create or update a client (requires auth)
  if (pathname === '/api/clients' && req.method === 'POST') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    try {
      const client = await readBody(req);
      const list = readClients();
      const now = new Date().toISOString();

      if (!client.id) {
        client.id = generateSlug(client.nome);
        client.criadoEm = now;
      }
      client.atualizadoEm = now;

      const idx = list.findIndex(c => c.id === client.id);
      if (idx >= 0) {
        list[idx] = client;
      } else {
        list.unshift(client);
      }
      writeClients(list);
      return sendJSON(res, 200, client);
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // DELETE /api/clients/:id — delete a client (requires auth)
  if (clientMatch && req.method === 'DELETE') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    const list = readClients().filter(c => c.id !== clientMatch[1]);
    writeClients(list);
    return sendJSON(res, 200, { ok: true });
  }

  // POST /api/auth/login — validate login credentials
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const admin = findAdminByCredentials(body.user, body.pass);
      if (admin) {
        // Return base64 encoded credentials for future API calls
        const token = Buffer.from(`${admin.user}:${admin.pass}`).toString('base64');
        return sendJSON(res, 200, { ok: true, token, user: admin.user, adminId: admin.id, nome: admin.nome });
      }
      return sendJSON(res, 401, { error: 'Credenciais inválidas' });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // GET /api/auth/admins — list all admins (requires auth)
  if (pathname === '/api/auth/admins' && req.method === 'GET') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    const admins = getAdmins().map(a => ({
      id: a.id,
      user: a.user,
      nome: a.nome,
      criado: a.criado,
    }));
    return sendJSON(res, 200, admins);
  }

  // POST /api/auth/admins — create new admin (requires auth)
  if (pathname === '/api/auth/admins' && req.method === 'POST') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    try {
      const body = await readBody(req);
      if (!body.user || !body.pass || !body.nome) {
        return sendJSON(res, 400, { error: 'user, pass e nome são obrigatórios' });
      }
      const admins = getAdmins();
      if (admins.some(a => a.user === body.user)) {
        return sendJSON(res, 409, { error: 'Usuário já existe' });
      }
      const newAdmin = {
        id: generateAdminId(),
        user: body.user,
        pass: body.pass,
        nome: body.nome,
        criado: new Date().toISOString(),
      };
      admins.push(newAdmin);
      saveAdmins(admins);
      return sendJSON(res, 200, { ok: true, admin: { id: newAdmin.id, user: newAdmin.user, nome: newAdmin.nome } });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // PUT /api/auth/admins/:id — update admin (requires auth)
  const adminUpdateMatch = pathname.match(/^\/api\/auth\/admins\/(.+)$/);
  if (adminUpdateMatch && req.method === 'PUT') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    try {
      const adminId = adminUpdateMatch[1];
      const body = await readBody(req);
      const admins = getAdmins();
      const idx = admins.findIndex(a => a.id === adminId);
      if (idx < 0) return sendJSON(res, 404, { error: 'Admin não encontrado' });
      
      // Validar usuário único
      if (body.user && body.user !== admins[idx].user && admins.some(a => a.user === body.user)) {
        return sendJSON(res, 409, { error: 'Usuário já existe' });
      }
      
      if (body.user) admins[idx].user = body.user;
      if (body.pass) admins[idx].pass = body.pass;
      if (body.nome) admins[idx].nome = body.nome;
      
      saveAdmins(admins);
      return sendJSON(res, 200, { ok: true, admin: { id: admins[idx].id, user: admins[idx].user, nome: admins[idx].nome } });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // DELETE /api/auth/admins/:id — delete admin (requires auth)
  if (adminUpdateMatch && req.method === 'DELETE') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    try {
      const adminId = adminUpdateMatch[1];
      const admins = getAdmins();
      if (admins.length <= 1) return sendJSON(res, 403, { error: 'Não é possível deletar o único admin' });
      const idx = admins.findIndex(a => a.id === adminId);
      if (idx < 0) return sendJSON(res, 404, { error: 'Admin não encontrado' });
      admins.splice(idx, 1);
      saveAdmins(admins);
      return sendJSON(res, 200, { ok: true });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // POST /api/auth/change — change own credentials (requires auth)
  if (pathname === '/api/auth/change' && req.method === 'POST') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    try {
      const authHeader = req.headers['authorization'] || '';
      const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
      const [currentUser] = decoded.split(':');
      
      const body = await readBody(req);
      const admins = getAdmins();
      const idx = admins.findIndex(a => a.user === currentUser);
      if (idx < 0) return sendJSON(res, 404, { error: 'Admin não encontrado' });
      
      const newUser = body.newUser || admins[idx].user;
      const newPass = body.newPass || admins[idx].pass;
      
      if (newUser !== admins[idx].user && admins.some(a => a.user === newUser)) {
        return sendJSON(res, 409, { error: 'Usuário já existe' });
      }
      
      admins[idx].user = newUser;
      admins[idx].pass = newPass;
      saveAdmins(admins);
      
      const token = Buffer.from(`${newUser}:${newPass}`).toString('base64');
      return sendJSON(res, 200, { ok: true, token, user: newUser });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // GET /uploads/:clientId/:filename — serve uploaded file (público)
  const serveUploadMatch = pathname.match(/^\/uploads\/([A-Za-z0-9-]+)\/(.+)$/);
  if (serveUploadMatch && req.method === 'GET') {
    const clientId = serveUploadMatch[1];
    const filename = path.basename(decodeURIComponent(serveUploadMatch[2]));
    const filePath = path.join(UPLOADS_DIR, clientId, filename);
    if (!filePath.startsWith(UPLOADS_DIR)) { res.writeHead(403); return res.end('Acesso negado'); }
    const ext = path.extname(filePath).toLowerCase();
    fs.access(filePath, fs.constants.F_OK, err => {
      if (err) { res.writeHead(404); return res.end('Arquivo não encontrado'); }
      fs.readFile(filePath, (e, data) => {
        if (e) { res.writeHead(500); return res.end('Erro'); }
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Content-Disposition': `inline; filename="${filename}"`,
          'Access-Control-Allow-Origin': '*',
        });
        res.end(data);
      });
    });
    return;
  }

  // POST /api/upload/:clientId — faz upload de um arquivo (binário direto, requer auth)
  const uploadMatch = pathname.match(/^\/api\/upload\/([A-Za-z0-9-]+)$/);
  if (uploadMatch && req.method === 'POST') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    const clientId = uploadMatch[1];
    const clientDir = path.join(UPLOADS_DIR, clientId);
    if (!fs.existsSync(clientDir)) fs.mkdirSync(clientDir, { recursive: true });
    try {
      const rawName = req.headers['x-filename'] || 'arquivo';
      const filename = decodeURIComponent(rawName);
      const contentType = req.headers['content-type'] || 'application/octet-stream';
      const chunks = [];
      await new Promise((resolve, reject) => {
        req.on('data', c => chunks.push(c));
        req.on('end', resolve);
        req.on('error', reject);
      });
      const data = Buffer.concat(chunks);
      const safe = filename.replace(/[^\w.\-]/g, '_').slice(0, 120);
      const stored = Date.now() + '_' + (safe || 'arquivo');
      fs.writeFileSync(path.join(clientDir, stored), data);
      return sendJSON(res, 200, {
        file: { name: filename, file: stored, size: data.length, type: contentType },
      });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // DELETE /api/upload/:clientId/:filename — exclui arquivo enviado (requer auth)
  const deleteUploadMatch = pathname.match(/^\/api\/upload\/([A-Za-z0-9-]+)\/(.+)$/);
  if (deleteUploadMatch && req.method === 'DELETE') {
    if (!checkAuth(req)) return sendJSON(res, 401, { error: 'Não autorizado' });
    const clientId = deleteUploadMatch[1];
    const filename = path.basename(decodeURIComponent(deleteUploadMatch[2]));
    const filePath = path.join(UPLOADS_DIR, clientId, filename);
    if (!filePath.startsWith(UPLOADS_DIR)) return sendJSON(res, 403, { error: 'Acesso negado' });
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return sendJSON(res, 200, { ok: true });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  /* ===== STATIC FILES ===== */

  // Root → index.html
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const resolvedBase = path.resolve(__dirname, pathname.replace(/^\/+/, ''));
  const resolvedDir = path.resolve(__dirname);

  // Prevent directory traversal
  if (!resolvedBase.startsWith(resolvedDir)) {
    res.writeHead(403);
    return res.end('Acesso negado');
  }

  // Try exact file
  fs.access(resolvedBase, fs.constants.F_OK, (err) => {
    if (!err) {
      const ext = path.extname(resolvedBase).toLowerCase();
      fs.readFile(resolvedBase, (e, data) => {
        if (e) { res.writeHead(500); res.end('Erro interno'); return; }
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
      return;
    }

    // Try with .html
    const withHtml = resolvedBase + '.html';
    fs.access(withHtml, fs.constants.F_OK, (err2) => {
      if (!err2) {
        fs.readFile(withHtml, (e, data) => {
          if (e) { res.writeHead(500); res.end('Erro interno'); return; }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(data);
        });
        return;
      }

      // Not found
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h3>404 — Arquivo não encontrado</h3><a href="/">Voltar ao início</a>');
    });
  });

}).listen(PORT, () => {
  migrateClients();
  console.log('\n  ✓ Real Time FIDC — Servidor iniciado');
  console.log('  → Acesse: http://localhost:' + PORT);
  console.log('  → Dados salvos em: ' + DATA_FILE + '\n');
});
