// middleware/auth.js
const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'secret';

function requireAuth(req, res, next) {
  // If ENABLE_AUTH is 'true', require a Bearer token in Authorization header
  if (process.env.ENABLE_AUTH === 'true') {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).json({ error: 'Missing token' });
    const parts = auth.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return res.status(401).json({ error: 'Invalid authorization format' });
    }
    const token = parts[1];
    try {
      const payload = jwt.verify(token, SECRET);
      req.user = payload;
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  } else {
    next();
  }
}

module.exports = { requireAuth };