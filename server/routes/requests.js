const express = require('express');
const BloodRequest = require('../models/BloodRequest');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const POPULATE_FIELDS = [
  { path: 'requester', select: 'name email phone city role' },
  { path: 'acceptedBy', select: 'name email phone city bloodGroup' },
  { path: 'pendingDonors.donor', select: 'name email phone city bloodGroup' },
];

function generateSixDigitCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Strip donor personal details and completion code when returning a request to a Requester
function sanitizeForRequester(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const hasDonor = Boolean(obj.acceptedBy);
  const pendingCount = Array.isArray(obj.pendingDonors) ? obj.pendingDonors.length : 0;
  delete obj.acceptedBy;
  delete obj.pendingDonors;
  delete obj.completionCode;
  return { ...obj, hasDonorAccepted: hasDonor, pendingCount };
}

// Sanitize for Donor: only the active acceptedBy donor sees their 6-digit completionCode
function sanitizeForDonor(doc, donorId) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const activeId = obj.acceptedBy?._id?.toString() || obj.acceptedBy?.toString();
  const isPrimary = activeId && activeId === donorId.toString();
  const isPending = Array.isArray(obj.pendingDonors)
    ? obj.pendingDonors.some(
        (p) => (p.donor?._id?.toString() || p.donor?.toString()) === donorId.toString()
      )
    : false;
  const pendingCount = Array.isArray(obj.pendingDonors) ? obj.pendingDonors.length : 0;

  if (!isPrimary) {
    delete obj.completionCode;
  }
  delete obj.pendingDonors;
  return { ...obj, isPrimaryDonor: Boolean(isPrimary), isPendingDonor: isPending, pendingCount };
}

// GET /api/requests
router.get('/', authenticate, async (req, res) => {
  try {
    const filter = {};

    if (req.user.role === 'requester') {
      filter.requester = req.user._id;
    } else if (req.user.role === 'donor') {
      filter.$or = [
        { status: { $in: ['Verified', 'Accepted'] }, bloodGroup: req.user.bloodGroup },
        { acceptedBy: req.user._id },
        { 'pendingDonors.donor': req.user._id },
      ];
    }

    const requests = await BloodRequest.find(filter)
      .populate(POPULATE_FIELDS)
      .sort({ createdAt: -1 });

    if (req.user.role === 'requester') {
      return res.json({ requests: requests.map(sanitizeForRequester) });
    }
    if (req.user.role === 'donor') {
      return res.json({ requests: requests.map((r) => sanitizeForDonor(r, req.user._id)) });
    }

    return res.json({ requests });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load blood requests.' });
  }
});

