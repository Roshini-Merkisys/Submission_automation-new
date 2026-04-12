/**
 * profile-dropdown.js
 * Shared profile avatar dropdown + Add Account modal.
 * Include AFTER api.js on every authenticated page.
 */

// ── Inject styles ─────────────────────────────────────────────────────────────
(function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
        /* ── Avatar button ── */
        #profileBtn {
            position: relative;
            display: flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
            background: none;
            border: none;
            padding: 0;
        }

        #profileAvatar {
            width: 36px;
            height: 36px;
            border-radius: 50%;
            background: #2563eb;
            color: #fff;
            font-size: 13px;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            letter-spacing: 0.5px;
            border: 2px solid rgba(37,99,235,0.25);
            flex-shrink: 0;
            transition: box-shadow 0.2s;
            user-select: none;
        }

        #profileBtn:hover #profileAvatar,
        #profileBtn[aria-expanded="true"] #profileAvatar {
            box-shadow: 0 0 0 3px rgba(37,99,235,0.18);
        }

        /* ── Dropdown ── */
        #profileDropdown {
            position: absolute;
            top: calc(100% + 10px);
            right: 0;
            width: 220px;
            background: #fff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            box-shadow: 0 8px 32px rgba(15,23,42,0.12), 0 2px 8px rgba(15,23,42,0.06);
            z-index: 9999;
            overflow: hidden;
            transform-origin: top right;
            transform: scale(0.95) translateY(-6px);
            opacity: 0;
            pointer-events: none;
            transition: transform 0.18s cubic-bezier(0.34,1.56,0.64,1),
                        opacity 0.15s ease;
        }

        #profileDropdown.open {
            transform: scale(1) translateY(0);
            opacity: 1;
            pointer-events: auto;
        }

        .pd-header {
            padding: 14px 16px 10px;
            border-bottom: 1px solid #f1f5f9;
        }

        .pd-name {
            font-size: 14px;
            font-weight: 700;
            color: #0f172a;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .pd-role-badge {
            display: inline-flex;
            align-items: center;
            margin-top: 5px;
            padding: 2px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.03em;
        }

        .pd-role-badge.admin {
            background: #fefce8;
            color: #854d0e;
            border: 1px solid #fde68a;
        }

        .pd-role-badge.user {
            background: #eff6ff;
            color: #1d4ed8;
            border: 1px solid #bfdbfe;
        }

        .pd-menu {
            padding: 6px;
        }

        .pd-item {
            display: flex;
            align-items: center;
            gap: 10px;
            width: 100%;
            padding: 9px 10px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 500;
            color: #334155;
            background: none;
            border: none;
            cursor: pointer;
            text-align: left;
            transition: background 0.15s, color 0.15s;
        }

        .pd-item:hover {
            background: #f1f5f9;
            color: #0f172a;
        }

        .pd-item .pd-icon {
            font-size: 18px;
            color: #64748b;
            flex-shrink: 0;
        }

        .pd-item:hover .pd-icon {
            color: #2563eb;
        }

        .pd-item.danger { color: #dc2626; }
        .pd-item.danger:hover { background: #fef2f2; color: #dc2626; }
        .pd-item.danger .pd-icon { color: #dc2626; }

        .pd-divider {
            height: 1px;
            background: #f1f5f9;
            margin: 4px 6px;
        }

        /* ── Add Account Modal ── */
        #addAccountModal {
            position: fixed;
            inset: 0;
            background: rgba(15,23,42,0.45);
            backdrop-filter: blur(4px);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease;
        }

        #addAccountModal.open {
            opacity: 1;
            pointer-events: auto;
        }

        #addAccountModal .modal-box {
            background: #fff;
            border-radius: 18px;
            width: 100%;
            max-width: 440px;
            box-shadow: 0 24px 64px rgba(15,23,42,0.18);
            transform: translateY(16px) scale(0.98);
            transition: transform 0.22s cubic-bezier(0.34,1.56,0.64,1);
            overflow: hidden;
        }

        #addAccountModal.open .modal-box {
            transform: translateY(0) scale(1);
        }

        .modal-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 20px 24px 16px;
            border-bottom: 1px solid #f1f5f9;
        }

        .modal-title {
            font-size: 17px;
            font-weight: 700;
            color: #0f172a;
        }

        .modal-close {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            border: none;
            background: none;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #94a3b8;
            transition: background 0.15s, color 0.15s;
        }

        .modal-close:hover { background: #f1f5f9; color: #0f172a; }

        .modal-body { padding: 20px 24px; }

        .modal-field { margin-bottom: 16px; }

        .modal-label {
            display: block;
            font-size: 12px;
            font-weight: 600;
            color: #475569;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin-bottom: 6px;
        }

        .modal-input {
            width: 100%;
            padding: 10px 14px;
            border: 1.5px solid #e2e8f0;
            border-radius: 10px;
            font-size: 14px;
            color: #0f172a;
            background: #f8fafc;
            outline: none;
            transition: border-color 0.15s, box-shadow 0.15s;
            box-sizing: border-box;
        }

        .modal-input:focus {
            border-color: #2563eb;
            box-shadow: 0 0 0 3px rgba(37,99,235,0.1);
            background: #fff;
        }

        .modal-input.invalid {
            border-color: #ef4444;
            box-shadow: 0 0 0 3px rgba(239,68,68,0.08);
        }

        .modal-field-error {
            display: none;
            font-size: 12px;
            color: #ef4444;
            margin-top: 4px;
        }

        .modal-field-error.show { display: block; }

        .modal-footer {
            display: flex;
            gap: 10px;
            justify-content: flex-end;
            padding: 16px 24px 20px;
            border-top: 1px solid #f1f5f9;
        }

        .btn-cancel {
            padding: 9px 18px;
            border-radius: 10px;
            border: 1.5px solid #e2e8f0;
            background: #fff;
            color: #475569;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.15s, border-color 0.15s;
        }

        .btn-cancel:hover { background: #f8fafc; border-color: #cbd5e1; }

        .btn-create {
            padding: 9px 22px;
            border-radius: 10px;
            border: none;
            background: #2563eb;
            color: #fff;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            transition: background 0.15s, transform 0.1s;
        }

        .btn-create:hover { background: #1d4ed8; }
        .btn-create:active { transform: scale(0.97); }
        .btn-create:disabled { background: #93c5fd; cursor: not-allowed; transform: none; }

        .modal-form-error {
            margin: 0 24px 12px;
            padding: 10px 14px;
            background: #fef2f2;
            border: 1px solid #fecaca;
            border-radius: 8px;
            font-size: 13px;
            color: #dc2626;
            display: none;
        }

        .modal-form-error.show { display: block; }

        .modal-form-success {
            margin: 0 24px 12px;
            padding: 10px 14px;
            background: #f0fdf4;
            border: 1px solid #bbf7d0;
            border-radius: 8px;
            font-size: 13px;
            color: #15803d;
            display: none;
        }

        .modal-form-success.show { display: block; }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
            #profileDropdown { background: #1e293b; border-color: #334155; }
            .pd-header { border-color: #334155; }
            .pd-name { color: #f1f5f9; }
            .pd-item { color: #cbd5e1; }
            .pd-item:hover { background: #334155; color: #f1f5f9; }
            .pd-divider { background: #334155; }
            #addAccountModal .modal-box { background: #1e293b; }
            .modal-header, .modal-footer { border-color: #334155; }
            .modal-title { color: #f1f5f9; }
            .modal-label { color: #94a3b8; }
            .modal-input { background: #0f172a; border-color: #334155; color: #f1f5f9; }
            .modal-input:focus { background: #1e293b; }
            .btn-cancel { background: #1e293b; border-color: #334155; color: #94a3b8; }
            .btn-cancel:hover { background: #334155; }
        }
    `;
    document.head.appendChild(style);
})();

// ── Build the profile button + dropdown HTML ──────────────────────────────────
function buildProfileDropdown() {
    const username = localStorage.getItem('loggedInUser') || 'User';
    const role = localStorage.getItem('userRole') || 'user';
    const initials = username.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    const isAdmin = role === 'admin';

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'position:relative;display:flex;align-items:center;';

    wrapper.innerHTML = `
        <button id="profileBtn" aria-haspopup="true" aria-expanded="false" title="Profile">
            <div id="profileAvatar">${initials}</div>
        </button>

        <div id="profileDropdown" role="menu">
            <div class="pd-header">
                <div class="pd-name">${username}</div>
                <span class="pd-role-badge ${role}">
                    ${isAdmin ? 'Admin' : 'User'}
                </span>
            </div>
            <div class="pd-menu">
                ${isAdmin ? `
                <button class="pd-item" id="pdAddAccount" role="menuitem">
                    <span class="material-symbols-outlined pd-icon">person_add</span>
                    Add Account
                </button>
                ` : ''}
                <button class="pd-item" id="pdSettings" role="menuitem">
                    <span class="material-symbols-outlined pd-icon">settings</span>
                    Settings
                </button>
                <div class="pd-divider"></div>
                <button class="pd-item danger" id="pdLogout" role="menuitem">
                    <span class="material-symbols-outlined pd-icon">logout</span>
                    Logout
                </button>
            </div>
        </div>
    `;

    return wrapper;
}

// ── Build the Add Account modal HTML ─────────────────────────────────────────
function buildAddAccountModal() {
    const modal = document.createElement('div');
    modal.id = 'addAccountModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'addAccountTitle');

    modal.innerHTML = `
        <div class="modal-box">
            <div class="modal-header">
                <span class="modal-title" id="addAccountTitle">Add Account</span>
                <button class="modal-close" id="addAccountClose" aria-label="Close">
                    <span class="material-symbols-outlined" style="font-size:20px">close</span>
                </button>
            </div>

            <div class="modal-form-error" id="addAccountError"></div>
            <div class="modal-form-success" id="addAccountSuccess"></div>

            <form id="addAccountForm" novalidate>
                <div class="modal-body">
                    <div class="modal-field">
                        <label class="modal-label" for="acName">Full Name <span style="color:#ef4444">*</span></label>
                        <input class="modal-input" type="text" id="acName" placeholder="John Smith" autocomplete="off" />
                        <span class="modal-field-error" id="acNameErr"></span>
                    </div>
                    <div class="modal-field">
                        <label class="modal-label" for="acEmail">Email Address <span style="color:#ef4444">*</span></label>
                        <input class="modal-input" type="email" id="acEmail" placeholder="name@company.com" autocomplete="off" />
                        <span class="modal-field-error" id="acEmailErr"></span>
                    </div>
                    <div class="modal-field">
                        <label class="modal-label" for="acPassword">Password <span style="color:#ef4444">*</span></label>
                        <input class="modal-input" type="password" id="acPassword" placeholder="Min. 6 characters" autocomplete="new-password" />
                        <span class="modal-field-error" id="acPasswordErr"></span>
                    </div>
                    <div class="modal-field" style="margin-bottom:0">
                        <label class="modal-label" for="acRole">Role <span style="color:#ef4444">*</span></label>
                        <select class="modal-input" id="acRole">
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                        </select>
                        <span class="modal-field-error" id="acRoleErr"></span>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-cancel" id="addAccountCancel">Cancel</button>
                    <button type="submit" class="btn-create" id="addAccountSubmit">Create Account</button>
                </div>
            </form>
        </div>
    `;

    return modal;
}

// ── Wire everything up ────────────────────────────────────────────────────────
function initProfileDropdown() {
    // Find the mount point we added to each page's nav
    const mount = document.getElementById('profileMount');
    if (!mount) return;

    const profileWrapper = buildProfileDropdown();
    // Clear the hidden placeholder and append the real dropdown
    mount.innerHTML = '';
    mount.appendChild(profileWrapper);

    const btn = document.getElementById('profileBtn');
    const dropdown = document.getElementById('profileDropdown');

    // Toggle dropdown
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = dropdown.classList.contains('open');
        dropdown.classList.toggle('open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
    });

    // Close on outside click
    document.addEventListener('click', () => {
        dropdown.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
    });

    dropdown.addEventListener('click', (e) => e.stopPropagation());

    // Logout
    document.getElementById('pdLogout')?.addEventListener('click', () => {
        dropdown.classList.remove('open');
        if (typeof showCustomModal === 'function') {
            showCustomModal({
                title: 'Confirm Logout',
                message: 'Are you sure you want to log out?',
                type: 'confirm',
                confirmText: 'Logout',
                cancelText: 'Cancel',
                onConfirm: () => {
                    if (typeof clearUserSession === 'function') clearUserSession();
                    if (typeof AuthAPI !== 'undefined') AuthAPI.logout();
                    else window.location.href = 'login.html';
                },
            });
        } else {
            if (typeof clearUserSession === 'function') clearUserSession();
            window.location.href = 'login.html';
        }
    });

    // Settings (placeholder)
    document.getElementById('pdSettings')?.addEventListener('click', () => {
        dropdown.classList.remove('open');
    });

    // Add Account — admin only
    const addAccountBtn = document.getElementById('pdAddAccount');
    if (addAccountBtn) {
        const modal = buildAddAccountModal();
        document.body.appendChild(modal);
        wireAddAccountModal(modal);

        addAccountBtn.addEventListener('click', () => {
            dropdown.classList.remove('open');
            openAddAccountModal();
        });
    }
}

// ── Add Account modal logic ───────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function openAddAccountModal() {
    const modal = document.getElementById('addAccountModal');
    if (!modal) return;
    document.getElementById('addAccountForm').reset();
    clearAddAccountErrors();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('acName')?.focus(), 100);
}

function closeAddAccountModal() {
    const modal = document.getElementById('addAccountModal');
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
}

function clearAddAccountErrors() {
    ['acName', 'acEmail', 'acPassword', 'acRole'].forEach(id => {
        document.getElementById(id)?.classList.remove('invalid');
    });
    ['acNameErr', 'acEmailErr', 'acPasswordErr', 'acRoleErr'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.textContent = ''; el.classList.remove('show'); }
    });
    const errEl = document.getElementById('addAccountError');
    const sucEl = document.getElementById('addAccountSuccess');
    if (errEl) { errEl.textContent = ''; errEl.classList.remove('show'); }
    if (sucEl) { sucEl.textContent = ''; sucEl.classList.remove('show'); }
}

function setFieldError(inputId, errId, msg) {
    document.getElementById(inputId)?.classList.add('invalid');
    const el = document.getElementById(errId);
    if (el) { el.textContent = msg; el.classList.add('show'); }
}

function wireAddAccountModal(modal) {
    // Close buttons
    document.getElementById('addAccountClose')?.addEventListener('click', closeAddAccountModal);
    document.getElementById('addAccountCancel')?.addEventListener('click', closeAddAccountModal);

    // Close on backdrop click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeAddAccountModal();
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAddAccountModal();
    });

    // Form submit
    document.getElementById('addAccountForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAddAccountErrors();

        const name = document.getElementById('acName').value.trim();
        const email = document.getElementById('acEmail').value.trim();
        const password = document.getElementById('acPassword').value;
        const role = document.getElementById('acRole').value;
        let valid = true;

        if (!name || name.length < 2) { setFieldError('acName', 'acNameErr', 'Full name is required (min 2 characters).'); valid = false; }
        if (!email) { setFieldError('acEmail', 'acEmailErr', 'Email is required.'); valid = false; }
        else if (!EMAIL_RE.test(email)) { setFieldError('acEmail', 'acEmailErr', 'Enter a valid email address.'); valid = false; }
        if (!password) { setFieldError('acPassword', 'acPasswordErr', 'Password is required.'); valid = false; }
        else if (password.length < 6) { setFieldError('acPassword', 'acPasswordErr', 'Password must be at least 6 characters.'); valid = false; }

        if (!valid) return;

        const btn = document.getElementById('addAccountSubmit');
        btn.disabled = true;
        btn.textContent = 'Creating…';

        try {
            const data = await AdminAPI.createUser(name, email, password, role);

            if (data?.success) {
                const sucEl = document.getElementById('addAccountSuccess');
                sucEl.textContent = data.message || 'Account created successfully.';
                sucEl.classList.add('show');
                document.getElementById('addAccountForm').reset();
                setTimeout(closeAddAccountModal, 1800);
            }
        } catch (err) {
            const errEl = document.getElementById('addAccountError');
            errEl.textContent = err.message || 'Failed to create account. Please try again.';
            errEl.classList.add('show');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Create Account';
        }
    });
}

// ── Extend AdminAPI with createUser ──────────────────────────────────────────
if (typeof AdminAPI !== 'undefined') {
    AdminAPI.createUser = function (name, email, password, role) {
        return apiFetch('/admin/create-user', {
            method: 'POST',
            body: JSON.stringify({ name, email, password, role }),
        });
    };
}

// ── Auto-init on DOMContentLoaded ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', initProfileDropdown);
