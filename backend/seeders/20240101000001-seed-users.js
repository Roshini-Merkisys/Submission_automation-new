'use strict';

const bcrypt = require('bcryptjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        const hash = await bcrypt.hash('Admin@123', 10);

        await queryInterface.bulkInsert('users', [
            {
                name: 'Admin User',
                email: 'admin@portal.com',
                password: hash,
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        ], {
            ignoreDuplicates: true,   // safe to re-run
        });
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('users', { email: 'admin@portal.com' });
    },
};
