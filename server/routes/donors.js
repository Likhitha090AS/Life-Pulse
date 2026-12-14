const express = require('express');
const User = require('../models/User');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// GET /api/donors (Admin ONLY - Requesters must not see donor personal details)
router.get('/', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const { bloodGroup, city, available } = req.query;
    const filter = { role: 'donor', isBlocked: false };

    if (bloodGroup) filter.bloodGroup = bloodGroup;
    if (city) filter.city = new RegExp(city.trim(), 'i');
    if (available === 'true') filter.isAvailable = true;
    if (available === 'false') filter.isAvailable = false;

    const donors = await User.find(filter).select('-password').sort({ isAvailable: -1, createdAt: -1 });
    return res.json({ donors: donors.map((d) => d.toSafeObject()) });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load donors.' });
  }
});

// PATCH /api/donors/availability (Donor updates availability and profile)
router.patch('/availability', authenticate, authorizeRoles('donor'), async (req, res) => {
  try {
    const { isAvailable, city, phone, bloodGroup } = req.body;

    if (typeof isAvailable === 'boolean') req.user.isAvailable = isAvailable;
    if (typeof city === 'string') req.user.city = city.trim();
    if (typeof phone === 'string') req.user.phone = phone.trim();
    if (typeof bloodGroup === 'string' && bloodGroup) req.user.bloodGroup = bloodGroup;

    await req.user.save();
    const safeDonor = req.user.toSafeObject();

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('donor:updated', { donor: safeDonor });
    }

    return res.json({ user: safeDonor });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update donor status.' });
  }
});

module.exports = router;
