import { useState } from 'react';
import { Bell, Droplet, LogOut, Radio, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected, presence, notifications } = useSocket();
  const [showNotifs, setShowNotifs] = useState(false);

  if (!user) return null;

  const roleBadgeStyle =
    user.role === 'admin'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : user.role === 'donor'
      ? 'bg-rose-100 text-rose-800 border-rose-200'
      : 'bg-sky-100 text-sky-800 border-sky-200';

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
            <Droplet className="h-5 w-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 tracking-tight">LifePulse</span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border uppercase ${roleBadgeStyle}`}>
                {user.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">Real-Time Blood Donor Network</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Live Socket Status */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-medium text-slate-700">
            <span className={`relative h-2 w-2 rounded-full ${connected ? 'bg-emerald-500 text-emerald-500 live-dot' : 'bg-slate-400'}`} />
            <span>{connected ? 'Live Sync' : 'Reconnecting...'}</span>
            <span className="text-slate-300">|</span>
            <Users className="h-3.5 w-3.5 text-slate-500" />
            <span>{presence.total} online</span>
          </div>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifs((v) => !v)}
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              title="Real-time Notifications"
            >
              <Bell className="h-5 w-5" />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-600" />
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-40">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5 text-rose-600" /> Live Feed
                  </span>
                  <span className="text-xs text-slate-500">{notifications.length} recent</span>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-center">No recent notifications.</p>
                  ) : (
                    notifications.slice(0, 10).map((n, idx) => (
                      <div key={n._id || idx} className="p-3 hover:bg-slate-50">
                        <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Info & Logout */}
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900 leading-tight flex items-center justify-end gap-1">
                {user.role === 'admin' && <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />}
                {user.name}
              </p>
              <p className="text-xs text-slate-500">{user.bloodGroup ? `${user.bloodGroup} • ${user.city || 'India'}` : user.email}</p>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
