import { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  Droplet,
  Hospital,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';

export default function AdminDashboard() {
  const { socket, presence, addToast } = useSocket();
  const [stats, setStats] = useState({
    totalDonors: 0,
    availableDonors: 0,
    totalRequesters: 0,
    pendingVerification: 0,
    verifiedRequests: 0,
    acceptedRequests: 0,
    fulfilledRequests: 0,
  });
  const [bloodGroupStats, setBloodGroupStats] = useState([]);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [codeInputs, setCodeInputs] = useState({});

  const loadAll = async () => {
    try {
      const [overviewRes, usersRes, reqRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users'),
        api.get('/requests'),
      ]);
      setStats(overviewRes.data.stats);
      setBloodGroupStats(overviewRes.data.bloodGroupStats || []);
      setUsers(usersRes.data.users || []);
      setRequests(reqRes.data.requests || []);
    } catch (err) {
      addToast('Error', 'Failed to load admin console.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const refreshOverview = () => {
      api.get('/admin/overview').then((res) => {
        setStats(res.data.stats);
        setBloodGroupStats(res.data.bloodGroupStats || []);
      });
    };

    const onUserUpdated = ({ user }) => {
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === user.id);
        return exists ? prev.map((u) => (u.id === user.id ? user : u)) : [user, ...prev];
      });
      refreshOverview();
    };

    const onReqCreated = ({ request }) => {
      setRequests((prev) => [request, ...prev.filter((r) => r._id !== request._id)]);
      refreshOverview();
    };

    const onReqUpdated = ({ request }) => {
      setRequests((prev) => prev.map((r) => (r._id === request._id ? request : r)));
      refreshOverview();
    };

    const onReqDeleted = ({ requestId }) => {
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
      refreshOverview();
    };

    socket.on('admin:userUpdated', onUserUpdated);
    socket.on('donor:updated', refreshOverview);
    socket.on('request:created', onReqCreated);
    socket.on('request:updated', onReqUpdated);
    socket.on('request:deleted', onReqDeleted);

    return () => {
      socket.off('admin:userUpdated', onUserUpdated);
      socket.off('donor:updated', refreshOverview);
      socket.off('request:created', onReqCreated);
      socket.off('request:updated', onReqUpdated);
      socket.off('request:deleted', onReqDeleted);
    };
  }, [socket]);

  const verifyRequest = async (id) => {
    try {
      const res = await api.patch(`/requests/${id}/verify`);
      setRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      addToast(
        'Verified & Invited',
        `Matching ${res.data.request.bloodGroup} donors have been invited!`,
        'match'
      );
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to verify request.', 'error');
    }
  };

  const rejectRequest = async (id) => {
    try {
      const res = await api.patch(`/requests/${id}/reject`);
      setRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      addToast('Rejected', 'Request marked as Rejected.', 'info');
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to reject request.', 'error');
    }
  };

  const fulfillRequest = async (id) => {
    const code = (codeInputs[id] || '').trim();
    if (code.length !== 6) {
      addToast('Code Required', 'Please enter the 6-digit completion code from the donor.', 'error');
      return;
    }
    try {
      const res = await api.patch(`/requests/${id}/fulfill`, { code });
      setRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      setCodeInputs((prev) => ({ ...prev, [id]: '' }));
      addToast(
        'Verified & Fulfilled',
        '6-digit code matched. Request fulfilled and other standby invitations closed.',
        'match'
      );
    } catch (err) {
      addToast('Verification Failed', err.response?.data?.message || 'Invalid 6-digit code.', 'error');
    }
  };

  const toggleBlock = async (id) => {
    try {
      const res = await api.patch(`/admin/users/${id}/block`);
      setUsers((prev) => prev.map((u) => (u.id === id ? res.data.user : u)));
      addToast(
        res.data.user.isBlocked ? 'User Suspended' : 'User Restored',
        `${res.data.user.name} status updated.`,
        'info'
      );
    } catch (err) {
      addToast('Error', 'Could not update user.', 'error');
    }
  };

  const toggleVerifyUser = async (id) => {
    try {
      const res = await api.patch(`/admin/users/${id}/verify`);
      setUsers((prev) => prev.map((u) => (u.id === id ? res.data.user : u)));
    } catch (err) {
      addToast('Error', 'Could not verify user.', 'error');
    }
  };

  const deleteRequest = async (id) => {
    try {
      await api.delete(`/admin/requests/${id}`);
      setRequests((prev) => prev.filter((r) => r._id !== id));
      addToast('Deleted', 'Blood request removed by Admin.', 'info');
    } catch (err) {
      addToast('Error', 'Failed to delete request.', 'error');
    }
  };

  const filteredUsers =
    roleFilter === 'all' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            <span>Administrator Control Center</span>
          </div>
          <h1 className="text-2xl font-bold mt-1">Verification, Donor Invitations & Fulfillment</h1>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="bg-slate-800 px-3.5 py-2 rounded-xl">
            <span className="text-slate-400 block">Online Donors</span>
            <span className="text-lg font-bold text-emerald-400">{presence.donor}</span>
          </div>
          <div className="bg-slate-800 px-3.5 py-2 rounded-xl">
            <span className="text-slate-400 block">Online Requesters</span>
            <span className="text-lg font-bold text-sky-400">{presence.requester}</span>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {[
          { label: 'Total Donors', value: stats.totalDonors, color: 'text-rose-600' },
          { label: 'Available Now', value: stats.availableDonors, color: 'text-emerald-600' },
          { label: 'Requesters', value: stats.totalRequesters, color: 'text-sky-600' },
          { label: 'Pending Verify', value: stats.pendingVerification, color: 'text-amber-600' },
          { label: 'Invited', value: stats.verifiedRequests, color: 'text-indigo-600' },
          { label: 'Donor Accepted', value: stats.acceptedRequests, color: 'text-sky-700' },
          { label: 'Fulfilled', value: stats.fulfilledRequests, color: 'text-emerald-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className={`text-2xl font-extrabold mt-1 ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Blood Group Inventory */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Droplet className="h-4 w-4 text-rose-600" />
          <span>Live Donor Supply by Blood Group</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {bloodGroupStats.map((bg) => (
            <div
              key={bg._id || 'unknown'}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center"
            >
              <p className="text-base font-extrabold text-rose-700">{bg._id || 'N/A'}</p>
              <p className="text-xs text-slate-600 mt-0.5">
                <span className="font-semibold text-emerald-600">{bg.available}</span> / {bg.total} ready
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Requests Verification & Fulfillment + User Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Blood Requests Queue */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-4 w-4 text-rose-600" />
            <span>Blood Requests Queue ({requests.length})</span>
          </h2>

          <div className="space-y-4 max-h-[38rem] overflow-y-auto pr-1">
            {requests.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No blood requests yet.</p>
            ) : (
              requests.map((r) => (
                <div
                  key={r._id}
                  className={`rounded-xl border p-4 space-y-3 ${
                    r.status === 'Pending Verification'
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  {/* Top Row: Blood Group, Patient, Status, Delete */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                        {r.bloodGroup}
                      </span>
                      <p className="text-sm font-bold text-slate-900">Patient: {r.patientName}</p>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          r.status === 'Pending Verification'
                            ? 'bg-amber-100 text-amber-800'
                            : r.status === 'Verified'
                            ? 'bg-indigo-100 text-indigo-800'
                            : r.status === 'Accepted'
                            ? 'bg-sky-100 text-sky-800'
                            : r.status === 'Fulfilled'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {r.units} unit(s) • {r.urgency}
                      </span>
                    </div>

                    <button
                      onClick={() => deleteRequest(r._id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 shrink-0"
                      title="Delete Request"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Verification Details Box (Hospital + Requester Details) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white/80 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-900 uppercase text-[10px] tracking-wider">
                        Hospital & Requirement Details
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Hospital className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                        <span>{r.hospital}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{r.city}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>Hospital Contact: {r.contactPhone}</span>
                      </p>
                      {r.notes && <p className="text-slate-500 italic">Notes: {r.notes}</p>}
                    </div>

                    <div className="space-y-1">
                      <p className="font-semibold text-slate-900 uppercase text-[10px] tracking-wider">
                        Requester Details
                      </p>
                      <p className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                        <span>{r.requester?.name || 'Unknown'}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{r.requester?.email || 'N/A'}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>Requester Phone: {r.requester?.phone || 'N/A'}</span>
                      </p>
                    </div>
                  </div>

                  {/* Assigned & Pending Donors Info */}
                  {r.acceptedBy && (
                    <div className="bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-xs space-y-1">
                      <p className="text-sky-900 font-semibold flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-sky-700" />
                        Primary Donor: {r.acceptedBy.name} ({r.acceptedBy.phone || 'N/A'})
                      </p>
                      {r.pendingDonors && r.pendingDonors.length > 0 && (
                        <p className="text-amber-800 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-amber-600" />
                          Pending Backup Donors ({r.pendingDonors.length}):{' '}
                          {r.pendingDonors.map((p) => p.donor?.name || 'Donor').join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action Controls */}
                  {r.status === 'Pending Verification' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => verifyRequest(r._id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify & Invite {r.bloodGroup} Donors</span>
                      </button>
                      <button
                        onClick={() => rejectRequest(r._id)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}

                  {r.status === 'Accepted' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <div className="relative flex-1 min-w-[180px]">
                        <KeyRound className="h-3.5 w-3.5 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          maxLength={6}
                          value={codeInputs[r._id] || ''}
                          onChange={(e) =>
                            setCodeInputs((prev) => ({
                              ...prev,
                              [r._id]: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          placeholder="Paste 6-digit donor code"
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono tracking-wider focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <button
                        onClick={() => fulfillRequest(r._id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verify Code & Fulfill</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* User Management */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-700" />
              <span>Users ({filteredUsers.length})</span>
            </h2>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="all">All Roles</option>
              <option value="donor">Donors</option>
              <option value="requester">Requesters</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 max-h-[38rem] overflow-y-auto">
            {filteredUsers.map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                        u.role === 'donor' ? 'bg-rose-100 text-rose-700' : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {u.role} {u.bloodGroup ? `(${u.bloodGroup})` : ''}
                    </span>
                    {u.isBlocked && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                        Blocked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {u.email} • {u.phone || 'No phone'} • {u.city || 'No city'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleVerifyUser(u.id)}
                    className={`p-1.5 rounded-lg border text-xs ${
                      u.isVerified
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 text-slate-500'
                    }`}
                    title={u.isVerified ? 'Verified' : 'Click to Verify'}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleBlock(u.id)}
                    className={`p-1.5 rounded-lg border text-xs ${
                      u.isBlocked
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                    }`}
                    title={u.isBlocked ? 'Unblock User' : 'Suspend User'}
                  >
                    <Ban className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
