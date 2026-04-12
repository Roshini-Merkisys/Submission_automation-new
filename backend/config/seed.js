/**
 * seed.js — Creates the default admin user and assigns the admin role.
 * Usage: node config/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const db = require('./db');

async function seed() {
    try {
        // 1. Hash password
        const hash = await bcrypt.hash('Admin@123', 10);

        // 2. Insert admin user (skip if already exists)
        const [result] = await db.query(
            `INSERT INTO users (name, email, password)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
            ['Admin User', 'admin@portal.com', hash]
        );
        const userId = result.insertId;

        // 3. Get admin role id
        const [roles] = await db.query(`SELECT id FROM roles WHERE name = 'admin' LIMIT 1`);
        if (roles.length === 0) {
            throw new Error("'admin' role not found — run schema.sql first.");
        }
        const roleId = roles[0].id;

        // 4. Assign admin role (skip if already assigned)
        await db.query(
            `INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`,
            [userId, roleId]
        );

        console.log('✅ Seed complete.');
        console.log('   Email:    admin@portal.com');
        console.log('   Password: Admin@123');
        console.log(`   Role:     admin (role_id=${roleId})`);
        process.exit(0);
    } catch (err) {
        console.error('❌ Seed failed:', err.message);
        process.exit(1);
    }
}

seed();
