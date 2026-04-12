'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('customers', {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },
            customer_name: {
                type: Sequelize.STRING(150),
                allowNull: false,
            },
            po_number: {
                type: Sequelize.STRING(50),
                allowNull: true,
                defaultValue: 'PO-00000',
            },
            so_number: {
                type: Sequelize.STRING(50),
                allowNull: true,
                defaultValue: 'SO-00000',
            },
            document_count: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                defaultValue: 0,
            },
            status: {
                type: Sequelize.ENUM('Approve', 'In progress', 'Pending'),
                allowNull: false,
                defaultValue: 'Pending',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
            },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('customers');
        // Also drop the ENUM type artifact MySQL leaves behind
        await queryInterface.sequelize.query(
            "DROP TABLE IF EXISTS `customers`;"
        ).catch(() => { });
    },
};
