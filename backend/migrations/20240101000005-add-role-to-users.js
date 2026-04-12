'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('users', 'role', {
            type: Sequelize.ENUM('admin', 'user'),
            allowNull: false,
            defaultValue: 'user',
            after: 'password',   // place after password column
        });

        // Promote the seeded admin account immediately
        await queryInterface.sequelize.query(
            "UPDATE users SET role = 'admin' WHERE email = 'admin@portal.com'"
        );
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('users', 'role');
        // MySQL requires dropping the ENUM type manually
        await queryInterface.sequelize.query(
            "ALTER TABLE users DROP COLUMN IF EXISTS role"
        ).catch(() => { });
    },
};
