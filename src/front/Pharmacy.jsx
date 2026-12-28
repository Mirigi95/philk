import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Boxes,
  Plus,
  Search,
  RefreshCw,
  Edit3,
  AlertTriangle,
  X,
  Save,
  Loader2,
  AlertCircle,
} from "lucide-react";
import api from "../services/api";

const EMPTY_ITEM = {
  id: "",
  sku: "",
  name: "",
  genericName: "",
  category: "Antibiotics",
  dosageForm: "Tablet",
  batchNo: "",
  expiryDate: "",
  quantity: "",
  reorderLevel: "10",
  unitCost: "",
  unitPrice: "",
  taxable: false,
};
import { StockFormModal } from "../forms/StockForm";

const inputCls =
  "w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-all";

const labelCls =
  "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1";

function getAuthHeaders() {
  const token =
    localStorage.getItem("token") || sessionStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `KES ${n.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}


const CACHE_KEY = "pharmacy_stock_cache_v1";
const CACHE_TTL_MS = 60_000;

const PharmacyStock = ({ onStockChange }) => {
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | low_stock | expiring | out_of_stock
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const syncStock = useCallback(
    (rows) => {
      setStock(rows);
      onStockChange?.(rows);
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ ts: Date.now(), rows })
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    [onStockChange]
  );

  const fetchStock = useCallback(
    async ({ force = false } = {}) => {
      if (!force) {
        try {
          const raw = sessionStorage.getItem(CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (
              Array.isArray(parsed?.rows) &&
              Date.now() - (parsed.ts || 0) < CACHE_TTL_MS
            ) {
              setStock(parsed.rows);
              onStockChange?.(parsed.rows);
              setLoading(false);
              return;
            }
          }
        } catch {
          // Ignore malformed cache
        }
      }

      setLoading(true);
      setError("");
      try {
        const res = await api.get("/clinic/staff?type=list_stock", {
          headers: getAuthHeaders(),
        });
        const rows = res.data?.records ?? res.data?.items ?? res.data ?? [];
        syncStock(Array.isArray(rows) ? rows : []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load pharmacy stock."
        );
      } finally {
        setLoading(false);
      }
    },
    [onStockChange, syncStock]
  );

  useEffect(() => {
    fetchStock();
  }, [fetchStock]);

  const handleSavedItem = (saved, isEdit) => {
    const next = isEdit
      ? stock.map((row) => (row.id === saved.id ? saved : row))
      : [saved, ...stock];
    syncStock(next);
  };

  const filteredStock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stock.filter((item) => {
      const qty = Number(item.quantity) || 0;
      const reorder = Number(item.reorderLevel) || 10;
      const expDays = daysUntil(item.expiryDate);

      if (filter === "out_of_stock" && qty > 0) return false;
      if (filter === "low_stock" && (qty === 0 || qty > reorder)) return false;
      if (filter === "expiring" && (expDays === null || expDays > 60))
        return false;

      if (!q) return true;
      return (
        (item.name || "").toLowerCase().includes(q) ||
        (item.genericName || "").toLowerCase().includes(q) ||
        (item.sku || "").toLowerCase().includes(q) ||
        (item.batchNo || "").toLowerCase().includes(q)
      );
    });
  }, [stock, search, filter]);

  const lowStockCount = stock.filter(
    (i) => (Number(i.quantity) || 0) <= (Number(i.reorderLevel) || 10)
  ).length;

  return (
    <div className="max-w-7xl mx-auto space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Boxes
              className="text-emerald-600 dark:text-emerald-400"
              size={24}
            />
            Pharmacy Stock Inventory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            SKUs: <strong>{stock.length}</strong> | Low/Out alerts:{" "}
            <strong className="text-amber-600 dark:text-amber-400">
              {lowStockCount}
            </strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchStock({ force: true })}
            disabled={loading}
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Force refresh stock"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus size={15} /> Add Stock
          </button>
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-2.5 text-slate-400"
              size={15}
            />
            <input
              type="text"
              placeholder="Search drug name, generic, SKU, batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-[11px] font-semibold">
            {[
              ["all", "All"],
              ["low_stock", "Low Stock"],
              ["expiring", "Expiring <=60d"],
              ["out_of_stock", "Out"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  filter === key
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 uppercase text-[10px] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Batch / Exp</th>
                <th className="px-4 py-2.5">Qty</th>
                <th className="px-4 py-2.5">Unit Price</th>
                <th className="px-4 py-2.5 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Loader2 className="animate-spin inline mr-2" size={16} />
                    Loading stock...
                  </td>
                </tr>
              ) : filteredStock.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No matching stock items.
                  </td>
                </tr>
              ) : (
                filteredStock.map((item) => {
                  const qty = Number(item.quantity) || 0;
                  const reorder = Number(item.reorderLevel) || 10;
                  const expDays = daysUntil(item.expiryDate);
                  const isLow = qty > 0 && qty <= reorder;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {item.sku || "NO-SKU"} · {item.dosageForm || "Unit"}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {item.category || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-[11px]">
                        <div className="font-mono">{item.batchNo || "—"}</div>
                        <div
                          className={
                            expDays !== null && expDays <= 60
                              ? "text-amber-600 dark:text-amber-400 font-semibold"
                              : "text-slate-400"
                          }
                        >
                          {item.expiryDate
                            ? String(item.expiryDate).slice(0, 10)
                            : "—"}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            qty === 0
                              ? "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300"
                              : isLow
                              ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                              : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {isLow && <AlertTriangle size={10} />}
                          {qty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                        {formatMoney(item.unitPrice)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Edit item"
                        >
                          <Edit3 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <StockFormModal
          item={editingItem}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSaved={handleSavedItem}
        />
      )}
    </div>
  );
};

export default PharmacyStock;