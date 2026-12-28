import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  User,
  Search,
  Plus,
  Calendar,
  Phone,
  MapPin,
  Activity,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  X,
} from "lucide-react";
import api from "../services/api";
import AppointmentForm from "./NewAppointment";
import { NewClient } from "../doc/NewClient";

const PAGE_SIZE = 15;

// ---------- helpers ----------
const str = (v) => (v == null ? "" : String(v)).toLowerCase();

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const calcAge = (client) => {
  if (client.age) return client.age;
  const d = client.dob ? new Date(client.dob) : null;
  if (!d || isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
};

const hasVitals = (c) =>
  [c.bloodPressure, c.temperature, c.pulse, c.oxygenSaturation, c.respiratoryRate, c.painLevel].some(
    (v) => v !== undefined && v !== null && v !== ""
  );

const AVATAR_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
];
const avatarColor = (seed = "") =>
  AVATAR_COLORS[[...seed].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];

// Modal shell: closes on Escape and on backdrop click
const Modal = ({ onClose, maxWidth = "max-w-md", children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          className={`relative w-full ${maxWidth} bg-white rounded-2xl shadow-2xl`}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

const VitalTile = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
    <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
    <div className="mt-1 text-base font-bold text-slate-900">{value || "—"}</div>
  </div>
);

// ---------- component ----------
const ClientList = ({ onAddNewClient, onAddAppointment }) => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);

  const [selectedClientVitals, setSelectedClientVitals] = useState(null);
  const [appointmentModal, setAppointmentModal] = useState(false);
  const [selectedClientForAppointment, setSelectedClientForAppointment] = useState(null);
  const [showNewClientModal, setShowNewClientModal] = useState(false);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      const response = await api.get("/clinic/clients", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = response.data?.clients ?? response.data;
      setClients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch client list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm]);

  const filteredClients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return clients;
    return clients.filter(
      (c) =>
        str(c.fullName).includes(term) ||
        str(c.clientId).includes(term) ||
        str(c.phone).includes(term) ||
        str(c.idNo).includes(term)
    );
  }, [clients, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredClients.slice(pageStart, pageStart + PAGE_SIZE);

  const handleOpenAppointment = (client) => {
    if (onAddAppointment) {
      onAddAppointment(client);
    } else {
      setSelectedClientForAppointment(client);
      setAppointmentModal(true);
    }
  };

  const closeAppointment = () => {
    setAppointmentModal(false);
    setSelectedClientForAppointment(null);
  };

  const handleOpenNewClient = () => {
    if (onAddNewClient) {
      onAddNewClient();
    } else {
      setShowNewClientModal(true);
    }
  };

  const v = selectedClientVitals;

  return (
    <div className="max-w-7xl mx-auto space-y-5 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <User size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">Client Directory</h1>
            <p className="text-sm text-slate-500">
              Registered patients, initial vitals and appointment scheduling
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenNewClient}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm shadow-sm transition"
        >
          <Plus size={17} />
          Register New Client
        </button>
      </div>

      {/* Search bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, client ID, phone or national ID"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2.5 bg-white rounded-xl border border-slate-300 text-sm text-slate-600 whitespace-nowrap">
            Showing <strong className="text-slate-900">{filteredClients.length}</strong>
            {searchTerm && <> of {clients.length}</>} client{filteredClients.length === 1 ? "" : "s"}
          </div>
          <button
            onClick={fetchClients}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh client list"
            className="p-2.5 bg-white rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2"
        >
          <ShieldAlert size={18} />
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-14 text-center text-slate-500 text-sm">
            <Activity className="animate-spin mx-auto text-blue-600 mb-2" size={24} />
            Loading client directory...
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="p-14 text-center">
            <User className="mx-auto text-slate-300 mb-3" size={40} />
            <h3 className="text-slate-800 font-semibold">No clients found</h3>
            <p className="text-sm text-slate-500 mt-1">
              {searchTerm
                ? "No client matches your search."
                : "Start by registering your first client."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-6">Client</th>
                    <th className="py-3 px-6">Contact</th>
                    <th className="py-3 px-6">Age / DOB</th>
                    <th className="py-3 px-6">Initial vitals</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {pageRows.map((client) => {
                    const age = calcAge(client);
                    return (
                      <tr key={client._id || client.clientId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            <div
                              className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-sm font-bold ${avatarColor(
                                client.fullName
                              )}`}
                            >
                              {getInitials(client.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{client.fullName}</div>
                              <div className="text-xs text-slate-500 font-mono">{client.clientId}</div>
                              {client.idNo && (
                                <div className="text-[11px] text-slate-400">National ID: {client.idNo}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-1.5 text-slate-700 text-xs mb-1">
                            <Phone size={13} className="text-slate-400" />
                            {client.phone || "—"}
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                            <MapPin size={13} className="text-slate-400" />
                            {client.address || "—"}
                          </div>
                        </td>

                        <td className="py-3.5 px-6 text-xs">
                          <div className="text-slate-800 font-medium">{age != null ? `${age} yrs` : "—"}</div>
                          <div className="text-slate-400 mt-0.5">{client.dob || ""}</div>
                        </td>

                        <td className="py-3.5 px-6">
                          {hasVitals(client) ? (
                            <button
                              onClick={() => setSelectedClientVitals(client)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium transition-colors"
                            >
                              <Activity size={13} />
                              {client.bloodPressure ? `BP ${client.bloodPressure}` : "View vitals"}
                              <ChevronRight size={12} />
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Not recorded</span>
                          )}
                        </td>

                        <td className="py-3.5 px-6 text-right">
                          <button
                            onClick={() => handleOpenAppointment(client)}
                            className="inline-flex items-center gap-1.5 border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium px-3 py-1.5 rounded-lg text-xs transition-colors"
                          >
                            <Calendar size={13} />
                            Book appointment
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 bg-slate-50/60 text-xs text-slate-600">
                <span>
                  {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredClients.length)} of{" "}
                  {filteredClients.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <span className="tabular-nums">
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Vitals modal */}
      {v && (
        <Modal onClose={() => setSelectedClientVitals(null)}>
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="text-emerald-500" size={18} />
                  Initial vitals
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {v.fullName} · <span className="font-mono">{v.clientId}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedClientVitals(null)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X size={17} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <VitalTile label="Blood pressure" value={v.bloodPressure} />
              <VitalTile label="Temperature" value={v.temperature ? `${v.temperature} °C` : ""} />
              <VitalTile label="Pulse rate" value={v.pulse ? `${v.pulse} bpm` : ""} />
              <VitalTile label="SpO₂" value={v.oxygenSaturation ? `${v.oxygenSaturation} %` : ""} />
              <VitalTile label="Respiratory rate" value={v.respiratoryRate} />
              <VitalTile
                label="Pain score"
                value={v.painLevel !== undefined && v.painLevel !== null && v.painLevel !== "" ? `${v.painLevel} / 10` : ""}
              />
            </div>

            <button
              onClick={() => setSelectedClientVitals(null)}
              className="w-full py-2.5 bg-slate-100 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-200 transition-colors"
            >
              Close
            </button>
          </div>
        </Modal>
      )}

      {/* Appointment modal */}
      {appointmentModal && (
        <Modal onClose={closeAppointment} maxWidth="max-w-lg">
          <button
            onClick={closeAppointment}
            aria-label="Close"
            className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 p-1 z-10"
          >
            <X size={18} />
          </button>
          <div className="p-6">
            <AppointmentForm client={selectedClientForAppointment} onClose={closeAppointment} />
          </div>
        </Modal>
      )}

      {/* New client modal */}
      {showNewClientModal && (
        <Modal onClose={() => setShowNewClientModal(false)} maxWidth="max-w-4xl">
          <div className="p-6">
            <NewClient
              onCancel={() => setShowNewClientModal(false)}
              onSuccess={() => {
                setShowNewClientModal(false);
                fetchClients();
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ClientList;