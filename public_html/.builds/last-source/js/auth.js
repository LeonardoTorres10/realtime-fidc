/* ===== AUTHENTICATION (server-based) ===== */
const SESSION_KEY = 'rtfidc_session';
const TOKEN_KEY   = 'rtfidc_token';
const USER_KEY    = 'rtfidc_user';

function isLoggedIn() {
  return sessionStorage.getItem(SESSION_KEY) === 'true' && !!sessionStorage.getItem(TOKEN_KEY);
}

function requireAuth() {
  if (!isLoggedIn()) {
    window.location.href = 'index.html?next=' + encodeURIComponent(window.location.href);
  }
}

async function login(user, pass) {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: user.trim(), pass }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.ok) {
      sessionStorage.setItem(SESSION_KEY, 'true');
      sessionStorage.setItem(TOKEN_KEY, data.token);
      sessionStorage.setItem(USER_KEY, data.user);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  window.location.href = 'index.html';
}

function getCredentials() {
  return {
    user: sessionStorage.getItem(USER_KEY) || 'admin',
  };
}

async function changeCredentials(currentPass, newUser, newPass) {
  try {
    const res = await fetch('/api/auth/change', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + sessionStorage.getItem(TOKEN_KEY),
      },
      body: JSON.stringify({ currentPass, newUser, newPass }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.ok) {
      sessionStorage.setItem(TOKEN_KEY, data.token);
      sessionStorage.setItem(USER_KEY, data.user);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
