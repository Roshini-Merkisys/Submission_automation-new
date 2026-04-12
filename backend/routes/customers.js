'use strict';

const express = require('express');
const router = express.Router();

const {
    getAllCustomers,
    getCustomerById,
    createCustomer,
    updateCustomer,
    softDeleteCustomer,
} = require('../controllers/customerController');

const authMiddleware = require('../middleware/auth');
const { validateCustomer } = require('../middleware/validate');

// All customer routes require a valid JWT
router.use(authMiddleware);

router.get('/', getAllCustomers);
router.get('/:id', getCustomerById);
router.post('/', validateCustomer, createCustomer);
router.put('/:id', updateCustomer);
router.delete('/:id', softDeleteCustomer);

module.exports = router;
