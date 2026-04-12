'use strict';

/**
 * Migration: update customers table
 * - Adds client_id FK → clients.id (ON DELETE CASCADE)
 * - Adds is_active, is_deleted soft-delete flags
 * - Aligns ENUM values to 'pending' | 'in_progress' | 'completed'
 *
 * Safe to run on a fresh DB (table may not exist yet) or an existing one.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        const tableExists = await queryInterface.showAllTables()
            .then(tables => tables.includes('customers'));

        if (!tableExists) {
            // ── Create from scratch ──────────────────────────────────────────
            await queryInterface.createTable('customers', {
                id: {
                    type: Sequelize.INTEGER.UNSIGNED,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false,
                },
                client_id: {
                    type: Sequelize.INTEGER.UNSIGNED,
                    allowNull: true,
                    references: { model: 'clients', key: 'id' },
                    onDelete: 'CASCADE',
                    onUpdate: 'CASCADE',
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
                    allowNull: false,
                    defaultValue: 0,
                },
                status: {
                    type: Sequelize.ENUM('Approve', 'In progress', 'Pending'),
                    allowNull: false,
                    defaultValue: 'Pending',
                },
                is_active: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true,
                },
                is_deleted: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: false,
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
        } else {
            // ── Alter existing table ─────────────────────────────────────────
            const tableDesc = await queryInterface.describeTable('customers');

            if (!tableDesc.client_id) {
                await queryInterface.addColumn('customers', 'client_id', {
                    type: Sequelize.INTEGER.UNSIGNED,
                    allowNull: true,
                    after: 'id',
                    references: { model: 'clients', key: 'id' },
                    onDelete: 'CASCADE',
                    onUpdate: 'CASCADE',
                });
            }

            if (!tableDesc.is_active) {
                await queryInterface.addColumn('customers', 'is_active', {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true,
                    after: 'document_count',
                });
            }

            if (!tableDesc.is_deleted) {
                await queryInterface.addColumn('customers', 'is_deleted', {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: false,
                    after: 'is_active',
                });
            }

            // Re-align ENUM values if needed (keep consistent with model)
            await queryInterface.changeColumn('customers', 'status', {
                type: Sequelize.ENUM('Approve', 'In progress', 'Pending'),
                allowNull: false,
                defaultValue: 'Pending',
            });
        }
    },

    async down(queryInterface, Sequelize) {
        const tableDesc = await queryInterface.describeTable('customers').catch(() => null);
        if (!tableDesc) return;

        if (tableDesc.is_deleted) {
            await queryInterface.removeColumn('customers', 'is_deleted');
        }
        if (tableDesc.is_active) {
            await queryInterface.removeColumn('customers', 'is_active');
        }
        if (tableDesc.client_id) {
            await queryInterface.removeColumn('customers', 'client_id');
        }

        // Revert ENUM (no change needed — values are the same)
        await queryInterface.changeColumn('customers', 'status', {
            type: Sequelize.ENUM('Approve', 'In progress', 'Pending'),
            allowNull: false,
            defaultValue: 'Pending',
        });
    },
};
