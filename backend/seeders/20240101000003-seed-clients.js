'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        const now = new Date();

        await queryInterface.bulkInsert('clients', [
            {
                client_name: 'GlobalTech Solutions',
                phone: '+1 212-555-0101',
                email: 'contact@globaltech.com',
                address: '123 Tech Avenue, New York, NY 10001, USA',
                createdAt: now,
                updatedAt: now,
            },
            {
                client_name: 'Acme Corporation',
                phone: '+1 310-555-0182',
                email: 'info@acmecorp.com',
                address: '456 Business Blvd, Los Angeles, CA 90001, USA',
                createdAt: now,
                updatedAt: now,
            },
            {
                client_name: 'Stark Industries',
                phone: '+1 646-555-0199',
                email: 'ops@starkindustries.com',
                address: '200 Park Avenue, New York, NY 10166, USA',
                createdAt: now,
                updatedAt: now,
            },
        ], {
            ignoreDuplicates: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('clients', {
            email: [
                'contact@globaltech.com',
                'info@acmecorp.com',
                'ops@starkindustries.com',
            ],
        });
    },
};
