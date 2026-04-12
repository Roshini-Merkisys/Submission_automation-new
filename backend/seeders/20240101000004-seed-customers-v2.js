'use strict';

/**
 * Seeder: customers (v2)
 * Links customers to existing clients via client_id.
 * Uses the new ENUM values: 'pending' | 'in_progress' | 'completed'
 */
module.exports = {
    async up(queryInterface) {
        // Fetch existing client IDs so we can link correctly
        const clients = await queryInterface.sequelize.query(
            'SELECT id, client_name FROM clients ORDER BY id ASC LIMIT 5',
            { type: queryInterface.sequelize.QueryTypes.SELECT }
        );

        if (clients.length === 0) {
            console.warn('⚠️  No clients found — run client seeder first. Skipping customer seed.');
            return;
        }

        // Map by position (falls back to first client if fewer than expected)
        const c = (idx) => clients[Math.min(idx, clients.length - 1)].id;

        const now = new Date();

        await queryInterface.bulkInsert('customers', [
            {
                client_id: c(0),
                customer_name: 'Aakash Leo',
                po_number: 'PO-1023',
                so_number: 'SO-2023',
                document_count: 3,
                status: 'Approve',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(0),
                customer_name: 'John Carter',
                po_number: 'PO-1024',
                so_number: 'SO-2024',
                document_count: 1,
                status: 'Pending',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(1),
                customer_name: 'Sarah Lee',
                po_number: 'PO-1025',
                so_number: 'SO-2025',
                document_count: 2,
                status: 'In progress',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(1),
                customer_name: 'David Miller',
                po_number: 'PO-1026',
                so_number: 'SO-2026',
                document_count: 0,
                status: 'Pending',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(2),
                customer_name: 'Emily Watson',
                po_number: 'PO-1027',
                so_number: 'SO-2027',
                document_count: 4,
                status: 'Approve',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(2),
                customer_name: 'Michael Torres',
                po_number: 'PO-1028',
                so_number: 'SO-2028',
                document_count: 2,
                status: 'In progress',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(0),
                customer_name: 'Priya Sharma',
                po_number: 'PO-1029',
                so_number: 'SO-2029',
                document_count: 5,
                status: 'Pending',
                is_active: true,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
            {
                client_id: c(1),
                customer_name: 'Lucas Nguyen',
                po_number: 'PO-1030',
                so_number: 'SO-2030',
                document_count: 1,
                status: 'Approve',
                is_active: false,
                is_deleted: false,
                createdAt: now,
                updatedAt: now,
            },
        ], { ignoreDuplicates: true });
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('customers', {
            po_number: [
                'PO-1023', 'PO-1024', 'PO-1025', 'PO-1026',
                'PO-1027', 'PO-1028', 'PO-1029', 'PO-1030',
            ],
        });
    },
};
