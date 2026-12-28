import React, { useState, useEffect, useMemo, useCallback } from "react";
import { FlaskConical, Search, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import api from "../services/api";
import LabOrdersTable from "../forms/LabOrdersTable";
import RecordResultModal from "../forms/RecordResultModal.jsx";

const PatientLabTests = () => {
  const [labOrders, setLabOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("pending"); // "pending" | "completed" | "all"

  // Which test the modal is open for (null = closed)
  const [recording, setRecording] = useState(null); // { order, testName }

  const fetchLabOrders = useCallback(async () => {
    setLoading(true);
    setError(""); 
    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await api.get("/clinic/consultation", { headers });
      const rawData = response.data?.records ?? response.data;
      setLabOrders(Array.isArray(rawData) ? rawData : []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to load lab requisitions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLabOrders();
  }, [fetchLabOrders]);

  const handleRecordResult = (order, testName) => {
    setSuccessMsg("");
    setError("");
    setRecording({ order, testName });
  };

  const handleSaved = (message) => {
    setSuccessMsg(message);
    setRecording(null);
    fetchLabOrders();
  };

  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return labOrders.filter((order) => {
      const matchesSearch =
        !term ||
        String(order.patientName || "").toLowerCase().includes(term) ||
        String(order.patientId || order.clientId || "")
          .toLowerCase()
          .includes(term) ||
        (order.tests || []).some((t) =>
          String(typeof t === "string" ? t : t?.name || "")
            .toLowerCase()
            .includes(term)
        );

      const isCompleted = order.status === "completed" || Boolean(order.isCompleted);

      if (activeFilter === "pending") return matchesSearch && !isCompleted;
      if (activeFilter === "completed") return matchesSearch && isCompleted;
      return matchesSearch;
    });
  }, [labOrders, searchTerm, activeFilter]);

  return (
    <div className="max-w-6xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xs p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-900/70">
            <FlaskConical size={22} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
              Laboratory Requisitions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Process lab tests and record patient diagnostic results
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchLabOrders}
          disabled={loading}
          className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 transition-colors self-start md:self-auto cursor-pointer"
          title="Refresh Lab Orders"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Success & Error Messages */}
      {successMsg && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          {successMsg}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2"
        >
          <AlertCircle size={16} className="shrink-0" />
          {error}
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500"
            size={16}
          />
          <input
            type="text"
            placeholder="Search patient, ID, or test name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:bg-white dark:focus:bg-slate-800 transition-all"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium self-start sm:self-auto">
          {["pending", "completed", "all"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveFilter(tab)}
              className={`capitalize px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                activeFilter === tab
                  ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xs font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <LabOrdersTable
        orders={filteredOrders}
        loading={loading}
        onRecord={handleRecordResult}
      />

      {/* Modal Form */}
      {recording && (
        <RecordResultModal
          order={recording.order}
          testName={recording.testName}
          onClose={() => setRecording(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default PatientLabTests;