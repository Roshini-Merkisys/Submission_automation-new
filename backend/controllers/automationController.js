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

        // ── Count total matching rows ─────────────────────────────────────────
        const [countRows] = await db.query(
            `SELECT COUNT(*) AS total
             FROM automations a
             LEFT JOIN customers c ON c.id = a.customer_id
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
                a.created_at,
                a.updated_at,
                c.customer_name
             FROM automations a
             LEFT JOIN customers c ON c.id = a.customer_id
             ${whereSQL}
             ORDER BY a.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNum, offset]
        );

        // ── Unique customer names for the client filter dropdown ──────────────
        const [clientNames] = await db.query(
            `SELECT DISTINCT c.customer_name
             FROM automations a
             JOIN customers c ON c.id = a.customer_id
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
    const { client_name, customer_document, client_document, document_title, revision, status } = req.body;

    try {
        const [existing] = await db.query('SELECT id FROM automations WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Automation record not found.' });
        }

        await db.query(
            `UPDATE automations SET
        client_name = COALESCE(?, client_name),
        customer_document = COALESCE(?, customer_document),
        client_document = COALESCE(?, client_document),
        document_title = COALESCE(?, document_title),
        revision = COALESCE(?, revision),
        status = COALESCE(?, status)
       WHERE id = ?`,
            [client_name || null, customer_document || null, client_document || null,
            document_title || null, revision || null, status || null, id]
        );

        const [updated] = await db.query('SELECT * FROM automations WHERE id = ?', [id]);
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

// POST /api/automations/upload  — Excel import
const uploadExcel = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    try {
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

        if (rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Excel file is empty.' });
        }

        let inserted = 0;
        let skipped = 0;
        const errors = [];

        for (const row of rows) {
            // Support flexible column names (case-insensitive)
            const excelId = row['Excel ID'] || row['excel_id'] || row['ExcelID'] || `EXL-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
            const clientName = row['Client Name'] || row['client_name'] || row['Name'] || '';
            const customerDoc = row['Customer Document'] || row['customer_document'] || '';
            const clientDoc = row['Client Document'] || row['client_document'] || 'WPC';
            const docTitle = row['Document Title'] || row['document_title'] || '';
            const revision = row['Revision'] || row['revision'] || 'Revision 0';
            const status = row['Status'] || row['status'] || 'Pending';

            // Validate status value
            const validStatuses = ['Automated', 'Pending', 'Failed'];
            const normalizedStatus = validStatuses.includes(status) ? status : 'Pending';

            try {
                await db.query(
                    `INSERT INTO automations (excel_id, client_name, customer_document, client_document, document_title, revision, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             client_name = VALUES(client_name),
             customer_document = VALUES(customer_document),
             document_title = VALUES(document_title),
             revision = VALUES(revision),
             status = VALUES(status)`,
                    [String(excelId), clientName, customerDoc, clientDoc, docTitle, revision, normalizedStatus]
                );
                inserted++;
            } catch (rowErr) {
                skipped++;
                errors.push(`Row with Excel ID "${excelId}": ${rowErr.message}`);
            }
        }

        res.json({
            success: true,
            message: `Import complete. ${inserted} records processed, ${skipped} skipped.`,
            inserted,
            skipped,
            errors: errors.slice(0, 10) // Return first 10 errors max
        });
    } catch (err) {
        console.error('Excel upload error:', err);
        res.status(500).json({ success: false, message: 'Failed to process Excel file.' });
    }
};

module.exports = { getAutomations, updateAutomation, deleteAutomation, uploadExcel };
