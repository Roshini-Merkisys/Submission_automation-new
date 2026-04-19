'use strict';

const { Customer, Client } = require('../models');
const { Op } = require('sequelize');
const db = require('../config/db');

// ── Shared include for client association ─────────────────────────────────────
const CLIENT_INCLUDE = {
    model: Client,
    as: 'client',
    attributes: ['id', 'client_name'],
    required: false,
};

// ── GET /api/customers ────────────────────────────────────────────────────────
const getAllCustomers = async (req, res) => {
    try {
        const {
            search = '',
            status = 'All',
            page = 1,
            limit = 10,
        } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
        const offset = (pageNum - 1) * limitNum;

        const whereClauses = ['c.is_deleted = 0'];
        const params = [];

        if (search.trim()) {
            whereClauses.push('(c.customer_name LIKE ? OR c.po_number LIKE ? OR c.so_number LIKE ?)');
            const like = `%${search.trim()}%`;
            params.push(like, like, like);
        }

        if (status && status !== 'All') {
            whereClauses.push('c.status = ?');
            params.push(status);
        }

        const whereSQL = 'WHERE ' + whereClauses.join(' AND ');

        const [[{ total }]] = await db.query(
            `SELECT COUNT(*) AS total FROM customers c ${whereSQL}`, params
        );

        const [rows] = await db.query(
            `SELECT
                c.id, c.customer_name, c.po_number, c.so_number,
                c.status, c.is_active, c.createdAt, c.updatedAt,
                cl.id AS client_id, cl.client_name,
                (SELECT COUNT(*) FROM automations a WHERE a.customer_id = c.id) AS document_count
             FROM customers c
             LEFT JOIN clients cl ON cl.id = c.client_id
             ${whereSQL}
             ORDER BY c.createdAt DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNum, offset]
        );

        // Shape to match what frontend expects
        const data = rows.map(r => ({
            id: r.id,
            customer_name: r.customer_name,
            po_number: r.po_number,
            so_number: r.so_number,
            document_count: r.document_count,
            status: r.status,
            is_active: r.is_active,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
            client: r.client_id ? { id: r.client_id, client_name: r.client_name } : null,
        }));

        return res.json({
            success: true,
            data,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    } catch (err) {
        console.error('[getAllCustomers]', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch customers.' });
    }
};

// ── GET /api/customers/:id ────────────────────────────────────────────────────
const getCustomerById = async (req, res) => {
    try {
        const customer = await Customer.findOne({
            where: { id: req.params.id },
            include: [CLIENT_INCLUDE],
        });

        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found.' });
        }

        return res.json({ success: true, data: customer });
    } catch (err) {
        console.error('[getCustomerById]', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch customer.' });
    }
};

// ── POST /api/customers ───────────────────────────────────────────────────────
const createCustomer = async (req, res) => {
    console.log('[createCustomer] Incoming body:', req.body);
    try {
        const {
            customer_name,
            client_id,
            client_name,
            po_number,
            so_number,
            document_count,
            status,
        } = req.body;

        if (!customer_name || !customer_name.trim()) {
            return res.status(400).json({ success: false, message: 'Customer name is required.' });
        }

        // Prevent duplicate customer names
        const existing = await Customer.findOne({ where: { customer_name: customer_name.trim() } });
        if (existing) {
            return res.status(409).json({ success: false, message: `Customer "${customer_name.trim()}" already exists.` });
        }

        let resolvedClientId = null;

        // Priority 1: explicit numeric client_id
        if (client_id !== undefined && client_id !== null && client_id !== '') {
            const clientExists = await Client.findByPk(client_id);
            if (!clientExists) {
                return res.status(400).json({ success: false, message: 'client_id does not reference a valid client.' });
            }
            resolvedClientId = client_id;
        }
        // Priority 2: client_name string — look up by name
        else if (client_name && client_name.trim() !== '') {
            const found = await Client.findOne({ where: { client_name: client_name.trim() } });
            resolvedClientId = found ? found.id : null;
        }

        const customer = await Customer.create({
            customer_name: customer_name.trim(),
            client_id: resolvedClientId,
            po_number: po_number || 'PO-00000',
            so_number: so_number || 'SO-00000',
            document_count: parseInt(document_count, 10) || 0,
            status: status || 'Pending',
        });

        const result = await Customer.findByPk(customer.id, { include: [CLIENT_INCLUDE] });

        return res.status(201).json({
            success: true,
            message: 'Customer created successfully.',
            data: result,
        });
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            const messages = err.errors.map(e => e.message);
            return res.status(400).json({ success: false, message: messages.join(', ') });
        }
        console.error('[createCustomer]', err);
        return res.status(500).json({ success: false, message: 'Failed to create customer.' });
    }
};

// ── PUT /api/customers/:id ────────────────────────────────────────────────────
const updateCustomer = async (req, res) => {
    try {
        const customer = await Customer.findByPk(req.params.id);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found.' });
        }

        const {
            customer_name,
            client_id,
            po_number,
            so_number,
            document_count,
            status,
            is_active,
        } = req.body;

        // Validate client_id if being changed
        if (client_id !== undefined && client_id !== null) {
            const clientExists = await Client.findByPk(client_id);
            if (!clientExists) {
                return res.status(400).json({ success: false, message: 'client_id does not reference a valid client.' });
            }
        }

        // Only update fields that were explicitly sent
        const updates = {};
        if (customer_name !== undefined) updates.customer_name = customer_name.trim();
        if (client_id !== undefined) updates.client_id = client_id;
        if (po_number !== undefined) updates.po_number = po_number;
        if (so_number !== undefined) updates.so_number = so_number;
        if (document_count !== undefined) updates.document_count = parseInt(document_count, 10);
        if (status !== undefined) updates.status = status;
        if (is_active !== undefined) updates.is_active = is_active;

        await customer.update(updates);

        const result = await Customer.findByPk(customer.id, { include: [CLIENT_INCLUDE] });

        return res.json({
            success: true,
            message: 'Customer updated successfully.',
            data: result,
        });
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            const messages = err.errors.map(e => e.message);
            return res.status(400).json({ success: false, message: messages.join(', ') });
        }
        console.error('[updateCustomer]', err);
        return res.status(500).json({ success: false, message: 'Failed to update customer.' });
    }
};

// ── DELETE /api/customers/:id  (soft delete) ──────────────────────────────────
const softDeleteCustomer = async (req, res) => {
    try {
        const customer = await Customer.findOne({ where: { id: req.params.id } });
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found.' });
        }

        // Check if is_deleted column exists before trying to use it
        const tableDesc = await Customer.sequelize.getQueryInterface().describeTable('customers').catch(() => ({}));
        if (tableDesc.is_deleted) {
            await customer.update({ is_deleted: true, is_active: false });
        } else {
            // Fallback: hard delete if soft-delete columns don't exist yet
            await customer.destroy();
        }

        return res.json({ success: true, message: 'Customer deleted successfully.' });
    } catch (err) {
        console.error('[softDeleteCustomer]', err);
        return res.status(500).json({ success: false, message: 'Failed to delete customer.' });
    }
};

module.exports = {
    getAllCustomers,
    getCustomerById,
    createCustomer,
    updateCustomer,
    softDeleteCustomer,
    // Legacy alias so existing imports don't break
    getCustomers: getAllCustomers,
    deleteCustomer: softDeleteCustomer,
};
