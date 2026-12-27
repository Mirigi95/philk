import React, { useState, useEffect, useRef } from "react";
import {
  Clock,
  User,
  FileText,
  Stethoscope,
  CheckCircle2,
  Loader2,
  Phone,
  ShieldAlert,
} from "lucide-react";
import api from "../services/api";

const labelCls =
  "block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2";

const inputCls =
  "w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:opacity-60";

const selectCls =
  "w-full px-4 py-2.5 text-sm bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-800 dark:text-slate-100 disabled:opacity-60";

const AppointmentForm = ({ preselectedClient, onCancel, onSuccess }) => {
  const [clients, setClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const successTimerRef = useRef(null);

  const [formData, setFormData] = useState({
    clientId: preselectedClient?.clientId || "",
    clientName: preselectedClient?.fullName || "",
    appointmentDate: "",
    doctorName: "",
    notes: "",
    status: "Scheduled",
  });

  useEffect(() => {
    if (preselectedClient) {
      setFormData((prev) => ({
        ...prev,
        clientId: preselectedClient.clientId || "",
        clientName: preselectedClient.fullName || "",
      }));
    }
  }, [preselectedClient]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (preselectedClient) return;

    let cancelled = false;
    const loadClients = async () => {
      setLoadingClients(true);
      try {
        const response = await api.get("/clinic/clients");
        const data = response.data?.clients || response.data || [];
        if (!cancelled) {
          setClients(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load patient list for selection.");
        }
      } finally {
        if (!cancelled) {
          setLoadingClients(false);
        }
      }
    };

    loadClients();
    return () => {
      cancelled = true;
    };
  }, [preselectedClient]);

  const handleClientSelect = (e) => {
    const selectedId = e.target.value;
    const client = clients.find((c) => c.clientId === selectedId);

    setFormData((prev) => ({
      ...prev,
      clientId: selectedId,
      clientName: client ? client.fullName : "",
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccessMsg("");

    if (!formData.clientId || !formData.appointmentDate) {
      setError("Please fill in all required fields marked with *");
      setSubmitting(false);
      return;
    }

    try {
      const response = await api.post("/clinic/appointments", formData);

      if (response.status === 200 || response.status === 201) {
        setSuccessMsg("Appointment scheduled successfully!");
        successTimerRef.current = setTimeout(() => {
          onSuccess?.(response.data);
        }, 1200);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to schedule appointment. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-6 text-slate-900 dark:text-slate-100">
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
        >
          <ShieldAlert size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2"
        >
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6"
      >
        {/* Patient Selection Banner / Dropdown */}
        <div>
          <label htmlFor="appt-client" className={labelCls}>
            Patient / Client *
          </label>
          {preselectedClient ? (
            <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/70 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold text-sm shrink-0">
                  {preselectedClient.fullName?.[0] || "P"}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 text-sm truncate">
                    {preselectedClient.fullName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="font-mono text-blue-600 dark:text-blue-400">
                      ID: {preselectedClient.clientId}
                    </span>
                    {preselectedClient.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} /> {preselectedClient.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800 px-2.5 py-1 rounded-full shrink-0">
                Selected
              </span>
            </div>
          ) : (
            <div className="relative">
              <User
                size={18}
                className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500 pointer-events-none"
              />
              <select
                id="appt-client"
                name="clientId"
                value={formData.clientId}
                onChange={handleClientSelect}
                required
                disabled={loadingClients}
                className={`${inputCls} pr-4`}
              >
                <option value="">
                  {loadingClients ? "Loading patients..." : "-- Choose a patient --"}
                </option>
                {clients.map((client) => (
                  <option
                    key={client._id || client.clientId}
                    value={client.clientId}
                  >
                    {client.fullName} (ID: {client.clientId})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Date & Time + Practitioner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="appt-date" className={labelCls}>
              Appointment Date &amp; Time *
            </label>
            <div className="relative">
              <Clock
                size={18}
                className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500 pointer-events-none"
              />
              <input
                id="appt-date"
                type="datetime-local"
                name="appointmentDate"
                value={formData.appointmentDate}
                onChange={handleChange}
                required
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="appt-doctor" className={labelCls}>
              Assigned Doctor / Clinician
            </label>
            <div className="relative">
              <Stethoscope
                size={18}
                className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500 pointer-events-none"
              />
              <input
                id="appt-doctor"
                type="text"
                name="doctorName"
                placeholder="e.g. Dr. Jane Smith"
                value={formData.doctorName}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Appointment Status */}
        <div>
          <label htmlFor="appt-status" className={labelCls}>
            Initial Status
          </label>
          <select
            id="appt-status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={selectCls}
          >
            <option value="Scheduled">Scheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="appt-notes"
            className={`${labelCls} flex items-center gap-1.5`}
          >
            <FileText size={14} className="text-slate-400 dark:text-slate-500" />
            Clinical Notes / Consultation Purpose
          </label>
          <textarea
            id="appt-notes"
            name="notes"
            rows={4}
            placeholder="Describe the reason for visit, symptoms, or special instructions..."
            value={formData.notes}
            onChange={handleChange}
            className="w-full p-3 text-sm bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-sm font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-6 py-2.5 rounded-xl text-sm shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle2 size={16} />
                Save Appointment
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AppointmentForm;