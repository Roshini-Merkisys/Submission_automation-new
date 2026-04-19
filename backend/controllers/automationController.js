const db = require('../config/db');
const xlsx = require('xlsx');

// Valid ENUM values — used to guard against invalid filter values
const VALID_STATUSES = new Set(['Automated', 'Pending', 'Failed']);

// GET /api/automations
const getAutomations = async (req, res) => {
    try {
        const {
            search = '',
            status = 'All',
            client = 'All',
            page = 1,
            limit = 10,
        } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.max(1, parseInt(limit, 10) || 10);
        const offset = (pageNum - 1) * limitNum;

        // ── Build WHERE clauses dynamically ──────────────────────────────────
        const whereClauses = [];
        const params = [];

        // Search across relevant text columns (client_name lives in customers table)
        if (search && search.trim()) {
            whereClauses.push(
                '(a.excel_id LIKE ? OR a.customer_document LIKE ? OR a.document_title LIKE ?)'
            );
            const like = `%${search.trim()}%`;
            params.push(like, like, like);
        }

        // Only apply status filter when a specific valid ENUM value is given
        if (status && status !== 'All' && VALID_STATUSES.has(status)) {
            whereClauses.push('a.status = ?');
            params.push(status);
        }

        // client filter maps to customers.customer_name (client_name was removed in schema refactor)
        if (client && client !== 'All') {
            whereClauses.push('c.customer_name = ?');
            params.push(client);
        }

        const whereSQL = whereClauses.length
            ? 'WHERE ' + whereClauses.join(' AND ')
            : '';

        const [countRows] = await db.query(
            `SELECT COUNT(*) AS total
             FROM automations a
             INNER JOIN customers c ON c.id = a.customer_id
             ${whereSQL}`,
            params
        );
        const total = countRows[0].total;

        // ── Fetch paginated rows ──────────────────────────────────────────────
        const [rows] = await db.query(
            `SELECT
                a.id,
                a.excel_id,
                a.customer_document,
                a.client_document,
                a.document_title,
                a.revision,
                a.status,
                a.createdAt AS created_at,
                a.updatedAt AS updated_at,
                c.customer_name
             FROM automations a
             INNER JOIN customers c ON c.id = a.customer_id
             ${whereSQL}
             ORDER BY a.createdAt DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNum, offset]
        );

        // ── Unique customer names for the client filter dropdown ──────────────
        const [clientNames] = await db.query(
            `SELECT DISTINCT c.customer_name
             FROM automations a
             INNER JOIN customers c ON c.id = a.customer_id
             WHERE c.customer_name IS NOT NULL
             ORDER BY c.customer_name`
        );

        return res.json({
            success: true,
            data: rows,
            clientNames: clientNames.map(r => r.customer_name),
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    } catch (err) {
        console.error('[Automations] getAutomations error:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to fetch automations.' });
    }
};

// PUT /api/automations/:id
const updateAutomation = async (req, res) => {
    const { id } = req.params;
    const { customer_document, client_document, document_title, revision, status } = req.body;

    try {
        const [existing] = await db.query('SELECT id, revision FROM automations WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Automation record not found.' });
        }

        // Build update fields — only include what was explicitly sent
        const fields = [];
        const values = [];

        if (customer_document !== undefined) { fields.push('customer_document = ?'); values.push(customer_document || null); }
        if (client_document !== undefined)   { fields.push('client_document = ?');   values.push(client_document || null); }
        if (document_title !== undefined)    { fields.push('document_title = ?');    values.push(document_title || null); }

        // Revision: if sent, use it directly (frontend handles null→1 / increment logic)
        if (revision !== undefined) {
            fields.push('revision = ?');
            values.push(revision || null);
        }

        // Status: only allow valid ENUM values; never accept arbitrary strings
        if (status !== undefined && VALID_STATUSES.has(status)) {
            fields.push('status = ?');
            values.push(status);
        }

        if (fields.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid fields to update.' });
        }

        values.push(id);
        await db.query(`UPDATE automations SET ${fields.join(', ')} WHERE id = ?`, values);

        const [updated] = await db.query(
            `SELECT a.*, c.customer_name FROM automations a
             LEFT JOIN customers c ON c.id = a.customer_id
             WHERE a.id = ?`, [id]
        );
        res.json({ success: true, message: 'Record updated successfully.', data: updated[0] });
    } catch (err) {
        console.error('Update automation error:', err);
        res.status(500).json({ success: false, message: 'Failed to update record.' });
    }
};

// DELETE /api/automations/:id
const deleteAutomation = async (req, res) => {
    const { id } = req.params;

    try {
        const [existing] = await db.query('SELECT id FROM automations WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Record not found.' });
        }

        await db.query('DELETE FROM automations WHERE id = ?', [id]);
        res.json({ success: true, message: 'Record deleted successfully.' });
    } catch (err) {
        console.error('Delete automation error:', err);
        res.status(500).json({ success: false, message: 'Failed to delete record.' });
    }
};

// POST /api/automations/upload  — Generic Excel import (not linked to a specific customer)
const uploadExcel = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    let connection;
    try {
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

        if (rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Excel file is empty.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        let inserted = 0;
        let skipped = 0;
        const errors = [];

        for (const row of rows) {
            const excelId = row['Excel ID'] || row['excel_id'] || row['ExcelID'];
            if (!excelId) {
                skipped++;
                errors.push('Skipped row: Missing unique Excel ID.');
                continue;
            }

            const clientName = row['Client Name'] || row['client_name'] || row['Name'] || '';
            const customerDoc = row['Customer Document'] || row['customer_document'] || '';
            const clientDoc = row['Client Document'] || row['client_document'] || '';
            const docTitle = row['Document Title'] || row['document_title'] || '';
            
            // Revisions come from excel or stay null until automated
            const revision = row['Revision'] || row['revision'] || null;
            const status = row['Status'] || row['status'] || 'Pending';

            const validStatuses = ['Automated', 'Pending', 'Failed'];
            const normalizedStatus = validStatuses.includes(status) ? status : 'Pending';

            // Check if record already exists to explicitly prevent duplication
            const [existing] = await connection.query('SELECT 1 FROM automations WHERE excel_id = ?', [String(excelId)]);
            if (existing.length > 0) {
                skipped++;
                continue; // Skip insertion if already exists based on explicit constraint
            }

            // Try to resolve customer_id from client name — skip row if unresolvable
            let customerId = null;
            if (clientName) {
                const [custRows] = await connection.query(
                    'SELECT id FROM customers WHERE customer_name = ? LIMIT 1',
                    [clientName]
                );
                if (custRows.length > 0) customerId = custRows[0].id;
            }

            if (!customerId) {
                skipped++;
                errors.push(`Row "${excelId}": Could not resolve customer — skipped.`);
                continue;
            }

            try {
                await connection.query(
                    `INSERT INTO automations (excel_id, customer_id, customer_document, client_document, document_title, revision, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [String(excelId), customerId, customerDoc, clientDoc, docTitle, revision, normalizedStatus]
                );
                inserted++;
            } catch (rowErr) {
                skipped++;
                errors.push(`Row with Excel ID "${excelId}": ${rowErr.message}`);
            }
        }

        await connection.commit();

        res.json({
            success: true,
            message: `Import complete. ${inserted} records processed, ${skipped} skipped.`,
            inserted,
            skipped,
            errors: errors.slice(0, 10)
        });    } catch (err) {
        if (connection) await connection.rollback();
        console.error('Excel upload error:', err);
        res.status(500).json({ success: false, message: 'Failed to process Excel file.' });
    } finally {
        if (connection) connection.release();
    }
};

