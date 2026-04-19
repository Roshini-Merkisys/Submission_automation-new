/**
 * api.js — Backend integration layer
 *
 * PORT SYNC STRATEGY
 * ------------------
 * The backend uses dynamic port fallback (5000 → 5001 → 5002 …).
 * We probe each port at startup and store the live one in
 * localStorage('backendPort') so every tab shares the same value.
 *
 * To override manually, open the browser console and run:
 *   localStorage.setItem('backendPort', '5001');  location.reload();
 */

const BACKEND_HOST = 'http://localhost';
const DEFAULT_PORT = 5000;
const MAX_PORT_SCAN = 10;   // probe up to DEFAULT_PORT + 10

// ─── PORT DISCOVERY ───────────────────────────────────────────────────────────

/**
 * Probe a single port's /api/health endpoint.
 * Returns true if the server answers within 1.5 s.
 */
async function probePort(port) {
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1500);
        // mode:'no-cors' means we can't read the response body, but we CAN
        // tell whether the server is alive (opaque response vs network error).
        // This avoids a chicken-and-egg problem where the probe itself is
        // blocked by CORS before the server has a chance to respond.
        const res = await fetch(`${BACKEND_HOST}:${port}/api/health`, {
            signal: ctrl.signal,
            mode: 'no-cors',
        });
        clearTimeout(timer);
        // 'no-cors' always returns type:'opaque' with status 0 on success
        return res.type === 'opaque' || res.ok;
    } catch {
        return false;
    }
}

/**
 * Find the first live backend port starting from DEFAULT_PORT.
 * Caches the result in localStorage so subsequent page loads are instant.
 */
async function discoverBackendPort() {
    // 1. Try the cached port first (fastest path)
    const cached = parseInt(localStorage.getItem('backendPort'), 10);
    if (cached && await probePort(cached)) {
        return cached;
    }

    // 2. Scan sequentially from the default port
    for (let p = DEFAULT_PORT; p <= DEFAULT_PORT + MAX_PORT_SCAN; p++) {
        if (await probePort(p)) {
            localStorage.setItem('backendPort', String(p));
            console.info(`✅ Backend found on port ${p}`);
            return p;
        }
    }

    // 3. Nothing found — clear cache and return default so errors are readable
    localStorage.removeItem('backendPort');
    console.error(`❌ Backend not reachable on ports ${DEFAULT_PORT}–${DEFAULT_PORT + MAX_PORT_SCAN}. Is the server running?`);
    return DEFAULT_PORT;
}

// Resolved once per page load — all API calls await this promise
let _portPromise = null;
function getApiBase() {
    if (!_portPromise) {
        _portPromise = discoverBackendPort().then(port => `${BACKEND_HOST}:${port}/api`);
    }
    return _portPromise;
}

// ─── TOKEN HELPERS ────────────────────────────────────────────────────────────

function getToken() { return localStorage.getItem('authToken'); }
function setToken(token) { localStorage.setItem('authToken', token); }
function isLoggedIn() { return !!getToken(); }

function clearToken() {
    ['authToken', 'loggedInUser', 'userEmail', 'userRole', 'loginTimestamp'].forEach(k =>
        localStorage.removeItem(k)
    );
}

// ─── BASE FETCH WRAPPER ───────────────────────────────────────────────────────

async function apiFetch(endpoint, options = {}) {
    const API_BASE = await getApiBase();
    const token = getToken();

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    let response;
    try {
        response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    } catch (networkErr) {
        // Network-level failure (server down, wrong port, CORS hard-block)
        throw new Error(
            'Cannot reach the server. Make sure the backend is running and check the port.'
        );
    }

    // Parse JSON safely — server might return HTML on unexpected errors
    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(`Server returned an unexpected response (HTTP ${response.status}).`);
    }

    if (!response.ok) {
        // 401/403 on any page EXCEPT login → session expired, redirect
        const isLoginEndpoint = endpoint.includes('/auth/login');
        if ((response.status === 401 || response.status === 403) && !isLoginEndpoint) {
            clearToken();
            window.location.href = 'login.html';
            return;
        }
        throw new Error(data.message || `Request failed (HTTP ${response.status}).`);
    }

    return data;
}

// ─── AUTH API ─────────────────────────────────────────────────────────────────

