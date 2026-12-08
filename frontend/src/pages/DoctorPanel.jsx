import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const NEXT_ACTION_MAP = {
  booked: { nextStatus: 'checked-in', label: 'Mark Checked-In' },
  'checked-in': { nextStatus: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { nextStatus: 'completed', label: 'Mark Completed' },
};

const STATUS_COLOR_MAP = {
  booked: { backgroundColor: '#dbeafe', color: '#1d4ed8' },
  'checked-in': { backgroundColor: '#ccfbf1', color: '#0f766e' },
  'in-consultation': { backgroundColor: '#ffedd5', color: '#c2410c' },
  completed: { backgroundColor: '#dcfce7', color: '#15803d' },
  cancelled: { backgroundColor: '#f3f4f6', color: '#4b5563' },
};

const STATUS_FILTERS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

function formatDateDDMMYYYY(dateValue) {
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function DoctorPanel() {
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [busyId, setBusyId] = useState('');

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();

    async function loadDoctorData() {
      setLoading(true);
      setError('');

      try {
        const [docRes, apptRes] = await Promise.all([
          fetch(`${API_URL}/api/v1/doctors`, { signal: controller.signal }),
          fetch(`${API_URL}/api/v1/appointments`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }),
        ]);

        if (apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        const docData = await docRes.json();
        const apptData = await apptRes.json();

        if (!docRes.ok || !apptRes.ok) {
          throw new Error(apptData.message || docData.message || 'Failed to load doctor tools.');
        }

        setDoctors(docData.doctors || []);
        setAppointments(apptData.appointments || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load doctor panel data.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDoctorData();
    return () => controller.abort();
  }, [token, logout, navigate]);

  const handleToggleAvailability = async (doctorId) => {
    setError('');
    setActionMessage('');
    setBusyId(doctorId);

    try {
      const response = await fetch(`${API_URL}/api/v1/doctors/${doctorId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || 'Failed to update doctor availability.');
        return;
      }

      setDoctors((prev) =>
        prev.map((doc) => (doc._id === doctorId ? data.doctor : doc))
      );
      setActionMessage(
        `${data.doctor.name} is now ${data.doctor.isAvailable ? 'Available' : 'Unavailable'}.`
      );
    } catch {
      setError('Network error while updating availability.');
    } finally {
      setBusyId('');
    }
  };

  const handleAdvanceStatus = async (appointmentId, nextStatus) => {
    setError('');
    setActionMessage('');
    setBusyId(appointmentId);

    try {
      const response = await fetch(
        `${API_URL}/api/v1/appointments/${appointmentId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      if (response.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || 'Failed to update appointment status.');
        return;
      }

      setAppointments((prev) =>
        prev.map((item) => (item._id === appointmentId ? data.appointment : item))
      );
      setActionMessage(
        `Appointment ${data.appointment.appointmentNo} moved to ${data.appointment.status}.`
      );
    } catch {
      setError('Network error while updating appointment status.');
    } finally {
      setBusyId('');
    }
  };

  const filteredAppointments = appointments.filter(
    (appt) => statusFilter === 'All' || appt.status === statusFilter
  );

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="subtitle">
            Manage doctor availability and advance patient appointments through consultation.
          </p>
        </div>

        <label className="filter-field">
          <span>Filter Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {actionMessage && <div className="alert alert-success">{actionMessage}</div>}
      {loading && <div className="loading-state">Loading doctor tools...</div>}

      {!loading && (
        <div className="doctor-sections">
          <div className="panel">
            <h2>Doctor Availability</h2>
            <p className="subtitle">
              Toggle availability status (invalidates the cached doctor list immediately).
            </p>
            <div className="doctor-availability-grid">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row-card">
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="doctor-meta">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </div>
                  </div>
                  <div className="doctor-row-actions">
                    <span
                      className="status-pill"
                      style={
                        doc.isAvailable
                          ? { backgroundColor: '#dcfce7', color: '#15803d' }
                          : { backgroundColor: '#fee2e2', color: '#b91c1c' }
                      }
                    >
                      {doc.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busyId === doc._id}
                      onClick={() => handleToggleAvailability(doc._id)}
                    >
                      {busyId === doc._id ? 'Updating...' : 'Toggle Availability'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>Appointment Status Updates</h2>
            <p className="subtitle">
              Forward-only workflow: booked → checked-in → in-consultation → completed.
            </p>

            {filteredAppointments.length === 0 ? (
              <div className="empty-state">
                No appointments found for the selected status.
              </div>
            ) : (
              <div className="appointments-grid">
                {filteredAppointments.map((appt) => {
                  const nextAction = NEXT_ACTION_MAP[appt.status];
                  const badgeStyle = STATUS_COLOR_MAP[appt.status] || {
                    backgroundColor: '#f3f4f6',
                    color: '#374151',
                  };

                  return (
                    <article key={appt._id} className="appointment-card">
                      <div className="card-header">
                        <div>
                          <span className="appointment-no">{appt.appointmentNo}</span>
                          <h3 className="doctor-name">
                            {appt.patientId?.name || 'Patient'}
                          </h3>
                          <span className="doctor-meta">
                            With {appt.doctorId?.name || 'Doctor'}
                          </span>
                        </div>
                        <div className="card-badges">
                          {appt.visitType === 'video' && (
                            <span className="video-tag">VIDEO</span>
                          )}
                          <span className="status-pill" style={badgeStyle}>
                            {appt.status}
                          </span>
                        </div>
                      </div>

                      <div className="card-details">
                        <div className="detail-item">
                          <span className="detail-label">Date</span>
                          <span>{formatDateDDMMYYYY(appt.date)}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Time Slot</span>
                          <span>{appt.timeSlot}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Visit Type</span>
                          <span>{appt.visitType}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Fee</span>
                          <span>₹{appt.fee}</span>
                        </div>
                      </div>

                      {nextAction && (
                        <div className="card-actions">
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={busyId === appt._id}
                            onClick={() =>
                              handleAdvanceStatus(appt._id, nextAction.nextStatus)
                            }
                          >
                            {busyId === appt._id ? 'Updating...' : nextAction.label}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
