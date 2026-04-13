/**
 * accounts.js — Accounts Management Page
 * Role-Based Access Control (RBAC) implementation
 */

let allUsers = [];
let currentUserRole = null;
let userToDelete = null;

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    currentUserRole = getUserRole();

    // Redirect non-authenticated users
    if (!isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }

    initAccountsPage();
});

function initAccountsPage() {
    renderAddUserButton();
    fetchAndRenderUsers();
}

// Render "Add User" button (Admin only)
function renderAddUserButton() {
    const container = document.getElementById('addUserButtonContainer');
    if (!container) return;

    if (currentUserRole === 'admin') {
        container.innerHTML = `
            <button onclick="openAddUserModal()" class="flex items-center justify-center rounded-xl px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-all hover:shadow-lg shadow-md active:scale-95">
                <span class="material-symbols-outlined mr-2 text-[20px]">person_add</span> Add User
            </button>
        `;
    } else {
        container.innerHTML = '';
    }
}

// Fetch and render users
async function fetchAndRenderUsers() {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    // Show loading skeleton
    tbody.innerHTML = `
        <tr><td colspan="4" class="px-6 py-12 text-center text-slate-600">
            <div class="flex items-center justify-center gap-2">
                <span class="material-symbols-outlined animate-spin text-blue-600">progress_activity</span>
                <span class="text-sm font-medium">Loading users...</span>
            </div>
        </td></tr>
    `;

    try {
        const result = await AdminAPI.getUsers();

        if (!result || !result.success) {
            throw new Error('Failed to load users');
        }

        allUsers = result.data || [];
        renderUsersTable();
    } catch (err) {
        console.error('fetchAndRenderUsers error:', err);
        tbody.innerHTML = `
            <tr><td colspan="4" class="px-6 py-12 text-center">
                <div class="inline-flex items-center justify-center size-16 rounded-full bg-red-100 mb-4">
                    <span class="material-symbols-outlined text-red-600 text-[32px]">error</span>
                </div>
                <p class="text-sm font-medium text-red-600">${err.message || 'Failed to load users'}</p>
            </td></tr>
        `;
    }
}

