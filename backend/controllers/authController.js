const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// ── helpers ───────────────────────────────────────────────────────────────────
const signToken = (user) =>
    jwt.sign(
        { id: user.id, email: user.email, name: user.name, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

const safeUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

async function getUserRole(userId) {
    const [rows] = await db.query(
        `SELECT r.name
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = ?
         ORDER BY r.id ASC LIMIT 1`,
        [userId]
    );
    return rows.length > 0 ? rows[0].name : 'user';
}

// ── POST /api/auth/register ───────────────────────────────────────────────────
const register = async (req, res) => {
    const { name, email, password } = req.body;

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(409).json({ success: false, message: 'Email already registered.' });
        }

        const hash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, hash]
        );
        const userId = result.insertId;

        const [roleRow] = await db.query(`SELECT id FROM roles WHERE name = 'user' LIMIT 1`);
        if (roleRow.length > 0) {
            await db.query(
                'INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)',
                [userId, roleRow[0].id]
            );
        }

        const role = 'user';
        const token = signToken({ id: userId, name, email, role });

        return res.status(201).json({
            success: true,
            message: 'Account created successfully.',
            token,
            user: safeUser({ id: userId, name, email, role }),
        });
    } catch (err) {
        console.error('[Auth] Register error:', err.message);
        return res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
    }
};

// ── POST /api/auth/login ──────────────────────────────────────────────────────
const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const [rows] = await db.query(
            'SELECT id, name, email, password FROM users WHERE email = ?',
            [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const role = await getUserRole(user.id);
        const token = signToken({ ...user, role });

        return res.json({
            success: true,
            message: 'Login successful.',
            token,
            user: safeUser({ ...user, role }),
        });
    } catch (err) {
        console.error('[Auth] Login error:', err.message);
        return res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
    }
};

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
const getMe = async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT id, name, email, created_at FROM users WHERE id = ?',
            [req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        const role = await getUserRole(req.user.id);
        return res.json({ success: true, user: { ...rows[0], role } });
    } catch (err) {
        console.error('[Auth] GetMe error:', err.message);
        return res.status(500).json({ success: false, message: 'Server error.' });
    }
};

// ── POST /api/auth/forgot-password ───────────────────────────────────────────
const forgotPassword = async (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    try {
        const [rows] = await db.query('SELECT id FROM users WHERE email = ?', [email]);

        // Always return success to prevent email enumeration
        if (rows.length === 0) {
            return res.json({
                success: true,
                message: 'If that email exists, a reset link has been sent.',
            });
        }

        const token = crypto.randomBytes(32).toString('hex');
        const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await db.query(
            'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
            [token, expiry, rows[0].id]
        );

        // In production: send via email service (nodemailer, SendGrid, etc.)
        // For now, log the reset link to the console
        const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:8000'}/reset-password.html?token=${token}`;
        console.log(`[Auth] Password reset link for ${email}:`);
        console.log(`       ${resetLink}`);

        return res.json({
            success: true,
            message: 'If that email exists, a reset link has been sent.',
        });
    } catch (err) {
        console.error('[Auth] ForgotPassword error:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to process request. Please try again.' });
    }
};

// ── POST /api/auth/reset-password/:token ─────────────────────────────────────
const resetPassword = async (req, res) => {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    try {
        const [rows] = await db.query(
            `SELECT id FROM users
             WHERE reset_token = ?
               AND reset_token_expiry > NOW()`,
            [token]
        );

        if (rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Reset link is invalid or has expired. Please request a new one.',
            });
        }

        const hash = await bcrypt.hash(password, 10);

        await db.query(
            `UPDATE users
             SET password = ?, reset_token = NULL, reset_token_expiry = NULL
             WHERE id = ?`,
            [hash, rows[0].id]
        );

        return res.json({ success: true, message: 'Password reset successfully. You can now log in.' });
    } catch (err) {
        console.error('[Auth] ResetPassword error:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to reset password. Please try again.' });
    }
};

module.exports = { register, login, getMe, forgotPassword, resetPassword };
