import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hospital,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const TRACK_STEPS = ['Pending Verification', 'Verified', 'Accepted', 'Fulfilled'];

function StatusTracker({ status }) {
  if (status === 'Rejected' || status === 'Cancelled') {
    return (
      <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
        <XCircle className="h-3.5 w-3.5" />
        <span>Request {status}</span>
      </div>
    );
  }

  const currentIdx = TRACK_STEPS.indexOf(status);

  const labels = [
    { key: 'Pending Verification', label: 'Submitted', sub: 'Awaiting Admin' },
    { key: 'Verified', label: 'Admin Verified', sub: 'Donors Invited' },
    { key: 'Accepted', label: 'Donor Accepted', sub: 'Donor Matched' },
    { key: 'Fulfilled', label: 'Fulfilled', sub: 'Completed' },
  ];

  return (
    <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2">
      {labels.map((step, idx) => {
        const done = currentIdx >= idx;
        return (
          <div key={step.key} className="flex flex-col items-start">
            <div className="flex items-center gap-1.5 w-full">
              <span
                className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                }`}
              >
                {done ? '✓' : idx + 1}
              </span>
              <div
                className={`h-0.5 flex-1 rounded ${
                  currentIdx > idx ? 'bg-emerald-500' : 'bg-slate-200'
                } ${idx === labels.length - 1 ? 'hidden' : ''}`}
              />
            </div>
            <p
              className={`text-[11px] font-semibold mt-1.5 leading-tight ${
                done ? 'text-slate-900' : 'text-slate-400'
              }`}
            >
              {step.label}
            </p>
            <p className="text-[10px] text-slate-400 leading-tight">{step.sub}</p>
          </div>
        );
      })}
    </div>
  );
}

export default function RequesterDashboard() {
  const { user } = useAuth();
  const { socket, addToast } = useSocket();
  const [myRequests, setMyRequests] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    patientName: '',
    bloodGroup: 'O+',
    units: 1,
    urgency: 'Urgent',
    hospital: '',
    city: user.city || '',
    contactPhone: user.phone || '',
    notes: '',
  });

  const loadData = async () => {
    try {
      const reqRes = await api.get('/requests');
      setMyRequests(reqRes.data.requests || []);
    } catch (err) {
      addToast('Error', 'Failed to load your blood requests.', 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const onReqUpdated = ({ request }) => {
      setMyRequests((prev) => prev.map((r) => (r._id === request._id ? request : r)));
    };
    const onReqDeleted = ({ requestId }) => {
      setMyRequests((prev) => prev.filter((r) => r._id !== requestId));
    };

    socket.on('request:updated', onReqUpdated);
    socket.on('request:deleted', onReqDeleted);

    return () => {
      socket.off('request:updated', onReqUpdated);
      socket.off('request:deleted', onReqDeleted);
    };
  }, [socket]);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/requests', form);
      setMyRequests((prev) => [res.data.request, ...prev]);
      setForm({
        ...form,
        patientName: '',
        hospital: '',
        notes: '',
      });
      addToast(
        'Request Submitted',
        'Sent to Admin for verification. Matching donors will be invited once verified.',
        'request'
      );
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not post request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const cancelRequest = async (id) => {
    try {
      const res = await api.patch(`/requests/${id}/cancel`);
      setMyRequests((prev) => prev.map((r) => (r._id === id ? res.data.request : r)));
      addToast('Cancelled', 'Your blood request was cancelled.', 'info');
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to cancel.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Post New Blood Request */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <PlusCircle className="h-5 w-5 text-rose-600" />
                <span>Request Blood</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Admin verifies every request before inviting matching blood-group donors.
              </p>
            </div>

            <form onSubmit={handleCreateRequest} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Patient Name</label>
                <input
                  type="text"
                  required
                  value={form.patientName}
                  onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                  placeholder="Patient full name"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Blood Group</label>
                  <select
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Units</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    required
                    value={form.units}
                    onChange={(e) => setForm({ ...form, units: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Urgency</label>
                  <select
                    value={form.urgency}
                    onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Hospital Name</label>
                <input
                  type="text"
                  required
                  value={form.hospital}
                  onChange={(e) => setForm({ ...form, hospital: e.target.value })}
                  placeholder="Apollo Speciality Hospital"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Mysore"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    placeholder="+91 91234 56789"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Ward number, surgery timing, etc."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition shadow-sm disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Request for Verification'}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Live Request Status Tracker */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              My Blood Requests ({myRequests.length})
            </h2>
            <p className="text-xs text-slate-500">
              Track live Admin verification, donor acceptance, and fulfillment status. Donor personal details remain private.
            </p>
          </div>

          {myRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              You haven't submitted any blood requests yet.
            </div>
          ) : (
            <div className="space-y-4">
              {myRequests.map((req) => (
                <div
                  key={req._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs border border-rose-200">
                          {req.bloodGroup}
                        </span>
                        <span className="font-bold text-slate-900">{req.patientName}</span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            req.status === 'Pending Verification'
                              ? 'bg-amber-100 text-amber-800'
                              : req.status === 'Verified'
                              ? 'bg-indigo-100 text-indigo-800'
                              : req.status === 'Accepted'
                              ? 'bg-sky-100 text-sky-800'
                              : req.status === 'Fulfilled'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {req.status === 'Pending Verification' && <Clock className="h-3 w-3" />}
                          {req.status === 'Verified' && <ShieldCheck className="h-3 w-3" />}
                          {req.status === 'Accepted' && <UserCheck className="h-3 w-3" />}
                          {req.status === 'Fulfilled' && <CheckCircle2 className="h-3 w-3" />}
                          {req.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-0.5">
                        <Hospital className="h-3.5 w-3.5 text-slate-400" />
                        {req.hospital}, {req.city} • {req.units} unit(s) • {req.urgency}
                      </p>

                      {req.status === 'Accepted' && (
                        <p className="text-xs text-sky-700 font-medium pt-0.5">
                          A verified {req.bloodGroup} donor has accepted and is coordinating with Admin.
                        </p>
                      )}
                      {req.status === 'Fulfilled' && (
                        <p className="text-xs text-emerald-700 font-medium pt-0.5">
                          Donation completed and verified by Admin.
                        </p>
                      )}
                    </div>

                    {(req.status === 'Pending Verification' || req.status === 'Verified') && (
                      <button
                        onClick={() => cancelRequest(req._id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold shrink-0"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>

                  <StatusTracker status={req.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
