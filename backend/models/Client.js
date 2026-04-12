'use strict';

module.exports = (sequelize, DataTypes) => {
    const Client = sequelize.define('Client', {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            autoIncrement: true,
            primaryKey: true,
        },
        client_name: {
            type: DataTypes.STRING(150),
            allowNull: false,
            validate: { notEmpty: { msg: 'Client name cannot be empty.' } },
        },
        phone: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        email: {
            type: DataTypes.STRING(150),
            allowNull: true,
            validate: { isEmail: { msg: 'Must be a valid email address.' } },
        },
        address: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    }, {
        tableName: 'clients',
        timestamps: true,
        underscored: true,   // maps createdAt→created_at, updatedAt→updated_at
    });

    Client.associate = (models) => {
        Client.hasMany(models.Customer, {
            foreignKey: 'client_id',
            as: 'customers',
        });
    };

    return Client;
};
