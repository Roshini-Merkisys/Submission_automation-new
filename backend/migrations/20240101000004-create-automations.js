'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('automations', {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },
            excel_id: {
                type: Sequelize.STRING(50),
                allowNull: false,
                unique: true,
            },
            client_name: {
                type: Sequelize.STRING(150),
                allowNull: true,
            },
            customer_document: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },
            client_document: {
                type: Sequelize.STRING(100),
                allowNull: true,
                defaultValue: 'WPC',
            },
            document_title: {
                type: Sequelize.STRING(255),
                allowNull: true,
            },
            revision: {
                type: Sequelize.STRING(50),
                allowNull: true,
            },
            status: {
                type: Sequelize.ENUM('Automated', 'Pending', 'Failed'),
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
        await queryInterface.dropTable('automations');
    },
};
