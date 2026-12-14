require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');
const User = require('./models/User');
const authRoutes = require('./routes/auth');
const requestRoutes = require('./routes/requests');
const donorRoutes = require('./routes/donors');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const JWT_SECRET = process.env.JWT_SECRET || 'blood_donor_finder_super_secret_key_2026';

const ALLOWED_ORIGINS = [
  CLIENT_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:5175',
  'http://127.0.0.1:5175',
];

const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);

app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Blood Donor Finder API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// Track online users in real time
const onlineUsers = new Map();

function broadcastOnlineStats() {
  const counts = { donor: 0, requester: 0, admin: 0, total: onlineUsers.size };
  for (const info of onlineUsers.values()) {
    if (counts[info.role] !== undefined) counts[info.role] += 1;
  }
  io.emit('presence:update', counts);
}

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    socket.user = decoded;
  } catch (err) {
    // Allow connection even if token is invalid; rooms just won't be joined
  }
  next();
});

io.on('connection', async (socket) => {
  if (socket.user) {
    socket.join(`user:${socket.user.id}`);
    socket.join(`role:${socket.user.role}`);
    if (socket.user.role === 'donor') {
      try {
        const dbUser = await User.findById(socket.user.id).select('bloodGroup');
        if (dbUser?.bloodGroup) {
          socket.join(`blood:${dbUser.bloodGroup}`);
        }
      } catch (err) {
        // Ignore lookup errors
      }
    }
    onlineUsers.set(socket.id, { id: socket.user.id, role: socket.user.role });
    broadcastOnlineStats();
  }

  socket.on('disconnect', () => {
    if (onlineUsers.has(socket.id)) {
      onlineUsers.delete(socket.id);
      broadcastOnlineStats();
    }
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await seedDatabase();
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
