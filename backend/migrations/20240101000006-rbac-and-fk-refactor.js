'use strict';

/**
 * Migration: RBAC refactor + FK relationships
 * - Removes users.role ENUM column
 * - Creates roles, permissions, user_roles, role_permissions tables
 * - Adds client_id FK to customers
 * - Adds customer_id FK to automations
 * - Removes denormalised client_name from automations
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        // 1. Create roles
        await queryInterface.createTable('roles', {
            id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING(50), allowNull: false, unique: true },
            created_at: { type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        });

        // 2. Create permissions
        await queryInterface.createTable('permissions', {
            id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING(100), allowNull: false, unique: true },
            created_at: { type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        });

        // 3. Create user_roles junction
        await queryInterface.createTable('user_roles', {
            id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
            user_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE' },
            role_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, references: { model: 'roles', key: 'id' }, onDelete: 'CASCADE' },
        });
        await queryInterface.addIndex('user_roles', ['user_id', 'role_id'], { unique: true });

        // 4. Create role_permissions junction
        await queryInterface.createTable('role_permissions', {
            id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
            role_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, references: { model: 'roles', key: 'id' }, onDelete: 'CASCADE' },
            permission_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, references: { model: 'permissions', key: 'id' }, onDelete: 'CASCADE' },
        });
        await queryInterface.addIndex('role_permissions', ['role_id', 'permission_id'], { unique: true });

        // 5. Seed roles
        await queryInterface.bulkInsert('roles', [
            { name: 'admin' },
            { name: 'user' },
        ], { ignoreDuplicates: true });

        // 6. Seed permissions
        const perms = [
            'view_customers', 'create_customers', 'edit_customers', 'delete_customers',
            'view_clients', 'create_clients', 'delete_clients',
            'view_automations', 'upload_excel', 'manage_users',
        ];
        await queryInterface.bulkInsert('permissions',
            perms.map(name => ({ name })),
            { ignoreDuplicates: true }
        );

        // 7. Migrate existing users.role → user_roles
        await queryInterface.sequelize.query(`
            INSERT IGNORE INTO user_roles (user_id, role_id)
            SELECT u.id, r.id
            FROM users u
            JOIN roles r ON r.name = u.role
        `);

        // 8. Remove old role column from users
        const cols = await queryInterface.describeTable('users');
        if (cols.role) {
            await queryInterface.removeColumn('users', 'role');
        }

        // 9. Add client_id FK to customers (nullable for existing rows)
        const custCols = await queryInterface.describeTable('customers');
        if (!custCols.client_id) {
            await queryInterface.addColumn('customers', 'client_id', {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                after: 'id',
                references: { model: 'clients', key: 'id' },
                onDelete: 'RESTRICT',
                onUpdate: 'CASCADE',
            });
        }

        // 10. Add customer_id FK to automations
        const autoCols = await queryInterface.describeTable('automations');
        if (!autoCols.customer_id) {
            await queryInterface.addColumn('automations', 'customer_id', {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                after: 'id',
                references: { model: 'customers', key: 'id' },
                onDelete: 'RESTRICT',
                onUpdate: 'CASCADE',
            });
        }

        // 11. Remove denormalised client_name from automations
        if (autoCols.client_name) {
            await queryInterface.removeColumn('automations', 'client_name');
        }
    },

    async down(queryInterface) {
        // Reverse in opposite order
        await queryInterface.addColumn('automations', 'client_name', { type: 'VARCHAR(150)', allowNull: true });
        await queryInterface.removeColumn('automations', 'customer_id').catch(() => { });
        await queryInterface.removeColumn('customers', 'client_id').catch(() => { });
        await queryInterface.addColumn('users', 'role', {
            type: "ENUM('admin','user')", allowNull: false, defaultValue: 'user',
        });
        await queryInterface.dropTable('role_permissions');
        await queryInterface.dropTable('user_roles');
        await queryInterface.dropTable('permissions');
        await queryInterface.dropTable('roles');
    },
};
