import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api from '../api/client';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user, logout } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState({ donor: 0, requester: 0, admin: 0, total: 0 });
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);

  const addToast = (title, message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ id, title, message, type }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  };

  useEffect(() => {
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setConnected(false);
      setNotifications([]);
      return;
    }

    api
      .get('/notifications')
      .then((res) => setNotifications(res.data.notifications || []))
      .catch(() => {});

    const newSocket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => setConnected(true));
    newSocket.on('disconnect', () => setConnected(false));

    newSocket.on('presence:update', (counts) => {
      setPresence(counts);
    });

    newSocket.on('notification:new', ({ notification }) => {
      if (!notification) return;
      setNotifications((prev) => [notification, ...prev].slice(0, 25));
      addToast(notification.title, notification.message, notification.type);
    });

    newSocket.on('sos:alert', (payload) => {
      if (user.role === 'donor') {
        addToast(
          `URGENT SOS: ${payload.bloodGroup || 'Blood'} Needed!`,
          `${payload.hospital || 'Emergency'} (${payload.city || 'Nearby'})`,
          'request'
        );
      }
    });

    newSocket.on('account:blocked', ({ message }) => {
      addToast('Account Suspended', message || 'Suspended by Admin', 'error');
      setTimeout(() => logout(), 1500);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [token, user?.id]);

  return (
    <SocketContext.Provider value={{ socket, connected, presence, notifications, toasts, addToast }}>
      {children}
      {/* Live Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-xl p-3.5 flex items-start gap-3 animate-fade-in"
          >
            <span
              className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${
                t.type === 'request'
                  ? 'bg-rose-600'
                  : t.type === 'match'
                  ? 'bg-emerald-500'
                  : t.type === 'error'
                  ? 'bg-red-600'
                  : 'bg-sky-500'
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              <p className="text-xs text-slate-600 mt-0.5">{t.message}</p>
            </div>
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
