// Simple input sanitizer — strips HTML tags and trims whitespace
const sanitize = (value) => {
    if (typeof value !== 'string') return value;
    return value.replace(/<[^>]*>/g, '').trim();
};

const validateRegister = (req, res, next) => {
    let { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email format.' });
    }

    if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    req.body.name = sanitize(name);
    req.body.email = sanitize(email).toLowerCase();
    next();
};

const validateLogin = (req, res, next) => {
    let { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email format.' });
    }

    if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    req.body.email = sanitize(email).toLowerCase();
    next();
};

const validateCustomer = (req, res, next) => {
    let { customer_name, client_id, document_count, status } = req.body;

    if (!customer_name || customer_name.trim() === '') {
        return res.status(400).json({ success: false, message: 'Customer name is required.' });
    }

    if (customer_name.trim().length < 2) {
        return res.status(400).json({ success: false, message: 'Customer name must be at least 2 characters.' });
    }

    // client_id is optional — only validate format when present
    if (client_id !== undefined && client_id !== null && client_id !== '') {
        const parsed = parseInt(client_id, 10);
        if (isNaN(parsed) || parsed < 1) {
            return res.status(400).json({ success: false, message: 'client_id must be a positive integer.' });
        }
        req.body.client_id = parsed;
    } else {
        req.body.client_id = null; // normalise missing/empty to null
    }

    if (document_count !== undefined && document_count !== '') {
        const parsed = parseInt(document_count, 10);
        if (isNaN(parsed) || parsed < 0) {
            return res.status(400).json({ success: false, message: 'document_count must be a non-negative integer.' });
        }
        req.body.document_count = parsed;
    }

    // status is optional on create — controller defaults to 'Pending'
    const validStatuses = ['Approve', 'In progress', 'Pending'];
    if (status !== undefined && status !== '' && !validStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: `status must be one of: ${validStatuses.join(', ')}.`,
        });
    }

    req.body.customer_name = sanitize(customer_name);
    if (req.body.po_number) req.body.po_number = sanitize(req.body.po_number);
    if (req.body.so_number) req.body.so_number = sanitize(req.body.so_number);
    next();
};

const validateClient = (req, res, next) => {
    let { client_name, phone, email, address } = req.body;

    if (!client_name || client_name.trim() === '') {
        return res.status(400).json({ success: false, message: 'Client name is required.' });
    }

    if (!phone || phone.trim() === '') {
        return res.status(400).json({ success: false, message: 'Phone number is required.' });
    }

    if (!email || email.trim() === '') {
        return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    if (!address || address.trim() === '') {
        return res.status(400).json({ success: false, message: 'Address is required.' });
    }

    req.body.client_name = sanitize(client_name);
    req.body.phone = sanitize(phone);
    req.body.email = sanitize(email).toLowerCase();
    req.body.address = sanitize(address);
    next();
};

module.exports = { validateRegister, validateLogin, validateCustomer, validateClient };
