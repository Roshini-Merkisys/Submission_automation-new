'use strict';

const { Sequelize } = require('sequelize');
const config = require('../config/sequelize');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

const sequelize = new Sequelize(
    dbConfig.database,
    dbConfig.username,
    dbConfig.password,
    dbConfig
);

// Import models
const User = require('./User')(sequelize, Sequelize.DataTypes);
const Customer = require('./Customer')(sequelize, Sequelize.DataTypes);
const Client = require('./Client')(sequelize, Sequelize.DataTypes);
const Automation = require('./Automation')(sequelize, Sequelize.DataTypes);

const db = {
    sequelize,
    Sequelize,
    User,
    Customer,
    Client,
    Automation,
};

// Run associations if defined
Object.values(db).forEach(model => {
    if (model && typeof model.associate === 'function') {
        model.associate(db);
    }
});

module.exports = db;