// POST /api/requests (Requester creates a request -> Pending Verification)
router.post('/', authenticate, authorizeRoles('requester'), async (req, res) => {
  try {
    const { patientName, bloodGroup, units, urgency, hospital, city, contactPhone, notes } = req.body;

    if (!patientName || !bloodGroup || !hospital || !city || !contactPhone) {
      return res.status(400).json({
        message: 'Patient name, blood group, hospital, city, and contact phone are required.',
      });
    }

    const created = await BloodRequest.create({
      requester: req.user._id,
      patientName: patientName.trim(),
      bloodGroup,
      units: Number(units) || 1,
      urgency: urgency || 'Urgent',
      hospital: hospital.trim(),
      city: city.trim(),
      contactPhone: contactPhone.trim(),
      notes: notes ? notes.trim() : '',
      status: 'Pending Verification',
    });

    const populated = await BloodRequest.findById(created._id).populate(POPULATE_FIELDS);

    const notification = await Notification.create({
      targetRole: 'admin',
      title: `New Request Needs Verification (${populated.bloodGroup})`,
      message: `${req.user.name} requested ${populated.units} unit(s) at ${populated.hospital}, ${populated.city}.`,
      type: 'request',
      bloodGroup: populated.bloodGroup,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('request:created', { request: populated });
      io.to('role:admin').emit('notification:new', { notification });
    }

    return res.status(201).json({ request: sanitizeForRequester(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to create blood request.' });
  }
});

// PATCH /api/requests/:id/verify (Admin only: verifies & invites matching blood group donors)
router.patch('/:id/verify', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }
    if (request.status !== 'Pending Verification') {
      return res.status(400).json({ message: `Request is already ${request.status}.` });
    }

    request.status = 'Verified';
    request.verifiedAt = new Date();
    await request.save();

    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);

    const donorNotification = await Notification.create({
      targetRole: 'donor',
      title: `Blood Donation Invitation: ${populated.bloodGroup}`,
      message: `${populated.urgency} need: ${populated.units} unit(s) at ${populated.hospital}, ${populated.city}.`,
      type: 'request',
      bloodGroup: populated.bloodGroup,
    });

    const requesterNotification = await Notification.create({
      user: request.requester,
      targetRole: 'requester',
      title: `Request Verified (${populated.bloodGroup})`,
      message: `Admin verified your request for ${populated.patientName}. Matching donors have been invited.`,
      type: 'status',
      bloodGroup: populated.bloodGroup,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`blood:${populated.bloodGroup}`).emit('request:invited', {
        request: sanitizeForDonor(populated, ''),
      });
      io.to(`blood:${populated.bloodGroup}`).emit('notification:new', {
        notification: donorNotification,
      });

      io.to(`user:${request.requester}`).emit('request:updated', {
        request: sanitizeForRequester(populated),
      });
      io.to(`user:${request.requester}`).emit('notification:new', {
        notification: requesterNotification,
      });

      io.to('role:admin').emit('request:updated', { request: populated });
    }

    return res.json({ request: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to verify request.' });
  }
});

// PATCH /api/requests/:id/reject (Admin only)
router.patch('/:id/reject', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }
    if (request.status !== 'Pending Verification') {
      return res.status(400).json({ message: `Cannot reject a ${request.status} request.` });
    }

    request.status = 'Rejected';
    await request.save();

    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${request.requester}`).emit('request:updated', {
        request: sanitizeForRequester(populated),
      });
      io.to('role:admin').emit('request:updated', { request: populated });
    }

    return res.json({ request: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to reject request.' });
  }
});

// PATCH /api/requests/:id/accept (Donor: 1st donor becomes Primary with 6-digit code; subsequent donors join Pending queue)
router.patch('/:id/accept', authenticate, authorizeRoles('donor'), async (req, res) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }
    if (!['Verified', 'Accepted'].includes(request.status)) {
      return res.status(400).json({ message: `Request is currently ${request.status}.` });
    }
    if (request.bloodGroup !== req.user.bloodGroup) {
      return res.status(403).json({
        message: `This invitation is for ${request.bloodGroup} donors only.`,
      });
    }

    const donorIdStr = req.user._id.toString();
    const isAlreadyPrimary = request.acceptedBy && request.acceptedBy.toString() === donorIdStr;
    const isAlreadyPending = request.pendingDonors.some((p) => p.donor.toString() === donorIdStr);

    if (isAlreadyPrimary || isAlreadyPending) {
      return res.status(400).json({ message: 'You have already responded to this request.' });
    }

    let joinedAs = 'primary';
    if (request.status === 'Verified' || !request.acceptedBy) {
      request.status = 'Accepted';
      request.acceptedBy = req.user._id;
      request.acceptedAt = new Date();
      request.completionCode = generateSixDigitCode();
    } else {
      joinedAs = 'pending';
      request.pendingDonors.push({ donor: req.user._id, joinedAt: new Date() });
    }

    await request.save();
    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);

    const io = req.app.get('io');

    if (joinedAs === 'primary') {
      const requesterNotification = await Notification.create({
        user: request.requester,
        targetRole: 'requester',
        title: `Donor Accepted (${populated.bloodGroup})`,
        message: `A verified ${populated.bloodGroup} donor has accepted your request for ${populated.patientName}.`,
        type: 'match',
        bloodGroup: populated.bloodGroup,
      });

      const adminNotification = await Notification.create({
        targetRole: 'admin',
        title: `Primary Donor Accepted (${populated.bloodGroup})`,
        message: `${req.user.name} accepted ${populated.patientName}'s request at ${populated.hospital}.`,
        type: 'match',
        bloodGroup: populated.bloodGroup,
      });

      if (io) {
        io.to(`user:${request.requester}`).emit('request:updated', {
          request: sanitizeForRequester(populated),
        });
        io.to(`user:${request.requester}`).emit('notification:new', {
          notification: requesterNotification,
        });
        io.to('role:admin').emit('notification:new', { notification: adminNotification });
      }
    } else {
      const adminNotification = await Notification.create({
        targetRole: 'admin',
        title: `Backup Donor Joined Queue (${populated.bloodGroup})`,
        message: `${req.user.name} joined as Pending standby donor for ${populated.patientName}.`,
        type: 'status',
        bloodGroup: populated.bloodGroup,
      });
      if (io) {
        io.to(`user:${request.requester}`).emit('request:updated', {
          request: sanitizeForRequester(populated),
        });
        io.to('role:admin').emit('notification:new', { notification: adminNotification });
      }
    }

    if (io) {
      io.to(`blood:${populated.bloodGroup}`).emit('request:updated', {
        request: sanitizeForDonor(populated, ''),
      });
      io.to(`user:${donorIdStr}`).emit('request:updated', {
        request: sanitizeForDonor(populated, donorIdStr),
      });
      io.to('role:admin').emit('request:updated', { request: populated });
    }

    return res.json({
      joinedAs,
      request: sanitizeForDonor(populated, req.user._id),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to accept request.' });
  }
});

