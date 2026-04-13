const db = require('../config/db');

// GET /api/admin/users
const getAllUsers = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT u.id, u.name, u.email,
                    COALESCE(r.name, 'user') AS role,
                    u.created_at
             FROM users u
             LEFT JOIN user_roles ur ON ur.user_id = u.id
             LEFT JOIN roles r       ON r.id = ur.role_id
             ORDER BY u.created_at DESC`
        );
        res.json({ success: true, data: rows, total: rows.length });
    } catch (err) {
        console.error('[Admin] getAllUsers error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch users.' });
    }
};

// PUT /api/admin/users/:id/role
const updateUserRole = async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!['admin', 'user'].includes(role)) {
        return res.status(400).json({ success: false, message: "Role must be 'admin' or 'user'." });
    }
    if (parseInt(id, 10) === req.user.id && role === 'user') {
        return res.status(400).json({ success: false, message: 'You cannot remove your own admin role.' });
    }

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        const [roleRows] = await db.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [role]);
        if (roleRows.length === 0) {
            return res.status(400).json({ success: false, message: `Role '${role}' not found.` });
        }

        await db.query('DELETE FROM user_roles WHERE user_id = ?', [id]);
        await db.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [id, roleRows[0].id]);

        res.json({ success: true, message: `User role updated to '${role}'.` });
    } catch (err) {
        console.error('[Admin] updateUserRole error:', err);
        res.status(500).json({ success: false, message: 'Failed to update role.' });
    }
};

// DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
    const { id } = req.params;

    if (parseInt(id, 10) === req.user.id) {
        return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        await db.query('DELETE FROM users WHERE id = ?', [id]);
        res.json({ success: true, message: 'User deleted.' });
    } catch (err) {
        console.error('[Admin] deleteUser error:', err);
        res.status(500).json({ success: false, message: 'Failed to delete user.' });
    }
};

// GET /api/admin/customers
const getAllCustomers = async (req, res) => {
    try {
        const { search = '', status = 'All', page = 1, limit = 10 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const where = [];
        const params = [];

        if (search) {
            where.push('(c.customer_name LIKE ? OR c.po_number LIKE ? OR c.so_number LIKE ?)');
            const like = `%${search}%`;
            params.push(like, like, like);
        }
        if (status && status !== 'All') {
            where.push('c.status = ?');
            params.push(status);
        }

        const whereSQL = where.length ? 'WHERE ' + where.join(' AND ') : '';

        const [countRows] = await db.query(
            `SELECT COUNT(*) as total FROM customers c ${whereSQL}`, params
        );
        const total = countRows[0].total;

        const [rows] = await db.query(
            `SELECT c.*, cl.client_name
             FROM customers c
             LEFT JOIN clients cl ON cl.id = c.client_id
             ${whereSQL}
             ORDER BY c.created_at DESC LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), offset]
        );

        res.json({
            success: true,
            data: rows,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        console.error('[Admin] getAllCustomers error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch customers.' });
    }
};

// GET /api/admin/stats
const getStats = async (req, res) => {
    try {
        const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) as totalUsers FROM users');
        const [[{ totalCustomers }]] = await db.query('SELECT COUNT(*) as totalCustomers FROM customers');
        const [[{ totalClients }]] = await db.query('SELECT COUNT(*) as totalClients FROM clients');
        const [[{ totalAuto }]] = await db.query('SELECT COUNT(*) as totalAuto FROM automations');

        res.json({
            success: true,
            stats: { totalUsers, totalCustomers, totalClients, totalAutomations: totalAuto },
        });
    } catch (err) {
        console.error('[Admin] getStats error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch stats.' });
    }
};

// POST /api/admin/create-user
const createUser = async (req, res) => {
    const bcrypt = require('bcryptjs');
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
        return res.status(400).json({ success: false, message: 'Name, email, password, and role are required.' });
    }
    if (!['admin', 'user'].includes(role)) {
        return res.status(400).json({ success: false, message: "Role must be 'admin' or 'user'." });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email format.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
        if (existing.length > 0) {
            return res.status(409).json({ success: false, message: 'Email already registered.' });
        }

        const hash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name.trim(), email.toLowerCase(), hash]
        );
        const userId = result.insertId;

        const [roleRow] = await db.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [role]);
        if (roleRow.length > 0) {
            await db.query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [userId, roleRow[0].id]);
        }

        res.status(201).json({
            success: true,
            message: `User '${name}' created successfully.`,
            user: { id: userId, name: name.trim(), email: email.toLowerCase(), role },
        });
    } catch (err) {
        console.error('[Admin] createUser error:', err);
        res.status(500).json({ success: false, message: 'Failed to create user.' });
    }
};

// PUT /api/admin/users/:id
const updateUser = async (req, res) => {
    const { id } = req.params;
    const { name, email, role } = req.body;

    if (!name || !email || !role) {
        return res.status(400).json({ success: false, message: 'Name, email, and role are required.' });
    }
    if (!['admin', 'user'].includes(role)) {
        return res.status(400).json({ success: false, message: "Role must be 'admin' or 'user'." });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email format.' });
    }

    try {
        const [existing] = await db.query('SELECT id, email FROM users WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        // Check if email is taken by another user
        if (existing[0].email !== email.toLowerCase()) {
            const [emailCheck] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email.toLowerCase(), id]);
            if (emailCheck.length > 0) {
                return res.status(409).json({ success: false, message: 'Email already in use by another user.' });
            }
        }

        // Update user basic info
        await db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [name.trim(), email.toLowerCase(), id]
        );

        // Update role
        const [roleRow] = await db.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [role]);
        if (roleRow.length > 0) {
            await db.query('DELETE FROM user_roles WHERE user_id = ?', [id]);
            await db.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [id, roleRow[0].id]);
        }

        res.json({
            success: true,
            message: 'User updated successfully.',
            user: { id: parseInt(id, 10), name: name.trim(), email: email.toLowerCase(), role },
        });
    } catch (err) {
        console.error('[Admin] updateUser error:', err);
        res.status(500).json({ success: false, message: 'Failed to update user.' });
    }
};

module.exports = { getAllUsers, updateUserRole, deleteUser, getAllCustomers, getStats, createUser, updateUser };
