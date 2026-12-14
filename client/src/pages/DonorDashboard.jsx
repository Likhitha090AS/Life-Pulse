import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Droplet,
  Heart,
  Hospital,
  KeyRound,
  MapPin,
  Phone,
  Power,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function DonorDashboard() {
  const { user, updateUserLocal } = useAuth();
  const { socket, addToast } = useSocket();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    bloodGroup: user.bloodGroup || 'O+',
    city: user.city || '',
    phone: user.phone || '',
  });

  const fetchRequests = async () => {
    try {
      const res = await api.get('/requests');
      setRequests(res.data.requests || []);
    } catch (err) {
      addToast('Error', 'Could not load blood invitations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const onInvited = ({ request }) => {
      setRequests((prev) => [request, ...prev.filter((r) => r._id !== request._id)]);
    };
    const onUpdated = ({ request }) => {
      setRequests((prev) => {
        const exists = prev.some((r) => r._id === request._id);
        if (exists) {
          return prev.map((r) => {
            if (r._id !== request._id) return r;
            // Preserve personal flags if this event was broadcast to blood group room
            return {
              ...request,
              isPrimaryDonor:
                request.isPrimaryDonor !== undefined ? request.isPrimaryDonor : r.isPrimaryDonor,
              isPendingDonor:
                request.isPendingDonor !== undefined ? request.isPendingDonor : r.isPendingDonor,
              completionCode:
                request.completionCode !== undefined ? request.completionCode : r.completionCode,
            };
          });
        }
        return prev;
      });
    };
    const onDeleted = ({ requestId }) => {
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
    };

    socket.on('request:invited', onInvited);
    socket.on('request:updated', onUpdated);
    socket.on('request:deleted', onDeleted);

    return () => {
      socket.off('request:invited', onInvited);
      socket.off('request:updated', onUpdated);
      socket.off('request:deleted', onDeleted);
    };
  }, [socket]);

  const toggleAvailability = async () => {
    setUpdatingStatus(true);
    try {
      const res = await api.patch('/donors/availability', {
        isAvailable: !user.isAvailable,
      });
      updateUserLocal(res.data.user);
      addToast(
        'Status Updated',
        res.data.user.isAvailable
          ? 'You are now marked Available for donations.'
          : 'You are now marked Unavailable.',
        'info'
      );
    } catch (err) {
      addToast('Error', 'Failed to update availability.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/donors/availability', profileForm);
      updateUserLocal(res.data.user);
      setEditingProfile(false);
      fetchRequests();
      addToast('Profile Saved', 'Your donor details are updated.', 'info');
    } catch (err) {
      addToast('Error', 'Failed to save profile.', 'error');
    }
  };

  const acceptRequest = async (id) => {
    try {
      const res = await api.patch(`/requests/${id}/accept`);
      setRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      if (res.data.joinedAs === 'pending') {
        addToast(
          'Joined as Pending Backup',
          'Another donor is currently assigned. You will be promoted automatically if they become unavailable.',
          'info'
        );
      } else {
        addToast(
          'Invitation Accepted',
          'You are the Primary Donor! Share your 6-digit code with Admin after donating.',
          'match'
        );
      }
    } catch (err) {
      addToast('Cannot Accept', err.response?.data?.message || 'Invitation unavailable.', 'error');
    }
  };

  const withdrawRequest = async (id) => {
    try {
      const res = await api.patch(`/requests/${id}/withdraw`);
      setRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      addToast(
        'Withdrawn',
        'You have stepped down. Any pending backup donor has been promoted.',
        'info'
      );
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not withdraw.', 'error');
    }
  };

  // Active invitations that this donor hasn't already joined
  const invitations = requests.filter(
    (r) =>
      ['Verified', 'Accepted'].includes(r.status) &&
      r.bloodGroup === user.bloodGroup &&
      !r.isPrimaryDonor &&
      !r.isPendingDonor
  );

  // Requests where this donor is Primary or Pending Standby
  const myResponses = requests.filter((r) => r.isPrimaryDonor || r.isPendingDonor);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Donor Status Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-rose-600 text-white flex flex-col items-center justify-center font-extrabold shadow-sm shrink-0">
            <span className="text-lg leading-none">{user.bloodGroup || 'O+'}</span>
            <span className="text-[10px] font-medium opacity-80 mt-0.5">DONOR</span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Welcome, {user.name}</h1>
            <p className="text-sm text-slate-500">
              {user.city || 'No city set'} • {user.phone || 'No phone'} •{' '}
              <span className="font-semibold text-rose-600">{user.donationsCount || 0}</span> completed
              donations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setEditingProfile((v) => !v)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            {editingProfile ? 'Close Profile' : 'Edit Blood / City'}
          </button>

          <button
            onClick={toggleAvailability}
            disabled={updatingStatus}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm ${
              user.isAvailable
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>{user.isAvailable ? 'Available to Donate' : 'Currently Unavailable'}</span>
          </button>
        </div>
      </div>

      {/* Inline Profile Editor */}
      {editingProfile && (
        <form
          onSubmit={saveProfile}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Blood Group</label>
            <select
              value={profileForm.bloodGroup}
              onChange={(e) => setProfileForm({ ...profileForm, bloodGroup: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
            <input
              type="text"
              value={profileForm.city}
              onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
          >
            Save Changes
          </button>
        </form>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Verified Invitations for Donor's Blood Group */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <BellRing className="h-5 w-5 text-rose-600" />
                <span>
                  {user.bloodGroup} Blood Invitations ({invitations.length})
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Accept open invitations or join as a Pending backup donor in case the primary donor becomes unavailable.
              </p>
            </div>

            <button
              onClick={fetchRequests}
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading invitations...
            </div>
          ) : invitations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No open {user.bloodGroup} invitations right now.
            </div>
          ) : (
            <div className="space-y-3">
              {invitations.map((req) => {
                const isAlreadyAcceptedByOther = req.status === 'Accepted';
                return (
                  <div
                    key={req._id}
                    className={`bg-white rounded-2xl border p-5 shadow-sm ${
                      isAlreadyAcceptedByOther
                        ? 'border-amber-200 bg-amber-50/20'
                        : 'border-rose-200 ring-1 ring-rose-100'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="h-12 w-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-extrabold flex items-center justify-center shrink-0">
                          {req.bloodGroup}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-slate-900">{req.patientName}</h3>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                req.urgency === 'Critical'
                                  ? 'bg-red-100 text-red-700'
                                  : req.urgency === 'Urgent'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {req.urgency}
                            </span>
                            {isAlreadyAcceptedByOther ? (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                1 Donor Assigned • {req.pendingCount || 0} Pending
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                Admin Verified
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1.5">
                            <span className="flex items-center gap-1">
                              <Hospital className="h-3.5 w-3.5 text-slate-400" />
                              {req.hospital}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              {req.city}
                            </span>
                            <span className="flex items-center gap-1">
                              <Droplet className="h-3.5 w-3.5 text-rose-500" />
                              {req.units} unit(s)
                            </span>
                            <span className="flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-400" />
                              {req.contactPhone}
                            </span>
                          </div>
                          {req.notes && <p className="text-xs text-slate-500 mt-2">{req.notes}</p>}
                        </div>
                      </div>

                      <button
                        onClick={() => acceptRequest(req._id)}
                        className={`px-4 py-2.5 rounded-xl text-white text-xs font-semibold transition shrink-0 shadow-sm ${
                          isAlreadyAcceptedByOther
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                        }`}
                      >
                        {isAlreadyAcceptedByOther ? 'Join as Pending Backup' : 'Accept & Donate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* My Accepted / Pending Standby & 6-Digit Code */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-600" />
            <span>My Donations & Standby ({myResponses.length})</span>
          </h2>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-sm">
            {myResponses.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                Accepted donations and pending standby invitations will appear here.
              </p>
            ) : (
              myResponses.map((item) => (
                <div key={item._id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.patientName}</span>
                    {item.status === 'Fulfilled' ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Fulfilled
                      </span>
                    ) : item.isPendingDonor ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Pending Standby
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Primary Donor
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">
                    {item.bloodGroup} • {item.units} unit(s) • {item.hospital}, {item.city}
                  </p>
                  <p className="text-xs text-slate-500">Hospital Contact: {item.contactPhone}</p>

                  {/* 6-Digit Completion Code for Primary Donor */}
                  {item.isPrimaryDonor && item.status === 'Accepted' && item.completionCode && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>6-Digit Donation Completion Code</span>
                      </p>
                      <p className="text-xl font-extrabold font-mono tracking-[0.25em] text-emerald-900">
                        {item.completionCode}
                      </p>
                      <p className="text-[10px] text-emerald-700">
                        Share this code with Admin after donating so Admin can mark the request Fulfilled.
                      </p>
                    </div>
                  )}

                  {/* Withdraw Button if Donor becomes unavailable */}
                  {item.status === 'Accepted' && (
                    <button
                      onClick={() => withdrawRequest(item._id)}
                      className="w-full py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>
                        {item.isPendingDonor
                          ? 'Leave Pending Standby'
                          : "Can't Donate (Become Unavailable)"}
                      </span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
