const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('./User');

const bloodRequestSchema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patientName: { type: String, required: true, trim: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    units: { type: Number, required: true, min: 1, max: 10, default: 1 },
    urgency: { type: String, enum: ['Normal', 'Urgent', 'Critical'], default: 'Urgent' },
    hospital: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    contactPhone: { type: String, required: true, trim: true },
    notes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: [
        'Pending Verification',
        'Verified',
        'Accepted',
        'Fulfilled',
        'Rejected',
        'Cancelled',
      ],
      default: 'Pending Verification',
    },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    pendingDonors: [
      {
        donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    completionCode: { type: String, default: '' },
    verifiedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    fulfilledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BloodRequest', bloodRequestSchema);
