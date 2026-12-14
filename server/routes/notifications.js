const express = require('express');
const Notification = require('../models/Notification');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'donor') {
      filter = {
        $or: [
          { user: req.user._id },
          { targetRole: 'donor', bloodGroup: req.user.bloodGroup },
          { targetRole: 'all' },
        ],
      };
    } else if (req.user.role === 'requester') {
      filter = {
        $or: [{ user: req.user._id }, { targetRole: 'all' }],
      };
    }

    const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(25);
    return res.json({ notifications });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load notifications.' });
  }
});

module.exports = router;
