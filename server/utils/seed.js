const User = require('../models/User');

async function seedDatabase() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@lifepulse.org').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'System Administrator',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      bloodGroup: 'O+',
      phone: '+91 90000 00001',
      city: 'Bengaluru',
      isAvailable: false,
      isVerified: true,
    });
    console.log(`Seeded Admin account: ${adminEmail}`);
  } else {
    // Ensure Admin password stays synced with .env configuration
    const matches = await admin.comparePassword(adminPassword);
    if (!matches) {
      admin.password = adminPassword;
      admin.role = 'admin';
      admin.isBlocked = false;
      await admin.save();
      console.log(`Synced Admin credentials for: ${adminEmail}`);
    }
  }
}

module.exports = { seedDatabase };
