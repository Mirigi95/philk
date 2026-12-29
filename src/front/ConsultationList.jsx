import React, { useState, useCallback } from "react";
import {
  Stethoscope,
  Pill,
  Search,
  User,
  Clock,
  AlertCircle,
  CheckCircle2,
  FileText,
  RefreshCw,
  X,
  Lock,
  ShieldCheck,
} from "lucide-react";
import api from "../services/api";
import TreatmentForm from "./Treatment";
import PatientTreatmentHistory from "./PatientHistory";

const MIN_QUERY = 5;

// Show only part of identifiers on screen: 0712***678
const mask = (v) => {
  const s = String(v || "");
  return s.length <= 6 ? s : `${s.slice(0, 4)}***${s.slice(-3)}`;
};

const MATCH_LABEL = { clientId: "client ID", phone: "phone number", idNo: "national ID" };

const ConsultationsList = ({ onSelectPrescription, onCreateNew }) => {
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState(""); // the search that produced the current results
  const [searched, setSearched] = useState(false);

  const [consultations, setConsultations] = useState([]);
  const [patients, setPatients] = useState([]);
  const [matchedBy, setMatchedBy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [isTreatmentModalOpen, setIsTreatmentModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedConsultation, setSelectedConsultation] = useState(null);

  const runSearch = useCallback(async (term) => {
    const q = term.trim();
    if (q.length < MIN_QUERY) {
      setError(`Enter at least ${MIN_QUERY} characters: phone number, client ID or national ID.`);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const token = sessionStorage.getItem("token") || localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await api.get("/clinic/consultation", { params: { q }, headers });
      const data = response.data || {};

      setConsultations(Array.isArray(data.records) ? data.records : []);
      setPatients(Array.isArray(data.clients) ? data.clients : []);
      setMatchedBy(data.matchedBy || null);
      setActiveQuery(q);
      setSearched(true);
      setStatusFilter("all");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "An error occurred while searching."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(searchInput);
  };

  // Remove patient data from the screen
  const clearResults = () => {
    setSearchInput("");
    setActiveQuery("");
    setSearched(false);
    setConsultations([]);
    setPatients([]);
    setMatchedBy(null);
    setError("");
  };

  const refresh = () => activeQuery && runSearch(activeQuery);

  const handleOpenTreatmentModal = (consultation) => {
    setSelectedConsultation(consultation);
    setIsTreatmentModalOpen(true);
  };

  const handleOpenHistoryModal = (consultation) => {
    setSelectedConsultation(consultation);
    setIsHistoryModalOpen(true);
  };

  const handleCloseTreatmentModal = () => {
    setIsTreatmentModalOpen(false);
    setSelectedConsultation(null);
  };

  const handleCloseHistoryModal = () => {
    setIsHistoryModalOpen(false);
    setSelectedConsultation(null);
  };

  const handleTreatmentSuccess = () => {
    handleCloseTreatmentModal();
    refresh();
  };

  const handleHistorySuccess = () => {
    handleCloseHistoryModal();
    refresh();
  };

  const handlePrescribeClick = (consultation) => {
    if (onSelectPrescription) {
      onSelectPrescription(consultation);
    } else {
      handleOpenHistoryModal(consultation);
    }
  };

  const hasPlanOf = (item) => Boolean(item.plan || item.treatmentPlan || item.prescriptions?.length);

  const visibleConsultations = consultations.filter((item) => {
    const hasPlan = hasPlanOf(item);
    return (
      statusFilter === "all" ||
      (statusFilter === "pending" && !hasPlan) ||
      (statusFilter === "completed" && hasPlan)
    );
  });

  return (
    <div className="max-w-6xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Stethoscope className="text-blue-600 dark:text-blue-400" size={24} />
            Patient Diagnosis
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage clinical evaluations, treatments, and prescriptions
          </p>
        </div>

        <div className="flex items-center gap-2">
          {searched && (
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50"
              title="Refresh results"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          )}
          {onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-xs shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <Stethoscope size={15} /> New Consultation
            </button>
          )}
        </div>
      </div>

      {/* Search (required before any record is shown) */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <label htmlFor="consult-search" className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Find a patient
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={16} />
            <input
              id="consult-search"
              type="text"
              autoComplete="off"
              placeholder="Enter phone number, client ID or national ID"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={loading || searchInput.trim().length < MIN_QUERY}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? <RefreshCw size={15} className="animate-spin" /> : <Search size={15} />}
            Search
          </button>
          {searched && (
            <button
              type="button"
              onClick={clearResults}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
            >
              <X size={15} /> Clear
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
          <Lock size={11} />
          Exact match only. Records are not listed until a patient is searched, and each search is logged.
        </p>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Before any search */}
      {!searched && !loading && !error && (
        <div className="py-14 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
            <ShieldCheck size={22} />
          </div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Search to view patient records</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            Use the patient's phone number, client ID or national ID.
          </p>
        </div>
      )}

      {/* Results */}
      {searched && (
        <>
          {/* Matched patient(s) */}
          {patients.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Matched by {MATCH_LABEL[matchedBy] || "search"}
                {patients.length > 1 && ` · ${patients.length} patients share this number`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {patients.map((p) => (
                  <div
                    key={p.clientId}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="h-9 w-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                      <User size={16} />
                    </div>
                    <div className="min-w-0 text-xs">
                      <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {p.fullName || "Unnamed patient"}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 font-mono">
                        {p.clientId} · {mask(p.phone) || "no phone"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status filter */}
          {consultations.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg self-start w-fit text-xs font-medium">
              {[
                { id: "all", label: `All (${consultations.length})` },
                { id: "pending", label: "Pending Plan" },
                { id: "completed", label: "Completed" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md transition-all ${
                    statusFilter === tab.id
                      ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Appt / Patient</th>
                  <th className="px-4 py-3">Chief Complaint</th>
                  <th className="px-4 py-3">Diagnosis</th>
                  <th className="px-4 py-3">Tests</th>
                  <th className="px-4 py-3">Vitals</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {visibleConsultations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 dark:text-slate-500">
                      {patients.length === 0
                        ? "No patient found for that phone number, client ID or national ID."
                        : consultations.length === 0
                        ? "This patient has no consultation records yet."
                        : "No records match this filter."}
                    </td>
                  </tr>
                ) : (
                  visibleConsultations.map((item) => {
                    const hasPlan = hasPlanOf(item);
                    const patientLabel =
                      item.patientName || item.patient?.name || item.clientId || "Unknown Patient";

                    return (
                      <tr
                        key={item.id || item.appointmentId}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                            <User size={13} className="text-slate-400 dark:text-slate-500" />
                            {patientLabel}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                            ID: {item.displayId || item.appointmentId || item.id || "N/A"}
                          </div>
                        </td>

                        <td className="px-4 py-3 max-w-xs truncate" title={item.chiefComplaint}>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {item.chiefComplaint || "—"}
                          </span>
                          {item.associatedSymptoms && (
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                              Sx: {item.associatedSymptoms}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {item.diagnosisCode || item.diagnosis ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold text-[11px] border border-blue-100 dark:border-blue-900">
                              {item.diagnosisCode || item.diagnosis}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 italic">Pending</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {Array.isArray(item.tests) && item.tests.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {item.tests.map((test, index) => (
                                <span
                                  key={`${test}-${index}`}
                                  className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold text-[11px] border border-blue-100 dark:border-blue-900 capitalize"
                                >
                                  {test}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 italic">Pending</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {item.vitalSigns ? (
                            <div className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                              <div>BP: {item.vitalSigns.bloodPressure || "—"}</div>
                              <div>HR: {item.vitalSigns.pulse ? `${item.vitalSigns.pulse} bpm` : "—"}</div>
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {hasPlan ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold border border-emerald-200 dark:border-emerald-900">
                              <CheckCircle2 size={12} /> Complete
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 text-[11px] font-semibold border border-amber-200 dark:border-amber-900">
                              <Clock size={12} /> Pending Plan
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenTreatmentModal(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/70 hover:bg-blue-100 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 font-semibold text-[11px] flex items-center gap-1 transition-colors border border-blue-200 dark:border-blue-800"
                              title="Edit / Add Treatment Plan"
                            >
                              <FileText size={13} />
                              Treatment
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePrescribeClick(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] flex items-center gap-1 transition-colors shadow-xs"
                              title="Issue Prescription / View History"
                            >
                              <Pill size={13} />
                              Prescribe
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Treatment Form Modal */}
      {isTreatmentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={handleCloseTreatmentModal}
        >
          <div
            className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex justify-end p-4 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs rounded-t-2xl border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCloseTreatmentModal}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                title="Close Modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 md:p-6 pt-0">
              <TreatmentForm
                selectedConsultation={selectedConsultation}
                onSuccess={handleTreatmentSuccess}
                onCancel={handleCloseTreatmentModal}
              />
            </div>
          </div>
        </div>
      )}

      {/* Patient Treatment History Modal */}
      {isHistoryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={handleCloseHistoryModal}
        >
          <div
            className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex justify-end p-4 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs rounded-t-2xl border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCloseHistoryModal}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                title="Close Modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 md:p-6 pt-0">
              <PatientTreatmentHistory
                selectedConsultation={selectedConsultation}
                onSuccess={handleHistorySuccess}
                onCancel={handleCloseHistoryModal}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ConsultationsList;