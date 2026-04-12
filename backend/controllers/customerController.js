'use strict';

const { Customer, Client } = require('../models');
const { Op } = require('sequelize');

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

        // Build where clause
        const where = {};

        if (search.trim()) {
            where[Op.or] = [
                { customer_name: { [Op.like]: `%${search.trim()}%` } },
                { po_number: { [Op.like]: `%${search.trim()}%` } },
                { so_number: { [Op.like]: `%${search.trim()}%` } },
            ];
        }

        if (status && status !== 'All') {
            where.status = status;
        }

        // Exclude soft-deleted rows only if the column exists
        const tableDesc = await Customer.sequelize.getQueryInterface().describeTable('customers').catch(() => ({}));
        if (tableDesc.is_deleted) {
            where.is_deleted = false;
        }

        const { count, rows } = await Customer.findAndCountAll({
            where,
            include: [CLIENT_INCLUDE],
            order: [['createdAt', 'DESC']],
            limit: limitNum,
            offset,
            distinct: true,
        });

        return res.json({
            success: true,
            data: rows,
            pagination: {
                total: count,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(count / limitNum),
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
            client_name,   // optional: modal sends name string, we resolve to ID
            po_number,
            so_number,
            document_count,
            status,
        } = req.body;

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
