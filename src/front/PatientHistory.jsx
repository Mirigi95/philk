import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useReactToPrint } from "react-to-print";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Printer,
  RefreshCw,
  Search,
  AlertCircle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  UserSearch,
} from "lucide-react";
import api from "../services/api";

// ---------- helpers ----------
const toDate = (v) => {
  if (!v) return null;
  const d = v?.seconds ? new Date(v.seconds * 1000) : new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (v, withTime = true) => {
  const d = toDate(v);
  if (!d) return "N/A";
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

const recordTime = (r) => (toDate(r.createdAt || r.date) || new Date(0)).getTime();

// Small building blocks
const SectionTitle = ({ children }) => (
  <h4 className="text-[11px] font-bold tracking-wide text-slate-900 dark:text-slate-100 print:text-slate-900 border-b border-slate-300 dark:border-slate-700 print:border-slate-300 pb-1 mb-2">
    {children}
  </h4>
);

const Field = ({ label, value }) => (
  <div>
    <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-500">
      {label}
    </div>
    <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 print:text-slate-900">
      {value || "—"}
    </div>
  </div>
);

// ---------- component ----------
const PatientTreatmentHistory = ({ selectedConsultation = null, onBack }) => {
  const propTargetId =
    selectedConsultation?.patientId || selectedConsultation?.clientId || "";
  const propPatientName =
    selectedConsultation?.patientName ||
    selectedConsultation?.clientName ||
    selectedConsultation?.name ||
    "";

  // Active patient lookup state
  const [patientIdInput, setPatientIdInput] = useState(propTargetId);
  const [activeTargetId, setActiveTargetId] = useState(propTargetId);
  const [activePatientName, setActivePatientName] = useState(propPatientName);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(Boolean(propTargetId));
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  const [sortOrder, setSortOrder] = useState("newest"); // "newest" | "oldest"
  const [viewMode, setViewMode] = useState("single"); // "single" | "full"
  const [currentIndex, setCurrentIndex] = useState(0);
  const [expandedCards, setExpandedCards] = useState({});

  // Sync if parent passes a new consultation
  useEffect(() => {
    setPatientIdInput(propTargetId);
    setActiveTargetId(propTargetId);
    setActivePatientName(propPatientName);
  }, [propTargetId, propPatientName]);

  const fetchTreatmentHistory = useCallback(async (targetId = activeTargetId) => {
    const cleanId = (targetId || "").trim();
    if (!cleanId) {
      setHistory([]);
      setLoading(false);
      setError("Enter a Patient ID / Client ID to load treatment history.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");

      const response = await api.get("/clinic/treatment", {
        params: { clientId: cleanId },
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const rawData = response.data?.records ?? response.data;
      const list = Array.isArray(rawData) ? rawData : [];
      setHistory(list);
      setCurrentIndex(0);

      // Update displayed patient name from the first record if we looked up by ID
      if (!propPatientName && list.length > 0) {
        const first = list[0];
        setActivePatientName(
          first.patientName || first.clientName || first.name || ""
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to load patient treatment history."
      );
    } finally {
      setLoading(false);
    }
  }, [activeTargetId, propPatientName]);

  useEffect(() => {
    if (activeTargetId) {
      fetchTreatmentHistory(activeTargetId);
    } else {
      setLoading(false);
    }
  }, [activeTargetId, fetchTreatmentHistory]);

  const handlePatientLookup = (e) => {
    e.preventDefault();
    const trimmed = patientIdInput.trim();
    if (!trimmed) {
      setError("Please enter a Patient ID or Client ID.");
      return;
    }
    setActivePatientName("");
    if (trimmed === activeTargetId) {
      fetchTreatmentHistory(trimmed);
    } else {
      setActiveTargetId(trimmed);
    }
  };

  // Sort + filter
  const visibleRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const sorted = [...history].sort((a, b) =>
      sortOrder === "newest"
        ? recordTime(b) - recordTime(a)
        : recordTime(a) - recordTime(b)
    );

    return sorted.filter((item) => {
      const matchesSearch =
        !q ||
        (item.diagnosisCode || "").toLowerCase().includes(q) ||
        (item.diagnosisNotes || "").toLowerCase().includes(q) ||
        (item.treatment || "").toLowerCase().includes(q) ||
        (item.prescription || []).some((p) =>
          (p.medication || "").toLowerCase().includes(q)
        );

      if (activeTab === "prescriptions")
        return matchesSearch && item.prescription?.length > 0;
      if (activeTab === "tests") return matchesSearch && item.tests?.length > 0;
      if (activeTab === "allergies") return matchesSearch && item.hasAllergies;
      return matchesSearch;
    });
  }, [history, searchTerm, activeTab, sortOrder]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [sortOrder, searchTerm, activeTab]);

  const total = visibleRecords.length;
  const safeIndex = Math.min(currentIndex, Math.max(total - 1, 0));
  const recordsToShow =
    viewMode === "single"
      ? visibleRecords.slice(safeIndex, safeIndex + 1)
      : visibleRecords;

  const goPrev = () => setCurrentIndex((i) => Math.max(i - 1, 0));
  const goNext = () => setCurrentIndex((i) => Math.min(i + 1, total - 1));

  // react-to-print (v3 API)
  const printRef = useRef(null);
  const [pendingFullPrint, setPendingFullPrint] = useState(false);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Medical-Report-${activePatientName || activeTargetId || "patient"}`,
    pageStyle: `
      @page { size: A4; margin: 14mm 12mm; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    `,
  });

  const printVisit = () => handlePrint();

  const printFullRecord = () => {
    if (viewMode === "full") return handlePrint();
    setViewMode("full");
    setPendingFullPrint(true);
  };

  useEffect(() => {
    if (pendingFullPrint && viewMode === "full") {
      setPendingFullPrint(false);
      handlePrint();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFullPrint, viewMode]);

  const toggleCard = (id) =>
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));

  const sortLabel = sortOrder === "newest" ? "Newest first" : "Oldest first";

  // ---------- render ----------
  return (
    <div className="max-w-4xl mx-auto text-slate-800 dark:text-slate-100 print:max-w-none print:text-slate-900">
      {/* ===== On-screen controls (hidden in print) ===== */}
      <div className="print:hidden mb-4 space-y-3">
        {/* Top actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                ← Back
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchTreatmentHistory(activeTargetId)}
              disabled={loading || !activeTargetId}
              title="Refresh records"
              className="p-2 border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={printVisit}
              disabled={total === 0}
              className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-40 transition-colors"
            >
              <Printer size={14} />{" "}
              {viewMode === "single" ? "Print this visit" : "Print full record"}
            </button>
            {viewMode === "single" && (
              <button
                type="button"
                onClick={printFullRecord}
                disabled={total === 0}
                className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors"
              >
                <Printer size={14} /> Print full record
              </button>
            )}
          </div>
        </div>

        {/* Patient ID Lookup */}
        <form
          onSubmit={handlePatientLookup}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-md"
        >
          <div className="relative flex-1">
            <UserSearch
              className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500"
              size={15}
            />
            <input
              type="text"
              placeholder="Search client by Patient ID / Client ID..."
              value={patientIdInput}
              onChange={(e) => setPatientIdInput(e.target.value)}
              aria-label="Patient ID"
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors shrink-0"
          >
            <Search size={14} />
            Load History
          </button>
        </form>

        {/* Navigator */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrev}
              disabled={viewMode !== "single" || safeIndex <= 0}
              className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <span className="text-xs text-slate-600 dark:text-slate-300 min-w-[96px] text-center tabular-nums">
              {total === 0
                ? "No visits"
                : viewMode === "single"
                ? `Visit ${safeIndex + 1} of ${total}`
                : `${total} visits`}
            </span>
            <button
              type="button"
              onClick={goNext}
              disabled={viewMode !== "single" || safeIndex >= total - 1}
              className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setSortOrder((s) => (s === "newest" ? "oldest" : "newest"))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Change sort order"
            >
              {sortOrder === "newest" ? (
                <ArrowDownWideNarrow size={14} />
              ) : (
                <ArrowUpNarrowWide size={14} />
              )}
              {sortLabel}
            </button>
            <div className="flex border border-slate-300 dark:border-slate-700 rounded-md overflow-hidden font-semibold">
              {[
                ["single", "One visit"],
                ["full", "Full record"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setViewMode(key)}
                  className={`px-3 py-1.5 transition-colors ${
                    viewMode === key
                      ? "bg-slate-900 dark:bg-blue-600 text-white"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search & filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search
              className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500"
              size={15}
            />
            <input
              type="text"
              placeholder="Filter diagnosis, treatment, medication"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/50"
            />
          </div>
          <div className="flex flex-wrap gap-1 text-xs font-medium">
            {["all", "prescriptions", "tests", "allergies"].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`capitalize px-3 py-1.5 rounded-md border transition-colors ${
                  activeTab === tab
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                    : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-md bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2"
          >
            <AlertCircle size={15} /> {error}
          </div>
        )}
      </div>

      {/* ===== The report sheet (white in print, dark-aware on screen) ===== */}
      <div
        ref={printRef}
        className="bg-white dark:bg-slate-900 print:bg-white border border-slate-300 dark:border-slate-800 shadow-sm print:shadow-none print:border-0 px-8 py-8 print:p-0 text-slate-900 dark:text-slate-100 print:text-slate-900 rounded-md print:rounded-none"
      >
        {/* Letterhead */}
        <header className="flex items-start justify-between pb-4 border-b-2 border-slate-900 dark:border-slate-600 print:border-slate-900">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 print:text-slate-900">
              Medical Treatment Report
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500 mt-1">
              Confidential patient record
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-500 leading-5">
            <div>
              Report generated:{" "}
              <span className="text-slate-800 dark:text-slate-200 print:text-slate-800 font-semibold">
                {formatDate(new Date())}
              </span>
            </div>
            <div>
              Scope:{" "}
              <span className="text-slate-800 dark:text-slate-200 print:text-slate-800 font-semibold">
                {viewMode === "single"
                  ? "Single visit"
                  : `Full record (${total} visits, ${sortLabel.toLowerCase()})`}
              </span>
            </div>
          </div>
        </header>

        {/* Patient block */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-300 dark:border-slate-700 print:border-slate-300">
          <Field label="Patient name" value={activePatientName} />
          <Field label="Patient ID" value={activeTargetId} />
          <Field label="Total visits on record" value={String(history.length)} />
          <Field
            label="Most recent visit"
            value={
              history.length
                ? formatDate(Math.max(...history.map(recordTime)), false)
                : "—"
            }
          />
        </section>

        {/* Records */}
        {loading ? (
          <div className="py-16 text-center text-slate-400 dark:text-slate-500 text-xs print:hidden">
            <RefreshCw className="animate-spin inline-block mr-2" size={16} />
            Retrieving treatment records…
          </div>
        ) : total === 0 ? (
          <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-xs">
            No treatment records match the current search or filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-300 dark:divide-slate-700 print:divide-slate-300">
            {recordsToShow.map((item, i) => {
              const cardId = item.id || item._id || `${viewMode}-${i}`;
              const visitNumber = viewMode === "single" ? safeIndex + 1 : i + 1;
              const collapsible = viewMode === "full";
              const isOpen =
                !collapsible || Boolean(expandedCards[cardId]) || i === 0;

              return (
                <article key={cardId} className="py-5 print:break-inside-avoid">
                  {/* Visit header */}
                  <div
                    className={`flex items-start justify-between gap-3 ${
                      collapsible ? "cursor-pointer print:cursor-auto" : ""
                    }`}
                    onClick={() => collapsible && toggleCard(cardId)}
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-500">
                        Visit {visitNumber} of {total}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 print:text-slate-900">
                        {formatDate(item.createdAt || item.date)}
                      </h3>
                      {item.diagnosisNotes && (
                        <p className="text-[13px] text-slate-700 dark:text-slate-300 print:text-slate-700 mt-0.5">
                          {item.diagnosisNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {item.diagnosisCode && (
                        <div className="text-right">
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-500">
                            Diagnosis code
                          </div>
                          <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 print:text-slate-900 border border-slate-400 dark:border-slate-600 print:border-slate-400 px-2 py-0.5 rounded">
                            {item.diagnosisCode}
                          </div>
                        </div>
                      )}
                      {collapsible && (
                        <span className="text-slate-400 dark:text-slate-500 print:hidden">
                          {isOpen ? (
                            <ChevronUp size={18} />
                          ) : (
                            <ChevronDown size={18} />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Visit body (always printed) */}
                  <div
                    className={`${
                      isOpen ? "block" : "hidden print:block"
                    } mt-4 space-y-4 text-[13px]`}
                  >
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 print:text-slate-600">
                      <span>
                        Attending doctor:{" "}
                        <strong className="text-slate-900 dark:text-slate-100 print:text-slate-900">
                          {item.doctorEmail || "N/A"}
                        </strong>
                      </span>
                      {item.appointmentId && (
                        <span>
                          Appointment ref:{" "}
                          <span className="font-mono">{item.appointmentId}</span>
                        </span>
                      )}
                    </div>

                    {/* Allergies */}
                    {item.hasAllergies && item.allergiesList?.length > 0 && (
                      <div className="border-l-4 border-red-700 bg-red-50 dark:bg-red-950/50 print:bg-red-50 px-3 py-2">
                        <div className="text-[11px] font-bold text-red-800 dark:text-red-300 print:text-red-800">
                          Allergy alert
                        </div>
                        <div className="text-red-900 dark:text-red-200 print:text-red-900 font-semibold">
                          {item.allergiesList.join(", ")}
                        </div>
                      </div>
                    )}

                    {/* Vitals */}
                    {item.vitalSigns && (
                      <section>
                        <SectionTitle>Vital signs</SectionTitle>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <Field
                            label="Blood pressure"
                            value={item.vitalSigns.bloodPressure}
                          />
                          <Field
                            label="Pulse"
                            value={
                              item.vitalSigns.pulse
                                ? `${item.vitalSigns.pulse} bpm`
                                : ""
                            }
                          />
                          <Field
                            label="Temperature"
                            value={
                              item.vitalSigns.temperature
                                ? `${item.vitalSigns.temperature} °C`
                                : ""
                            }
                          />
                          <Field
                            label="SpO₂"
                            value={
                              item.vitalSigns.oxygenSaturation
                                ? `${item.vitalSigns.oxygenSaturation} %`
                                : ""
                            }
                          />
                          <Field
                            label="Respiratory rate"
                            value={item.vitalSigns.respiratoryRate}
                          />
                        </div>
                      </section>
                    )}

                    {/* Treatment */}
                    {item.treatment && (
                      <section>
                        <SectionTitle>Treatment / procedure</SectionTitle>
                        <p className="leading-relaxed">{item.treatment}</p>
                      </section>
                    )}

                    {/* Prescriptions */}
                    {item.prescription?.length > 0 && (
                      <section>
                        <SectionTitle>Prescribed medication</SectionTitle>
                        <table className="w-full text-left border border-slate-300 dark:border-slate-700 print:border-slate-300">
                          <thead className="bg-slate-100 dark:bg-slate-800 print:bg-slate-100 text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-600">
                            <tr>
                              <th className="p-2 border-b border-slate-300 dark:border-slate-700 print:border-slate-300 w-10">
                                No.
                              </th>
                              <th className="p-2 border-b border-slate-300 dark:border-slate-700 print:border-slate-300">
                                Medication
                              </th>
                              <th className="p-2 border-b border-slate-300 dark:border-slate-700 print:border-slate-300">
                                Dosage / frequency
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {item.prescription.map((rx, idx) => (
                              <tr
                                key={idx}
                                className="border-b border-slate-200 dark:border-slate-800 print:border-slate-200 last:border-0"
                              >
                                <td className="p-2 text-slate-500 dark:text-slate-400 print:text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="p-2 font-semibold text-slate-900 dark:text-slate-100 print:text-slate-900">
                                  {rx.medication}
                                </td>
                                <td className="p-2 text-slate-700 dark:text-slate-300 print:text-slate-700">
                                  {rx.frequency}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </section>
                    )}

                    {/* Tests */}
                    {item.tests?.length > 0 && (
                      <section>
                        <SectionTitle>Laboratory tests requested</SectionTitle>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 list-disc list-inside">
                          {item.tests.map((t, idx) => (
                            <li key={idx}>{t}</li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* Notes & follow-up */}
                    {(item.notes || item.followUpDate || item.followUpInterval) && (
                      <section>
                        <SectionTitle>Clinical notes and follow-up</SectionTitle>
                        {item.notes && (
                          <p className="leading-relaxed">{item.notes}</p>
                        )}
                        {(item.followUpDate || item.followUpInterval) && (
                          <p className="mt-1">
                            <span className="text-slate-500 dark:text-slate-400 print:text-slate-500">
                              Follow-up:{" "}
                            </span>
                            <strong>
                              {item.followUpDate
                                ? formatDate(item.followUpDate, false)
                                : `in ${item.followUpInterval} days`}
                            </strong>
                          </p>
                        )}
                      </section>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Sign-off (print and screen) */}
        {!loading && total > 0 && (
          <footer className="mt-6 pt-6 border-t-2 border-slate-900 dark:border-slate-600 print:border-slate-900 grid grid-cols-2 gap-10 text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-500 print:break-inside-avoid">
            <div>
              <div className="border-b border-slate-400 dark:border-slate-600 print:border-slate-400 h-8" />
              <div className="mt-1">Physician signature and stamp</div>
            </div>
            <div>
              <div className="border-b border-slate-400 dark:border-slate-600 print:border-slate-400 h-8" />
              <div className="mt-1">Date</div>
            </div>
            <p className="col-span-2 text-[10px] leading-4">
              This document contains confidential medical information intended
              only for the patient and authorised healthcare providers.
              Unauthorised use or disclosure is prohibited.
            </p>
          </footer>
        )}
      </div>
    </div>
  );
};

export default PatientTreatmentHistory;