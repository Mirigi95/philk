import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  Clock,
  User,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  RefreshCw,
  X,
  Stethoscope,
} from "lucide-react";
import api from "../services/api";
import AppointmentForm from "./NewAppointment";
import ConsultationForm from "./Connsultations";

const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [isConsultationOpen, setIsConsultationOpen] = useState(false);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await api.get("/clinic/appointments", { headers });

      const data = response.data?.clients || response.data || [];
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch client list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleAttend = (appt) => {
    setSelectedAppointment(appt);
    setIsConsultationOpen(true);
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredAppointments = appointments.filter((appt) => {
    const matchesSearch =
      !normalizedSearch ||
      appt.clientName?.toLowerCase().includes(normalizedSearch) ||
      appt.clientId?.toLowerCase().includes(normalizedSearch) ||
      appt.appointmentId?.toLowerCase().includes(normalizedSearch) ||
      appt.doctorName?.toLowerCase().includes(normalizedSearch);

    const status = (appt.status || "scheduled").toLowerCase();
    const matchesStatus =
      statusFilter === "ALL" || status === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status) => {
    switch ((status || "").toLowerCase()) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
            <CheckCircle className="w-3.5 h-3.5" /> Completed
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300 border border-red-200/70 dark:border-red-900">
            <XCircle className="w-3.5 h-3.5" /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900">
            <Clock className="w-3.5 h-3.5" /> Scheduled
          </span>
        );
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">
            Appointments Schedule
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Manage facility patient bookings and consultations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAppointments}
            className="p-2 text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Refresh List"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition cursor-pointer"
          >
            <Plus className="w-5 h-5" /> New Appointment
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-4 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Search by patient name, Client ID, or doctor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800/90 border border-gray-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-lg focus:ring-2 focus:ring-blue-500/40 focus:outline-none text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500/40 focus:outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg flex items-center gap-3 text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Table Container */}
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 dark:text-blue-400" />
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="text-center p-12 text-gray-500 dark:text-slate-400 text-sm">
            No appointments found matching your criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800/70 border-b border-gray-200 dark:border-slate-800 text-xs font-semibold text-gray-600 dark:text-slate-400 uppercase tracking-wider">
                  <th className="p-4">Patient / ID</th>
                  <th className="p-4">App Id</th>
                  <th className="p-4">Date &amp; Time</th>
                  <th className="p-4">Assigned Doctor</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Notes</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-slate-800 text-sm">
                {filteredAppointments.map((appt, idx) => (
                  <tr
                    key={appt.id || appt._id || idx}
                    className="hover:bg-gray-50 dark:hover:bg-slate-800/50 transition"
                  >
                    <td className="p-4">
                      <div className="font-medium text-gray-900 dark:text-slate-100">
                        {appt.clientName || "N/A"}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">
                        ID: {appt.clientId || "N/A"}
                      </div>
                    </td>
                    <td className="p-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {appt?.appointmentId || "—"}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5 text-gray-700 dark:text-teal-300">
                        <Calendar className="w-4 h-4 text-gray-400 dark:text-slate-400" />
                        {appt.appointmentDate
                          ? new Date(appt.appointmentDate).toLocaleString([], {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : "N/A"}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5 text-gray-700 dark:text-slate-200">
                        <User className="w-4 h-4 text-gray-400 dark:text-slate-500" />
                        {appt.doctorName || "Unassigned"}
                      </div>
                    </td>
                    <td className="p-4">{getStatusBadge(appt.status)}</td>
                    <td className="p-4 text-gray-500 dark:text-slate-300 max-w-xs truncate">
                      {appt.notes || "-"}
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => handleAttend(appt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition cursor-pointer"
                      >
                        <Stethoscope className="w-3.5 h-3.5" />
                        Attend
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Appointment Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors z-10 cursor-pointer"
            >
              <X size={20} />
            </button>

            <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100 pr-8">
              Schedule New Appointment
            </h2>

            <AppointmentForm
              onCancel={() => setIsModalOpen(false)}
              onSuccess={() => {
                setIsModalOpen(false);
                fetchAppointments();
              }}
            />
          </div>
        </div>
      )}

      {/* Consultation / Treatment Modal */}
      {isConsultationOpen && selectedAppointment && (
        <div
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto"
          onClick={() => {
            setIsConsultationOpen(false);
            setSelectedAppointment(null);
          }}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-4xl w-full p-6 space-y-4 shadow-2xl relative my-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setIsConsultationOpen(false);
                setSelectedAppointment(null);
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors z-10 cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 pr-10">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">
                Patient Consultation / Treatment
              </h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Patient:{" "}
                <span className="font-semibold text-gray-800 dark:text-slate-200">
                  {selectedAppointment.clientName}
                </span>{" "}
                | Client ID:{" "}
                <span className="font-semibold text-gray-800 dark:text-slate-200">
                  {selectedAppointment.clientId}
                </span>
              </p>
            </div>

            <ConsultationForm
              appointmentData={selectedAppointment}
              onCancel={() => {
                setIsConsultationOpen(false);
                setSelectedAppointment(null);
              }}
              onSuccess={() => {
                setIsConsultationOpen(false);
                setSelectedAppointment(null);
                fetchAppointments();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Appointments;