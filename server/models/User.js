const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ['donor', 'requester', 'admin'], required: true },
    bloodGroup: { type: String, enum: [...BLOOD_GROUPS, ''], default: '' },
    phone: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    isAvailable: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false },
    donationsCount: { type: Number, default: 0 },
    lastDonationDate: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    bloodGroup: this.bloodGroup,
    phone: this.phone,
    city: this.city,
    isAvailable: this.isAvailable,
    isVerified: this.isVerified,
    isBlocked: this.isBlocked,
    donationsCount: this.donationsCount,
    lastDonationDate: this.lastDonationDate,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
module.exports.BLOOD_GROUPS = BLOOD_GROUPS;
