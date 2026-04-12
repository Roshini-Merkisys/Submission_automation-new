/**
 * adminMiddleware — must be used AFTER authMiddleware.
 *
 * Role is stored in the JWT payload as req.user.role.
 * The JWT is signed at login time after querying user_roles → roles.
 * Backend enforcement only — frontend role checks are cosmetic.
 */
const adminMiddleware = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Not authenticated.' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access required.' });
    }
    next();
};

module.exports = adminMiddleware;