// PATCH /api/requests/:id/withdraw (Donor withdraws if unavailable -> promotes next Pending donor)
router.patch('/:id/withdraw', authenticate, authorizeRoles('donor'), async (req, res) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }
    if (!['Accepted', 'Verified'].includes(request.status)) {
      return res.status(400).json({ message: `Cannot withdraw from a ${request.status} request.` });
    }

    const donorIdStr = req.user._id.toString();
    const isPrimary = request.acceptedBy && request.acceptedBy.toString() === donorIdStr;
    const pendingIdx = request.pendingDonors.findIndex((p) => p.donor.toString() === donorIdStr);

    if (!isPrimary && pendingIdx === -1) {
      return res.status(400).json({ message: 'You are not assigned to this request.' });
    }

    let promotedDonorId = null;

    if (pendingIdx !== -1) {
      request.pendingDonors.splice(pendingIdx, 1);
    } else if (isPrimary) {
      if (request.pendingDonors.length > 0) {
        const nextEntry = request.pendingDonors.shift();
        promotedDonorId = nextEntry.donor.toString();
        request.acceptedBy = nextEntry.donor;
        request.acceptedAt = new Date();
        request.completionCode = generateSixDigitCode();
        request.status = 'Accepted';
      } else {
        request.acceptedBy = null;
        request.acceptedAt = null;
        request.completionCode = '';
        request.status = 'Verified';
      }
    }

    await request.save();
    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);
    const io = req.app.get('io');

    if (promotedDonorId && io) {
      const promoNotif = await Notification.create({
        user: promotedDonorId,
        targetRole: 'donor',
        title: `You Are Now Primary Donor (${populated.bloodGroup})!`,
        message: `Previous donor became unavailable. You are promoted for ${populated.patientName} at ${populated.hospital}.`,
        type: 'match',
        bloodGroup: populated.bloodGroup,
      });
      io.to(`user:${promotedDonorId}`).emit('notification:new', { notification: promoNotif });
      io.to(`user:${promotedDonorId}`).emit('request:updated', {
        request: sanitizeForDonor(populated, promotedDonorId),
      });
    }

    if (io) {
      io.to(`user:${request.requester}`).emit('request:updated', {
        request: sanitizeForRequester(populated),
      });
      io.to(`blood:${populated.bloodGroup}`).emit('request:updated', {
        request: sanitizeForDonor(populated, ''),
      });
      io.to('role:admin').emit('request:updated', { request: populated });
    }

    return res.json({ request: sanitizeForDonor(populated, req.user._id) });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to withdraw from request.' });
  }
});