// POST /api/automations/upload-for-customer/:customerId  — Upload linked to a specific customer
const uploadExcelForCustomer = async (req, res) => {
    const { customerId } = req.params;

    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    let connection;
    try {
        // Validate customer exists
        const [custRows] = await db.query('SELECT id, customer_name FROM customers WHERE id = ?', [customerId]);
        if (custRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Customer not found.' });
        }
        const customerName = custRows[0].customer_name;
        const customerDoc = custRows[0].po_number || '';

        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

        if (rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Excel file is empty.' });
        }

        // One record per file — use filename + customerId as stable unique key
        const fileName = req.file.originalname.replace(/\.[^/.]+$/, '').replace(/\s+/g, '-').toLowerCase();
        const excelId = `${fileName}_C${customerId}`;

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Check for duplicate
        const [existing] = await connection.query('SELECT 1 FROM automations WHERE excel_id = ?', [excelId]);
        if (existing.length > 0) {
            await connection.rollback();
            return res.json({
                success: false,
                message: 'File already processed — this file has already been uploaded for this customer.',
                inserted: 0,
                skipped: 1,
            });
        }

        // Use the file name (without extension) as the document title
        const docTitle = req.file.originalname.replace(/\.[^/.]+$/, '');

        await connection.query(
                    `INSERT INTO automations (excel_id, customer_id, customer_document, document_title, revision, status)
                     VALUES (?, ?, ?, ?, NULL, 'Pending')`,
                    [excelId, customerId, customerDoc, docTitle]
                );

        await connection.commit();

        res.json({
            success: true,
            message: `Upload complete for ${customerName}. Document tracked with status Pending.`,
            customerName,
            inserted: 1,
            skipped: 0,
        });
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('uploadExcelForCustomer error:', err);
        res.status(500).json({ success: false, message: 'Failed to process Excel file.' });
    } finally {
        if (connection) connection.release();
    }
};

module.exports = { getAutomations, updateAutomation, deleteAutomation, uploadExcel, uploadExcelForCustomer };
