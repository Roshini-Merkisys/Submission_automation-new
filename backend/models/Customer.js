'use strict';

/**
 * Customer model
 *
 * ENUM values match the existing DB schema and frontend:
 *   'Approve' | 'In progress' | 'Pending'
 *
 * is_deleted / is_active columns are added by migration
 * 20240101000008. If that migration hasn't run yet the columns
 * won't exist — the defaultScope is therefore kept optional and
 * the controller guards against missing columns gracefully.
 */
module.exports = (sequelize, DataTypes) => {
    const Customer = sequelize.define('Customer', {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            autoIncrement: true,
            primaryKey: true,
        },
        client_id: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
            references: { model: 'clients', key: 'id' },
        },
        customer_name: {
            type: DataTypes.STRING(150),
            allowNull: false,
            validate: { notEmpty: { msg: 'Customer name cannot be empty.' } },
        },
        po_number: {
            type: DataTypes.STRING(50),
            allowNull: true,
            defaultValue: 'PO-00000',
        },
        so_number: {
            type: DataTypes.STRING(50),
            allowNull: true,
            defaultValue: 'SO-00000',
        },
        document_count: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: false,
            defaultValue: 0,
            validate: { min: { args: [0], msg: 'Document count cannot be negative.' } },
        },
        status: {
            type: DataTypes.ENUM('Approve', 'In progress', 'Pending'),
            allowNull: false,
            defaultValue: 'Pending',
            validate: {
                isIn: {
                    args: [['Approve', 'In progress', 'Pending']],
                    msg: "Status must be 'Approve', 'In progress', or 'Pending'.",
                },
            },
        },
        is_active: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
        },
        is_deleted: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },
    }, {
        tableName: 'customers',
        timestamps: true,
        underscored: true,   // maps createdAt→created_at, updatedAt→updated_at
    });

    Customer.associate = (models) => {
        Customer.belongsTo(models.Client, {
            foreignKey: 'client_id',
            as: 'client',
            onDelete: 'CASCADE',
        });
    };

    return Customer;
};
