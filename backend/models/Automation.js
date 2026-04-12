'use strict';

module.exports = (sequelize, DataTypes) => {
    const Automation = sequelize.define('Automation', {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            autoIncrement: true,
            primaryKey: true,
        },
        excel_id: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true,
        },
        client_name: {
            type: DataTypes.STRING(150),
            allowNull: true,
        },
        customer_document: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        client_document: {
            type: DataTypes.STRING(100),
            allowNull: true,
            defaultValue: 'WPC',
        },
        document_title: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        revision: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        status: {
            type: DataTypes.ENUM('Automated', 'Pending', 'Failed'),
            allowNull: false,
            defaultValue: 'Pending',
        },
    }, {
        tableName: 'automations',
        timestamps: true,
    });

    Automation.associate = (models) => {
        // Future associations go here
    };

    return Automation;
};