// PATCH /api/requests/:id/fulfill (Admin ONLY, requires 6-digit completionCode from donor)
router.patch('/:id/fulfill', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const { code } = req.body || {};
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }
    if (request.status !== 'Accepted') {
      return res.status(400).json({
        message: 'A donor must accept the request before it can be verified and fulfilled.',
      });
    }
    if (!code || String(code).trim() !== request.completionCode) {
      return res.status(400).json({
        message: 'Invalid 6-digit completion code. Please enter the code provided by the donor.',
      });
    }

    const terminatedPendingIds = request.pendingDonors.map((p) => p.donor.toString());

    request.status = 'Fulfilled';
    request.fulfilledAt = new Date();
    request.pendingDonors = [];
    await request.save();

    let updatedDonor = null;
    if (request.acceptedBy) {
      updatedDonor = await User.findByIdAndUpdate(
        request.acceptedBy,
        { $inc: { donationsCount: 1 }, lastDonationDate: new Date() },
        { new: true }
      );
    }

    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);

    const requesterNotification = await Notification.create({
      user: request.requester,
      targetRole: 'requester',
      title: `Request Fulfilled (${populated.bloodGroup})`,
      message: `Admin verified the 6-digit donation code and marked ${populated.patientName}'s request as Fulfilled.`,
      type: 'status',
      bloodGroup: populated.bloodGroup,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${request.requester}`).emit('request:updated', {
        request: sanitizeForRequester(populated),
      });
      io.to(`user:${request.requester}`).emit('notification:new', {
        notification: requesterNotification,
      });

      if (request.acceptedBy) {
        io.to(`user:${request.acceptedBy}`).emit('request:updated', {
          request: sanitizeForDonor(populated, request.acceptedBy),
        });
      }

      // Terminate pending invitations for all backup donors
      for (const pendingId of terminatedPendingIds) {
        const termNotif = await Notification.create({
          user: pendingId,
          targetRole: 'donor',
          title: `Standby Invitation Closed (${populated.bloodGroup})`,
          message: `Donation for ${populated.patientName} at ${populated.hospital} was fulfilled. Thank you for standing by!`,
          type: 'status',
          bloodGroup: populated.bloodGroup,
        });
        io.to(`user:${pendingId}`).emit('notification:new', { notification: termNotif });
        io.to(`user:${pendingId}`).emit('request:updated', {
          request: sanitizeForDonor(populated, pendingId),
        });
      }

      io.to(`blood:${populated.bloodGroup}`).emit('request:updated', {
        request: sanitizeForDonor(populated, ''),
      });
      io.to('role:admin').emit('request:updated', { request: populated });

      if (updatedDonor) {
        io.to('role:admin').emit('donor:updated', { donor: updatedDonor.toSafeObject() });
      }
    }

    return res.json({ request: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to fulfill request.' });
  }
});

// PATCH /api/requests/:id/cancel (Requester owner before fulfillment, or Admin)
router.patch('/:id/cancel', authenticate, async (req, res) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Blood request not found.' });
    }

    const isOwner = request.requester.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to cancel this request.' });
    }
    if (['Fulfilled', 'Cancelled', 'Rejected'].includes(request.status)) {
      return res.status(400).json({ message: `Request is already ${request.status}.` });
    }

    request.status = 'Cancelled';
    request.pendingDonors = [];
    await request.save();
    const populated = await BloodRequest.findById(request._id).populate(POPULATE_FIELDS);

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${request.requester}`).emit('request:updated', {
        request: sanitizeForRequester(populated),
      });
      io.to(`blood:${populated.bloodGroup}`).emit('request:updated', {
        request: sanitizeForDonor(populated, ''),
      });
      io.to('role:admin').emit('request:updated', { request: populated });
    }

    return res.json({
      request: req.user.role === 'requester' ? sanitizeForRequester(populated) : populated,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to cancel request.' });
  }
});

module.exports = router;
