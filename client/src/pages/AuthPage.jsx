import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Droplet,
  HeartHandshake,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function AuthPage() {
  const { login, register } = useAuth();
  // mode: 'login' | 'register' | 'admin'
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register state
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'donor',
    bloodGroup: 'O+',
    phone: '',
    city: '',
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password, mode === 'admin' ? 'admin' : 'user');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(regForm);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold">
            <Activity className="h-3.5 w-3.5" />
            <span>Real-Time MERN Blood Network</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-200">
              <Droplet className="h-7 w-7 fill-current" />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">LifePulse</h1>
              <p className="text-sm text-slate-600">Blood Donor Finder</p>
            </div>
          </div>

          <p className="text-slate-600 leading-relaxed">
            Connect blood donors and hospital requesters instantaneously. Track live donor
            availability, broadcast emergency blood requests, and coordinate life-saving donations
            in real time.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="bg-white/80 backdrop-blur border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Donor Portal</p>
                <p className="text-xs text-slate-500">Toggle live availability & accept SOS requests</p>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Requester Portal</p>
                <p className="text-xs text-slate-500">Post urgent blood needs & find live donors</p>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Admin Console</p>
                <p className="text-xs text-slate-500">Separate secure login for platform oversight</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-7">
          <div
            className={`rounded-2xl shadow-xl border overflow-hidden transition-colors ${
              mode === 'admin'
                ? 'bg-slate-900 border-slate-800 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Portal Tabs */}
            <div
              className={`grid grid-cols-3 border-b ${
                mode === 'admin' ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-3.5 text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
                  mode === 'login'
                    ? 'bg-white text-rose-600 border-b-2 border-rose-600'
                    : mode === 'admin'
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-4 w-4" />
                <span>User Login</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-3.5 text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
                  mode === 'register'
                    ? 'bg-white text-rose-600 border-b-2 border-rose-600'
                    : mode === 'admin'
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>Register</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('admin');
                  setError('');
                }}
                className={`py-3.5 text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
                  mode === 'admin'
                    ? 'bg-slate-900 text-amber-400 border-b-2 border-amber-400'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Login</span>
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {error && (
                <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 text-sm flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* USER LOGIN OR ADMIN LOGIN */}
              {(mode === 'login' || mode === 'admin') && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="mb-2">
                    <h2 className="text-xl font-bold">
                      {mode === 'admin' ? 'Administrator Portal' : 'Sign in to LifePulse'}
                    </h2>
                    <p className={`text-xs mt-1 ${mode === 'admin' ? 'text-slate-400' : 'text-slate-500'}`}>
                      {mode === 'admin'
                        ? 'Restricted access. Enter dedicated Admin credentials.'
                        : 'Login as a Donor or Requester to access your real-time dashboard.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={mode === 'admin' ? 'admin@lifepulse.org' : 'you@example.com'}
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 ${
                          mode === 'admin'
                            ? 'bg-slate-800 border-slate-700 text-white focus:ring-amber-400'
                            : 'bg-white border-slate-300 text-slate-900 focus:ring-rose-500'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 ${
                          mode === 'admin'
                            ? 'bg-slate-800 border-slate-700 text-white focus:ring-amber-400'
                            : 'bg-white border-slate-300 text-slate-900 focus:ring-rose-500'
                        }`}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full py-2.5 rounded-xl font-semibold text-sm transition shadow-sm disabled:opacity-60 ${
                      mode === 'admin'
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                    }`}
                  >
                    {submitting
                      ? 'Authenticating...'
                      : mode === 'admin'
                      ? 'Sign In as Admin'
                      : 'Sign In'}
                  </button>

                  {mode === 'login' && (
                    <p className="text-center text-xs text-slate-500 pt-1">
                      New user?{' '}
                      <button
                        type="button"
                        onClick={() => setMode('register')}
                        className="text-rose-600 font-semibold hover:underline"
                      >
                        Create a Donor or Requester account
                      </button>
                    </p>
                  )}
                </form>
              )}

              {/* REGISTER NEW USER (DONOR / REQUESTER) */}
              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Create New Account</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Register as a Blood Donor or a Blood Requester.
                    </p>
                  </div>

                  {/* Role Selector */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRegForm({ ...regForm, role: 'donor' })}
                      className={`p-3 rounded-xl border text-left transition ${
                        regForm.role === 'donor'
                          ? 'border-rose-600 bg-rose-50 text-rose-900 ring-1 ring-rose-600'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-bold">I am a Donor</p>
                      <p className="text-xs text-slate-500">Donate blood & respond to SOS</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRegForm({ ...regForm, role: 'requester' })}
                      className={`p-3 rounded-xl border text-left transition ${
                        regForm.role === 'requester'
                          ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-bold">I am a Requester</p>
                      <p className="text-xs text-slate-500">Find donors & post requests</p>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={regForm.name}
                        onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                        placeholder="Aarav Sharma"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                      <input
                        type="email"
                        required
                        value={regForm.email}
                        onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                        placeholder="aarav@example.com"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Password (min 6 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regForm.password}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Blood Group {regForm.role === 'donor' ? '(Required)' : '(Optional)'}
                      </label>
                      <select
                        value={regForm.bloodGroup}
                        onChange={(e) => setRegForm({ ...regForm, bloodGroup: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-rose-500 outline-none"
                      >
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
                      <div className="relative">
                        <Phone className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={regForm.phone}
                          onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                          placeholder="+91 98765 43210"
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                      <div className="relative">
                        <MapPin className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={regForm.city}
                          onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                          placeholder="Bengaluru"
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition shadow-sm disabled:opacity-60"
                  >
                    {submitting ? 'Creating Account...' : `Register as ${regForm.role === 'donor' ? 'Donor' : 'Requester'}`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
