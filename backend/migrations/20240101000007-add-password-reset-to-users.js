'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const cols = await queryInterface.describeTable('users');

        if (!cols.reset_token) {
            await queryInterface.addColumn('users', 'reset_token', {
                type: Sequelize.STRING(255),
                allowNull: true,
                after: 'password',
            });
        }

        if (!cols.reset_token_expiry) {
            await queryInterface.addColumn('users', 'reset_token_expiry', {
                type: Sequelize.DATE,
                allowNull: true,
                after: 'reset_token',
            });
        }
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('users', 'reset_token_expiry').catch(() => { });
        await queryInterface.removeColumn('users', 'reset_token').catch(() => { });
    },
};
