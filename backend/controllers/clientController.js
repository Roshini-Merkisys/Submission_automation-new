const db = require('../config/db');

// GET /api/clients
const getClients = async (req, res) => {
    try {
        const { search = '', page = 1, limit = 10 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        let where = '';
        let params = [];

        if (search) {
            where = 'WHERE client_name LIKE ? OR email LIKE ? OR phone LIKE ?';
            const like = `%${search}%`;
            params.push(like, like, like);
        }

        const [countRows] = await db.query(`SELECT COUNT(*) as total FROM clients ${where}`, params);
        const total = countRows[0].total;

        const [rows] = await db.query(
            `SELECT * FROM clients ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), offset]
        );

        res.json({
            success: true,
            data: rows,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (err) {
        console.error('Get clients error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch clients.' });
    }
};

// POST /api/clients
const createClient = async (req, res) => {
    const { client_name, phone, email, address } = req.body;

    try {
        const [result] = await db.query(
            'INSERT INTO clients (client_name, phone, email, address) VALUES (?, ?, ?, ?)',
            [client_name, phone, email, address]
        );

        const [newClient] = await db.query('SELECT * FROM clients WHERE id = ?', [result.insertId]);

        res.status(201).json({
            success: true,
            message: 'Client created successfully.',
            data: newClient[0]
        });
    } catch (err) {
        console.error('Create client error:', err);
        res.status(500).json({ success: false, message: 'Failed to create client.' });
    }
};

// DELETE /api/clients/:id
const deleteClient = async (req, res) => {
    const { id } = req.params;

    try {
        const [existing] = await db.query('SELECT id FROM clients WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Client not found.' });
        }

        await db.query('DELETE FROM clients WHERE id = ?', [id]);
        res.json({ success: true, message: 'Client deleted successfully.' });
    } catch (err) {
        console.error('Delete client error:', err);
        res.status(500).json({ success: false, message: 'Failed to delete client.' });
    }
};

// PUT /api/clients/:id
const updateClient = async (req, res) => {
    const { id } = req.params;
    const { client_name, phone, email, address } = req.body;

    try {
        const [existing] = await db.query('SELECT id FROM clients WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Client not found.' });
        }

        await db.query(
            'UPDATE clients SET client_name = ?, phone = ?, email = ?, address = ? WHERE id = ?',
            [client_name, phone, email, address, id]
        );

        const [updatedClient] = await db.query('SELECT * FROM clients WHERE id = ?', [id]);

        res.json({
            success: true,
            message: 'Client updated successfully.',
            data: updatedClient[0]
        });
    } catch (err) {
        console.error('Update client error:', err);
        res.status(500).json({ success: false, message: 'Failed to update client.' });
    }
};

module.exports = { getClients, createClient, updateClient, deleteClient };
