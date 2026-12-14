const express = require('express');
const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const Notification = require('../models/Notification');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

// GET /api/admin/overview
router.get('/overview', async (req, res) => {
  try {
    const [
      totalDonors,
      availableDonors,
      totalRequesters,
      pendingVerification,
      verifiedRequests,
      acceptedRequests,
      fulfilledRequests,
      bloodGroupStats,
      notifications,
    ] = await Promise.all([
      User.countDocuments({ role: 'donor' }),
      User.countDocuments({ role: 'donor', isAvailable: true, isBlocked: false }),
      User.countDocuments({ role: 'requester' }),
      BloodRequest.countDocuments({ status: 'Pending Verification' }),
      BloodRequest.countDocuments({ status: 'Verified' }),
      BloodRequest.countDocuments({ status: 'Accepted' }),
      BloodRequest.countDocuments({ status: 'Fulfilled' }),
      User.aggregate([
        { $match: { role: 'donor', isBlocked: false } },
        {
          $group: {
            _id: '$bloodGroup',
            total: { $sum: 1 },
            available: { $sum: { $cond: ['$isAvailable', 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Notification.find().sort({ createdAt: -1 }).limit(20),
    ]);

    return res.json({
      stats: {
        totalDonors,
        availableDonors,
        totalRequesters,
        pendingVerification,
        verifiedRequests,
        acceptedRequests,
        fulfilledRequests,
      },
      bloodGroupStats,
      notifications,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load admin overview.' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { role } = req.query;
    const filter = { role: { $ne: 'admin' } };
    if (role && ['donor', 'requester'].includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    return res.json({ users: users.map((u) => u.toSafeObject()) });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load users.' });
  }
});

// PATCH /api/admin/users/:id/block
router.patch('/users/:id/block', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') {
      return res.status(404).json({ message: 'User not found.' });
    }

    user.isBlocked = !user.isBlocked;
    await user.save();
    const safeUser = user.toSafeObject();

    const io = req.app.get('io');
    if (io) {
      io.emit('admin:userUpdated', { user: safeUser });
      if (user.role === 'donor') {
        io.emit('donor:updated', { donor: safeUser });
      }
      if (user.isBlocked) {
        io.to(`user:${user._id}`).emit('account:blocked', {
          message: 'Your account has been suspended by an Administrator.',
        });
      }
    }

    return res.json({ user: safeUser });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update user status.' });
  }
});

// PATCH /api/admin/users/:id/verify
router.patch('/users/:id/verify', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') {
      return res.status(404).json({ message: 'User not found.' });
    }

    user.isVerified = !user.isVerified;
    await user.save();
    const safeUser = user.toSafeObject();

    const io = req.app.get('io');
    if (io) {
      io.emit('admin:userUpdated', { user: safeUser });
      if (user.role === 'donor') {
        io.emit('donor:updated', { donor: safeUser });
      }
    }

    return res.json({ user: safeUser });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to verify user.' });
  }
});

// DELETE /api/admin/requests/:id
router.delete('/requests/:id', async (req, res) => {
  try {
    const deleted = await BloodRequest.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('request:deleted', { requestId: req.params.id });
    }

    return res.json({ message: 'Request deleted.', requestId: req.params.id });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to delete request.' });
  }
});

module.exports = router;
