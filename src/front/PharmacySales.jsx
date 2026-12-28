import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import {
  TrendingUp,
  Calendar,
  RefreshCw,
  Receipt,
  Lock,
  Printer,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import api from "../services/api";
import ReceiptModal from "./PharmaReceipt";

const inputCls =
  "px-3 py-2 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30";

function getAuthHeaders() {
  const token =
    localStorage.getItem("token") || sessionStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `KES ${n.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function todayKey() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function shiftDateKey(days) {
  const d = new Date(`${todayKey()}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const SalesTrendChart = ({ series }) => {
  if (!series.length) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        No daily revenue data for this range.
      </div>
    );
  }

  const maxTotal = Math.max(...series.map((d) => d.total), 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Daily Sales Trend (Stacked by Payment Channel)</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> M-Pesa
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" /> Cash
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-purple-500" /> Insurance/Other
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <svg
          viewBox={`0 0 ${Math.max(series.length * 64, 320)} 190`}
          className="w-full min-w-[320px] h-48"
          role="img"
          aria-label="Daily pharmacy sales bar chart"
        >
          {series.map((day, idx) => {
            const x = idx * 64 + 16;
            const barW = 36;
            const chartH = 140;
            const baseY = 156;

            const mpesaH = ((day.mpesa || 0) / maxTotal) * chartH;
            const cashH = ((day.cash || 0) / maxTotal) * chartH;
            const otherH = ((day.other || 0) / maxTotal) * chartH;

            return (
              <g key={day.date}>
                <rect
                  x={x}
                  y={baseY - mpesaH}
                  width={barW}
                  height={mpesaH}
                  rx={3}
                  className="fill-emerald-500"
                />
                <rect
                  x={x}
                  y={baseY - mpesaH - cashH}
                  width={barW}
                  height={cashH}
                  className="fill-blue-500"
                />
                <rect
                  x={x}
                  y={baseY - mpesaH - cashH - otherH}
                  width={barW}
                  height={otherH}
                  rx={3}
                  className="fill-purple-500"
                />
                <text
                  x={x + barW / 2}
                  y={baseY - (mpesaH + cashH + otherH) - 6}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[9px] font-semibold"
                >
                  {day.total >= 1000
                    ? `${(day.total / 1000).toFixed(1)}k`
                    : Math.round(day.total)}
                </text>
                <text
                  x={x + barW / 2}
                  y={176}
                  textAnchor="middle"
                  className="fill-slate-400 text-[9px]"
                >
                  {day.date.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

const PharmacySales = () => {
  const [preset, setPreset] = useState("7d"); // today | 7d | 30d | custom
  const [startDate, setStartDate] = useState(() => shiftDateKey(-6));
  const [endDate, setEndDate] = useState(() => todayKey());
  const [methodFilter, setMethodFilter] = useState("ALL");

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Close-of-Day Z-Report modal state
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeDate, setCloseDate] = useState(() => todayKey());
  const [countedCash, setCountedCash] = useState("");
  const [closeNotes, setCloseNotes] = useState("");
  const [closing, setClosing] = useState(false);
  const [zReport, setZReport] = useState(null);
  const [closeMsg, setCloseMsg] = useState("");

  const zReportRef = useRef(null);
  const handlePrintZReport = useReactToPrint({
    contentRef: zReportRef,
    documentTitle: `Close-of-Day-${zReport?.date || closeDate}`,
  });

  const applyPreset = (nextPreset) => {
    setPreset(nextPreset);
    const today = todayKey();
    if (nextPreset === "today") {
      setStartDate(today);
      setEndDate(today);
    } else if (nextPreset === "7d") {
      setStartDate(shiftDateKey(-6));
      setEndDate(today);
    } else if (nextPreset === "30d") {
      setStartDate(shiftDateKey(-29));
      setEndDate(today);
    }
  };

  const fetchSales = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        type: "list_sales",
        startDate: `${startDate}T00:00:00`,
        endDate: `${endDate}T23:59:59`,
        paymentMethod: methodFilter,
      };
      const res = await api.get("/clinic/staff", { params});
      const rows = res.data?.sales ?? res.data?.records ?? [];
      setSales(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Failed to load sales."
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, methodFilter]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const metrics = useMemo(() => {
    const byMethod = {};
    let gross = 0;
    let vat = 0;
    let discount = 0;
    const dayMap = new Map();

    for (const s of sales) {
      const total = Number(s.total) || 0;
      const method = s.paymentMethod || "Other";
      gross += total;
      vat += Number(s.vat) || 0;
      discount += Number(s.discount) || 0;
      byMethod[method] = (byMethod[method] || 0) + total;

      const dayKey = String(s.createdAt || "").slice(0, 10) || "Unknown";
      const bucket = dayMap.get(dayKey) || {
        date: dayKey,
        total: 0,
        mpesa: 0,
        cash: 0,
        other: 0,
      };
      bucket.total += total;
      if (method === "M-Pesa") bucket.mpesa += total;
      else if (method === "Cash") bucket.cash += total;
      else bucket.other += total;
      dayMap.set(dayKey, bucket);
    }

    const series = Array.from(dayMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    return {
      count: sales.length,
      gross,
      vat,
      discount,
      byMethod,
      series,
    };
  }, [sales]);

  const handleCloseOfDay = async (e) => {
    e.preventDefault();
    setClosing(true);
    setCloseMsg("");
    setError("");
    try {
      const res = await api.post(
        "/clinic/staff",
        {
          type: "close_of_day",
          date: closeDate,
          countedCash: countedCash === "" ? undefined : Number(countedCash),
          notes: closeNotes,
        },
        { headers: getAuthHeaders() }
      );
      setZReport(res.data?.report || null);
      setCloseMsg(res.data?.message || "Close-of-day recorded.");
      setCloseModalOpen(false);
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.report) {
        setZReport(err.response.data.report);
        setCloseMsg(err.response.data.message);
        setCloseModalOpen(false);
      } else {
        setError(
          err.response?.data?.message || "Failed to close day."
        );
      }
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <TrendingUp className="text-emerald-600 dark:text-emerald-400" size={24} />
            Pharmacy Sales &amp; Close of Day
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Revenue analytics, payment reconciliation, and Z-report snapshots
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchSales}
            disabled={loading}
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Refresh sales"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={() => {
              setCloseDate(endDate || todayKey());
              setCloseModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Lock size={14} /> Close of Day
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            ["today", "Today"],
            ["7d", "7 Days"],
            ["30d", "30 Days"],
            ["custom", "Custom"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                preset === key
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar size={14} />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset("custom");
                setStartDate(e.target.value);
              }}
              className={inputCls}
            />
            <span>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset("custom");
                setEndDate(e.target.value);
              }}
              className={inputCls}
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className={inputCls}
          >
            <option value="ALL">All Methods</option>
            <option value="M-Pesa">M-Pesa</option>
            <option value="Cash">Cash</option>
            <option value="Insurance / SHA">Insurance / SHA</option>
            <option value="Card">Card</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2"
        >
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {closeMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2"
        >
          <CheckCircle2 size={16} /> {closeMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Gross Revenue</div>
          <div className="text-lg font-bold mt-1">{formatMoney(metrics.gross)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">M-Pesa Collected</div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatMoney(metrics.byMethod["M-Pesa"] || 0)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Cash Collected</div>
          <div className="text-lg font-bold text-blue-600 dark:text-blue-400 mt-1">
            {formatMoney(metrics.byMethod.Cash || 0)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Receipts / VAT</div>
          <div className="text-lg font-bold mt-1">{metrics.count} tx</div>
          <div className="text-[10px] text-slate-400">
            VAT: {formatMoney(metrics.vat)}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <SalesTrendChart series={metrics.series} />
      </div>

      {/* Z-Report Snapshot (if closed) */}
      {zReport && (
        <div className="bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-5 space-y-3 shadow-sm">
          <div ref={zReportRef} className="bg-white dark:bg-slate-900 print:bg-white text-slate-900 dark:text-slate-100 print:text-slate-900 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <div>
                <h3 className="text-sm font-bold">Close-of-Day Z-Report — {zReport.date}</h3>
                <p className="text-[11px] text-slate-500">
                  Closed by {zReport.closedBy} · {zReport.txCount} transactions
                </p>
              </div>
              <span className="font-bold text-sm">{formatMoney(zReport.grandTotal)}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {Object.entries(zReport.breakdown || {}).map(([k, v]) => (
                <div key={k} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <div className="text-[10px] text-slate-500">{k}</div>
                  <div className="font-semibold">{formatMoney(v)}</div>
                </div>
              ))}
            </div>
            {typeof zReport.cashVariance === "number" && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Counted Cash: <strong>{formatMoney(zReport.countedCash)}</strong> · Variance:{" "}
                <strong className={zReport.cashVariance < 0 ? "text-red-600" : "text-emerald-600"}>
                  {formatMoney(zReport.cashVariance)}
                </strong>
              </div>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePrintZReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Printer size={13} /> Print Z-Report
            </button>
          </div>
        </div>
      )}

      {/* Sales Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 uppercase text-[10px] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <Loader2 className="animate-spin inline mr-2" size={16} />
                    Loading sales...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No sales recorded for the selected dates.
                  </td>
                </tr>
              ) : (
                sales.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold">
                      #{row.receiptNo || row.id?.slice(-6)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3">{row.patientId || "Walk-in"}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                        {row.paymentMethod || "Other"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {(row.items || []).length}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {formatMoney(row.total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                      >
                        <Receipt size={12} /> Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Close of Day Modal */}
      {closeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          onClick={() => setCloseModalOpen(false)}
        >
          <form
            onSubmit={handleCloseOfDay}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Lock size={16} className="text-emerald-600" /> Close of Day (Z-Report)
              </h3>
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Business Date</label>
                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  className={`${inputCls} w-full`}
                  required
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Counted Cash in Drawer (KES)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional — calculates variance vs Cash sales"
                  value={countedCash}
                  onChange={(e) => setCountedCash(e.target.value)}
                  className={`${inputCls} w-full`}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Handover Notes</label>
                <textarea
                  rows={2}
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder="Shift handover notes..."
                  className={`${inputCls} w-full`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={closing}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {closing ? "Closing..." : "Confirm Close"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};

export default PharmacySales;