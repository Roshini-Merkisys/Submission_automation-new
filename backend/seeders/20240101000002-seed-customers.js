'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        const now = new Date();

        await queryInterface.bulkInsert('customers', [
            {
                customer_name: 'Aakash Leo',
                po_number: 'PO-1023',
                so_number: 'SO-2023',
                document_count: 3,
                status: 'Approve',
                createdAt: now,
                updatedAt: now,
            },
            {
                customer_name: 'John Carter',
                po_number: 'PO-1024',
                so_number: 'SO-2024',
                document_count: 1,
                status: 'Pending',
                createdAt: now,
                updatedAt: now,
            },
            {
                customer_name: 'Sarah Lee',
                po_number: 'PO-1025',
                so_number: 'SO-2025',
                document_count: 2,
                status: 'In progress',
                createdAt: now,
                updatedAt: now,
            },
            {
                customer_name: 'David Miller',
                po_number: 'PO-1026',
                so_number: 'SO-2026',
                document_count: 0,
                status: 'Pending',
                createdAt: now,
                updatedAt: now,
            },
            {
                customer_name: 'Emily Watson',
                po_number: 'PO-1027',
                so_number: 'SO-2027',
                document_count: 4,
                status: 'Approve',
                createdAt: now,
                updatedAt: now,
            },
        ], {
            ignoreDuplicates: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('customers', {
            po_number: ['PO-1023', 'PO-1024', 'PO-1025', 'PO-1026', 'PO-1027'],
        });
    },
};
