const express = require('express');
const User = require('../models/User');
const { authenticate, signToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register (Public registration for Donor or Requester only)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, bloodGroup, phone, city } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required.' });
    }

    if (role === 'admin' || !['donor', 'requester'].includes(role)) {
      return res.status(403).json({
        message: 'Public registration is only available for Donor and Requester accounts.',
      });
    }

    if (role === 'donor' && !bloodGroup) {
      return res.status(400).json({ message: 'Blood group is required for Donor registration.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role,
      bloodGroup: bloodGroup || '',
      phone: phone || '',
      city: city || '',
      isAvailable: role === 'donor',
    });

    const io = req.app.get('io');
    if (io && role === 'donor') {
      io.emit('donor:updated', { donor: user.toSafeObject() });
    }
    if (io) {
      io.to('role:admin').emit('admin:userUpdated', { user: user.toSafeObject() });
    }

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Registration failed.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password, portal } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been suspended by an Administrator.' });
    }

    // Enforce separate login portals for Admin vs User (Donor/Requester)
    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ message: 'This portal is restricted to Admin credentials.' });
    }
    if (portal === 'user' && user.role === 'admin') {
      return res.status(403).json({ message: 'Please use the Admin Login tab for Administrator access.' });
    }

    const token = signToken(user);
    return res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Login failed.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user.toSafeObject() });
});

module.exports = router;
