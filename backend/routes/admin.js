const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');
const {
    getAllUsers,
    updateUserRole,
    updateUser,
    deleteUser,
    getAllCustomers,
    getStats,
    createUser,
} = require('../controllers/adminController');

// Every admin route requires: valid JWT  AND  role === 'admin'
router.use(authMiddleware, adminMiddleware);

router.get('/users', getAllUsers);
router.post('/create-user', createUser);
router.put('/users/:id', updateUser);
router.put('/users/:id/role', updateUserRole);
router.delete('/users/:id', deleteUser);
router.get('/customers', getAllCustomers);
router.get('/stats', getStats);

module.exports = router;
