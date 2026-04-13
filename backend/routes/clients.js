const express = require('express');
const router = express.Router();
const { getClients, createClient, updateClient, deleteClient } = require('../controllers/clientController');
const authMiddleware = require('../middleware/auth');
const { validateClient } = require('../middleware/validate');

router.use(authMiddleware);

router.get('/', getClients);
router.post('/', validateClient, createClient);
router.put('/:id', validateClient, updateClient);
router.delete('/:id', deleteClient);

module.exports = router;
