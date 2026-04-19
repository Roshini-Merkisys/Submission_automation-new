const express = require('express');
const router = express.Router();
const multer = require('multer');
const { getAutomations, updateAutomation, deleteAutomation, uploadExcel, uploadExcelForCustomer } = require('../controllers/automationController');
const authMiddleware = require('../middleware/auth');

// Store file in memory (buffer) — no disk writes needed
const storage = multer.memoryStorage();
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
    fileFilter: (req, file, cb) => {
        const allowed = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
            'application/vnd.ms-excel',                                           // .xls
            'text/csv'                                                             // .csv
        ];
        if (allowed.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
            cb(null, true);
        } else {
            cb(new Error('Only Excel (.xlsx, .xls) and CSV files are allowed.'));
        }
    }
});

router.use(authMiddleware);

router.get('/', getAutomations);
router.put('/:id', updateAutomation);
router.delete('/:id', deleteAutomation);
router.post('/upload', upload.single('file'), uploadExcel);
router.post('/upload-for-customer/:customerId', upload.single('file'), uploadExcelForCustomer);

module.exports = router;