const AuthAPI = {
    async login(email, password) {
        const data = await apiFetch('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });

        if (data && data.success) {
            setToken(data.token);
            const username = data.user.name || email.split('@')[0];
            localStorage.setItem('loggedInUser', username);
            localStorage.setItem('userEmail', data.user.email);
            localStorage.setItem('userRole', data.user.role || 'user');
            localStorage.setItem('loginTimestamp', new Date().toISOString());
        }

        return data;
    },

    async register(name, email, password) {
        const data = await apiFetch('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password }),
        });

        if (data && data.success) {
            setToken(data.token);
            localStorage.setItem('loggedInUser', data.user.name);
            localStorage.setItem('userEmail', data.user.email);
            localStorage.setItem('userRole', data.user.role || 'user');
            localStorage.setItem('loginTimestamp', new Date().toISOString());
        }

        return data;
    },

    logout() {
        clearToken();
        window.location.href = 'login.html';
    },
};

// ─── CUSTOMERS API ────────────────────────────────────────────────────────────

const CustomersAPI = {
    async getAll({ search = '', status = 'All', page = 1, limit = 10 } = {}) {
        const params = new URLSearchParams({ search, status, page, limit });
        return apiFetch(`/customers?${params}`);
    },
    async create(data) { return apiFetch('/customers', { method: 'POST', body: JSON.stringify(data) }); },
    async update(id, data) { return apiFetch(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }); },
    async delete(id) { return apiFetch(`/customers/${id}`, { method: 'DELETE' }); },
};

// ─── CLIENTS API ──────────────────────────────────────────────────────────────

const ClientsAPI = {
    async getAll({ search = '', page = 1, limit = 10 } = {}) {
        const params = new URLSearchParams({ search, page, limit });
        return apiFetch(`/clients?${params}`);
    },
    async create(data) { return apiFetch('/clients', { method: 'POST', body: JSON.stringify(data) }); },
    async update(id, data) { return apiFetch(`/clients/${id}`, { method: 'PUT', body: JSON.stringify(data) }); },
    async delete(id) { return apiFetch(`/clients/${id}`, { method: 'DELETE' }); },
};

// ─── AUTOMATIONS API ──────────────────────────────────────────────────────────

const AutomationsAPI = {
    async getAll({ search = '', status = 'All', client = 'All', page = 1, limit = 10 } = {}) {
        const params = new URLSearchParams({ search, status, client, page, limit });
        return apiFetch(`/automations?${params}`);
    },
    async update(id, data) { return apiFetch(`/automations/${id}`, { method: 'PUT', body: JSON.stringify(data) }); },
    async delete(id) { return apiFetch(`/automations/${id}`, { method: 'DELETE' }); },

    async uploadExcel(file) {
        const API_BASE = await getApiBase();
        const formData = new FormData();
        formData.append('file', file);

        let response;
        try {
            response = await fetch(`${API_BASE}/automations/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${getToken()}` },
                body: formData,
            });
        } catch {
            throw new Error('Cannot reach the server. Make sure the backend is running.');
        }

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Upload failed.');
        return data;
    },

    async uploadExcelForCustomer(customerId, file) {
        const API_BASE = await getApiBase();
        const formData = new FormData();
        formData.append('file', file);

        let response;
        try {
            response = await fetch(`${API_BASE}/automations/upload-for-customer/${customerId}`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${getToken()}` },
                body: formData,
            });
        } catch {
            throw new Error('Cannot reach the server. Make sure the backend is running.');
        }

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Upload failed.');
        return data;
    },
};

// ─── ROLE HELPERS (frontend convenience — NOT a security boundary) ────────────
// Real security is enforced by adminMiddleware on the backend.

function getUserRole() {
    return localStorage.getItem('userRole') || 'user';
}

function isAdmin() {
    return getUserRole() === 'admin';
}

// ─── ADMIN API ────────────────────────────────────────────────────────────────

const AdminAPI = {
    async getStats() { return apiFetch('/admin/stats'); },
    async getUsers() { return apiFetch('/admin/users'); },
    async getAllCustomers(params = {}) {
        const q = new URLSearchParams(params);
        return apiFetch(`/admin/customers?${q}`);
    },
    async createUser(data) {
        return apiFetch('/admin/create-user', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
    async updateUser(id, data) {
        return apiFetch(`/admin/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },
    async setUserRole(id, role) {
        return apiFetch(`/admin/users/${id}/role`, {
            method: 'PUT',
            body: JSON.stringify({ role }),
        });
    },
    async deleteUser(id) {
        return apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
    },
};