// Render users table
function renderUsersTable(filteredList = null) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    const users = filteredList || allUsers;

    if (users.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="px-6 py-16">
                    <div class="text-center">
                        <div class="inline-flex items-center justify-center size-16 rounded-full bg-slate-100 mb-4">
                            <span class="material-symbols-outlined text-slate-400 text-[32px]">person_off</span>
                        </div>
                        <h3 class="text-lg font-bold text-slate-800 mb-2">No accounts found</h3>
                        <p class="text-sm text-slate-600 max-w-xs mx-auto mb-6">
                            ${currentUserRole === 'admin' ? 'Add your first user to get started.' : 'No users to display.'}
                        </p>
                        ${currentUserRole === 'admin' ? '<button onclick="openAddUserModal()" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-md hover:shadow-lg transition-all">Add User</button>' : ''}
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = '';

    users.forEach(user => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-slate-50 transition-all group border-b border-slate-200';

        // Role badge styling
        const roleBadge = user.role === 'admin'
            ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center shadow-sm bg-emerald-100 text-emerald-800"><span class="size-1.5 rounded-full bg-emerald-500 mr-1.5"></span> Admin</span>'
            : '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center shadow-sm bg-blue-100 text-blue-800"><span class="size-1.5 rounded-full bg-blue-500 mr-1.5"></span> User</span>';

        row.innerHTML = `
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="size-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
                        ${getInitials(user.name)}
                    </div>
                    <span class="text-sm font-semibold text-slate-800">${escapeHtml(user.name)}</span>
                </div>
            </td>
            <td class="px-6 py-4 text-sm text-slate-600 font-medium">${escapeHtml(user.email)}</td>
            <td class="px-6 py-4">${roleBadge}</td>
            <td class="px-6 py-4 text-right">
                ${currentUserRole === 'admin' ? `
                    <button onclick="handleUserActions(event, ${user.id})" class="p-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-200 transition-all active:scale-90">
                        <span class="material-symbols-outlined text-[20px]">more_horiz</span>
                    </button>
                ` : '<span class="text-xs text-slate-400">—</span>'}
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Filter users (search)
function filterUsers() {
    const searchInput = document.getElementById('userSearchInput');
    if (!searchInput) return;

    const query = searchInput.value.toLowerCase().trim();

    if (!query) {
        renderUsersTable();
        return;
    }

    const filtered = allUsers.filter(user =>
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query)
    );

    renderUsersTable(filtered);
}

// Handle user actions dropdown
let activeUserId = null;

function handleUserActions(event, userId) {
    event.stopPropagation();
    activeUserId = userId;

    // Remove existing dropdown
    const existing = document.getElementById('userActionDropdown');
    if (existing) existing.remove();

    // Create dropdown
    const dropdown = document.createElement('div');
    dropdown.id = 'userActionDropdown';
    dropdown.className = 'fixed bg-white border border-slate-300 rounded-xl shadow-xl z-[300] py-2 min-w-[160px]';
    dropdown.innerHTML = `
        <div class="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Actions</div>
        <button onclick="openEditUserModalForUser(${userId})" class="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100 transition-colors flex items-center gap-3 text-slate-700 font-medium">
            <span class="material-symbols-outlined text-[18px] text-blue-600">edit</span> Edit
        </button>
        <button onclick="openDeleteUserModalForUser(${userId})" class="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 transition-colors flex items-center gap-3 text-red-600 font-medium">
            <span class="material-symbols-outlined text-[18px]">delete</span> Delete
        </button>
    `;

    document.body.appendChild(dropdown);

    // Position dropdown
    const rect = event.currentTarget.getBoundingClientRect();
    dropdown.style.top = `${rect.bottom + 4}px`;
    dropdown.style.left = `${rect.right - dropdown.offsetWidth}px`;

    // Close on outside click
    setTimeout(() => {
        document.addEventListener('click', closeUserActionDropdown);
    }, 0);
}

function closeUserActionDropdown() {
    const dropdown = document.getElementById('userActionDropdown');
    if (dropdown) dropdown.remove();
    document.removeEventListener('click', closeUserActionDropdown);
}

// Modal functions
function openAddUserModal() {
    document.getElementById('addUserModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeAddUserModal() {
    document.getElementById('addUserModal').classList.add('hidden');
    document.body.style.overflow = 'auto';
    document.getElementById('addUserForm').reset();
}

function openEditUserModalForUser(userId) {
    closeUserActionDropdown();
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;

    document.getElementById('editUserId').value = user.id;
    document.getElementById('editUserName').value = user.name;
    document.getElementById('editUserEmail').value = user.email;
    document.getElementById('editUserRole').value = user.role;

    document.getElementById('editUserModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeEditUserModal() {
    document.getElementById('editUserModal').classList.add('hidden');
    document.body.style.overflow = 'auto';
    document.getElementById('editUserForm').reset();
}

function openDeleteUserModalForUser(userId) {
    closeUserActionDropdown();
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;

    userToDelete = user;
    document.getElementById('deleteUserName').textContent = user.name;
    document.getElementById('deleteUserModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeDeleteUserModal() {
    document.getElementById('deleteUserModal').classList.add('hidden');
    document.body.style.overflow = 'auto';
    userToDelete = null;
}

// Form handlers
async function handleAddUser(event) {
    event.preventDefault();
    const submitBtn = document.getElementById('addUserSubmitBtn');
    const originalHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> Creating...';

    try {
        const name = document.getElementById('newUserName').value.trim();
        const email = document.getElementById('newUserEmail').value.trim();
        const password = document.getElementById('newUserPassword').value;
        const role = document.getElementById('newUserRole').value;

        await AdminAPI.createUser({ name, email, password, role });

        closeAddUserModal();
        if (typeof showToast === 'function') showToast('User created successfully!');
        fetchAndRenderUsers();
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message || 'Failed to create user', 'error');
        else alert(err.message || 'Failed to create user');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
    }
}

async function handleEditUser(event) {
    event.preventDefault();
    const submitBtn = document.getElementById('editUserSubmitBtn');
    const originalHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        const id = parseInt(document.getElementById('editUserId').value, 10);
        const name = document.getElementById('editUserName').value.trim();
        const email = document.getElementById('editUserEmail').value.trim();
        const role = document.getElementById('editUserRole').value;

        await AdminAPI.updateUser(id, { name, email, role });

        closeEditUserModal();
        if (typeof showToast === 'function') showToast('User updated successfully!');
        fetchAndRenderUsers();
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message || 'Failed to update user', 'error');
        else alert(err.message || 'Failed to update user');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
    }
}

async function confirmDeleteUser() {
    if (!userToDelete) return;

    const confirmBtn = document.getElementById('deleteUserConfirmBtn');
    const originalHtml = confirmBtn.innerHTML;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Deleting...';

    try {
        await AdminAPI.deleteUser(userToDelete.id);

        closeDeleteUserModal();
        if (typeof showToast === 'function') showToast('User deleted successfully!');
        fetchAndRenderUsers();
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message || 'Failed to delete user', 'error');
        else alert(err.message || 'Failed to delete user');
    } finally {
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = originalHtml;
    }
}

// Utility functions
function getInitials(name) {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Expose functions to window for inline handlers
window.openAddUserModal = openAddUserModal;
window.closeAddUserModal = closeAddUserModal;
window.closeEditUserModal = closeEditUserModal;
window.closeDeleteUserModal = closeDeleteUserModal;
window.handleAddUser = handleAddUser;
window.handleEditUser = handleEditUser;
window.confirmDeleteUser = confirmDeleteUser;
window.handleUserActions = handleUserActions;
window.openEditUserModalForUser = openEditUserModalForUser;
window.openDeleteUserModalForUser = openDeleteUserModalForUser;
window.filterUsers = filterUsers;
