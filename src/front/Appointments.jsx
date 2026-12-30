import React, { useState, useEffect, useCallback, useMemo } from "react";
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

// ---------- date helpers ----------
const pad = (n) => String(n).padStart(2, "0");
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Date-only strings ("2026-12-29") are built as local dates so they don't shift by timezone.
function parseApptDate(v) {
  if (!v) return null;
  if (typeof v === "string") {
    const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const d = v?.seconds ? new Date(v.seconds * 1000) : new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

const bucketOf = (date, todayKey) => {
  if (!date) return "none";
  const k = dateKey(date);
  if (k === todayKey) return "today";
  return k > todayKey ? "upcoming" : "past";
};

const BUCKET_RANK = { today: 0, upcoming: 1, past: 2, none: 3 };

const BUCKET_TITLE = {
  today: "Due today",
  upcoming: "Upcoming",
  past: "Past",
  none: "No date",
};

const DATE_FILTERS = [
  { id: "all", label: "All" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

const isClosed = (status) => ["completed", "cancelled"].includes((status || "").toLowerCase());

const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState(() => dateKey(new Date()));
  const [pickedDate, setPickedDate] = useState(() => dateKey(new Date())); // specific day (YYYY-MM-DD); overrides the chips

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [isConsultationOpen, setIsConsultationOpen] = useState(false);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {

      const params = {};
      if (pickedDate) params.date = pickedDate;
      else if (dateFilter !== "all") params.scope = dateFilter; // today | upcoming | past

      const response = await api.get("/clinic/appointments", { params });

      const data = response.data?.appointments || response.data?.clients || response.data || [];
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch appointments.");
    } finally {
      setLoading(false);
    }
  }, [pickedDate]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleAttend = (appt) => {
    setSelectedAppointment(appt);
    setIsConsultationOpen(true);
  };

  const closeConsultation = () => {
    setIsConsultationOpen(false);
    setSelectedAppointment(null);
  };

  const todayKey = dateKey(new Date());

  // 1) search + status, with each row's date bucket attached
  const searchedRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return appointments
      .filter((appt) => {
        const matchesSearch =
          !q ||
          (appt.clientName || "").toLowerCase().includes(q) ||
          (appt.clientId || "").toLowerCase().includes(q) ||
          (appt.appointmentId || "").toLowerCase().includes(q) ||
          (appt.displayId || "").toLowerCase().includes(q) ||
          (appt.doctorName || "").toLowerCase().includes(q);

        const status = (appt.status || "scheduled").toLowerCase();
        const matchesStatus = statusFilter === "ALL" || status === statusFilter.toLowerCase();

        return matchesSearch && matchesStatus;
      })
      .map((appt) => {
        const date = parseApptDate(appt.appointmentDate);
        return { appt, date, bucket: bucketOf(date, todayKey) };
      });
  }, [appointments, searchTerm, statusFilter, todayKey]);

  // Counts shown on the date chips (respect search + status)
  const counts = useMemo(() => {
    const c = { all: searchedRows.length, today: 0, upcoming: 0, past: 0 };
    searchedRows.forEach((r) => {
      if (c[r.bucket] !== undefined) c[r.bucket] += 1;
    });
    return c;
  }, [searchedRows]);

  // 2) date filter, then 3) today first -> upcoming (soonest) -> past (most recent)
  const rows = useMemo(() => {
    let list = searchedRows;

    if (pickedDate) {
      list = list.filter((r) => r.date && dateKey(r.date) === pickedDate);
    } else if (dateFilter !== "all") {
      list = list.filter((r) => r.bucket === dateFilter);
    }

    return [...list].sort((a, b) => {
      if (a.bucket !== b.bucket) return BUCKET_RANK[a.bucket] - BUCKET_RANK[b.bucket];
      const ta = a.date ? a.date.getTime() : 0;
      const tb = b.date ? b.date.getTime() : 0;
      return a.bucket === "past" ? tb - ta : ta - tb;
    });
  }, [searchedRows, dateFilter, pickedDate]);

  const showGroupHeaders = !pickedDate && dateFilter === "all";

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

  const hasActiveFilters = searchTerm || statusFilter !== "ALL" || dateFilter !== "all" || pickedDate;

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDateFilter("all");
    setPickedDate("");
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Appointments Schedule</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {counts.today > 0
              ? `${counts.today} appointment${counts.today === 1 ? "" : "s"} due today`
              : "Manage facility patient bookings and consultations"}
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

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Search by patient name, Client ID, appointment ID or doctor..."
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

        {/* Date filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium w-fit">
            {DATE_FILTERS.map((f) => {
              const active = !pickedDate && dateFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setDateFilter(f.id);
                    setPickedDate("");
                  }}
                  className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${active
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    }`}
                >
                  {f.label}
                  <span
                    className={`px-1.5 rounded-full text-[10px] tabular-nums ${f.id === "today" && counts.today > 0
                        ? "bg-blue-600 text-white"
                        : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="appt-date" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Specific date
            </label>
            <input
              id="appt-date"
              type="date"
              value={pickedDate}
              onChange={(e) => setPickedDate(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500/40 focus:outline-none"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg flex items-center gap-3 text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 dark:text-blue-400" />
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center p-12 text-gray-500 dark:text-slate-400 text-sm">
            {pickedDate
              ? "No appointments on that date."
              : dateFilter === "today"
                ? "Nothing is due today."
                : "No appointments found matching your criteria."}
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
                {rows.map(({ appt, date, bucket }, idx) => {
                  const isNewGroup = showGroupHeaders && (idx === 0 || rows[idx - 1].bucket !== bucket);
                  const closed = isClosed(appt.status);
                  const overdue = bucket === "past" && !closed;

                  return (
                    <React.Fragment key={appt.id || appt._id || idx}>
                      {isNewGroup && (
                        <tr className="bg-slate-50 dark:bg-slate-800/40">
                          <td
                            colSpan={7}
                            className={`px-4 py-2 text-[11px] font-bold uppercase tracking-wider ${bucket === "today"
                                ? "text-blue-700 dark:text-blue-300"
                                : "text-slate-500 dark:text-slate-400"
                              }`}
                          >
                            {BUCKET_TITLE[bucket]}
                            {bucket === "today" && date
                              ? ` · ${date.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })}`
                              : ""}
                            <span className="ml-2 font-medium normal-case tracking-normal text-slate-400">
                              {counts[bucket] ?? ""}
                            </span>
                          </td>
                        </tr>
                      )}
                      <tr
                        className={`transition ${bucket === "today"
                            ? "bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                            : "hover:bg-gray-50 dark:hover:bg-slate-800/50"
                          }`}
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
                          {appt.displayId || appt.appointmentId || "—"}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-gray-700 dark:text-teal-300">
                            <Calendar className="w-4 h-4 text-gray-400 dark:text-slate-400" />
                            {date
                              ? date.toLocaleString([], {
                                dateStyle: "medium",
                                ...(/^\d{4}-\d{2}-\d{2}$/.test(String(appt.appointmentDate))
                                  ? {}
                                  : { timeStyle: "short" }),
                              })
                              : "N/A"}
                          </div>
                          <div className="mt-1 flex gap-1">
                            {bucket === "today" && (
                              <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wide">
                                Today
                              </span>
                            )}
                            {overdue && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wide border border-amber-200 dark:border-amber-900">
                                Overdue
                              </span>
                            )}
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
                            disabled={closed}
                            onClick={() => handleAttend(appt)}
                            title={closed ? "This appointment is already closed" : "Start consultation"}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-indigo-600"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            Attend
                          </button>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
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
          onClick={closeConsultation}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-4xl w-full p-6 space-y-4 shadow-2xl relative my-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeConsultation}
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
              onCancel={closeConsultation}
              onSuccess={() => {
                closeConsultation();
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