import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Boxes,
  Plus,
  Search,
  RefreshCw,
  ShoppingCart,
  Trash2,
  Edit3,
  AlertTriangle,
  CheckCircle2,
  Printer,
  X,
  Save,
  PackageCheck,
  CreditCard,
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

const StockFormModal = ({ item, onClose, onSaved }) => {
  const isEdit = Boolean(item?.id);
  const [form, setForm] = useState(() =>
    item
      ? {
          id: item.id || "",
          sku: item.sku || "",
          name: item.name || "",
          genericName: item.genericName || "",
          category: item.category || "Antibiotics",
          dosageForm: item.dosageForm || "Tablet",
          batchNo: item.batchNo || "",
          expiryDate: item.expiryDate ? String(item.expiryDate).slice(0, 10) : "",
          quantity: String(item.quantity ?? ""),
          reorderLevel: String(item.reorderLevel ?? 10),
          unitCost: String(item.unitCost ?? ""),
          unitPrice: String(item.unitPrice ?? ""),
          taxable: Boolean(item.taxable),
        }
      : EMPTY_ITEM
  );
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg("");

    if (!form.name.trim()) {
      setErrMsg("Medication name is required.");
      return;
    }

    const payload = {
      ...form,
      name: form.name.trim(),
      genericName: form.genericName.trim(),
      sku: form.sku.trim(),
      batchNo: form.batchNo.trim(),
      quantity: Math.max(0, Number(form.quantity) || 0),
      reorderLevel: Math.max(0, Number(form.reorderLevel) || 0),
      unitCost: Math.max(0, Number(form.unitCost) || 0),
      unitPrice: Math.max(0, Number(form.unitPrice) || 0),
    };

    setSaving(true);
    try {
      const headers = sessionStorage.clientId;
      const res = isEdit
        ? await api.put(`/clinic/staff?type=updateStock${encodeURIComponent(form.id)}`, payload)
        : await api.post("/clinic/staff?type=add_stock", payload);

      const saved = res.data?.item || res.data?.record || {
        ...payload,
        id: res.data?.id || form.id || `med-${Date.now()}`,
      };
      onSaved(saved, isEdit);
      onClose();
    } catch (err) {
      setErrMsg(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to save stock item."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Boxes size={18} className="text-emerald-600 dark:text-emerald-400" />
            {isEdit ? "Edit Pharmacy Stock Item" : "Add Pharmacy Stock Item"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {errMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2"
          >
            <AlertCircle size={15} /> {errMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Medication Name *</label>
              <input
                type="text"
                name="name"
                required
                placeholder="e.g. Amoxicillin 500mg"
                value={form.name}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>SKU / Barcode</label>
              <input
                type="text"
                name="sku"
                placeholder="AMX-500"
                value={form.sku}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Generic / INN</label>
              <input
                type="text"
                name="genericName"
                placeholder="Amoxicillin"
                value={form.genericName}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className={inputCls}
              >
                <option value="Antibiotics">Antibiotics</option>
                <option value="Analgesics">Analgesics &amp; Antipyretics</option>
                <option value="Antimalarials">Antimalarials</option>
                <option value="Chronic / NCD">Chronic / NCD</option>
                <option value="IV & Fluids">IV &amp; Fluids</option>
                <option value="Consumables">Consumables</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Dosage Form</label>
              <select
                name="dosageForm"
                value={form.dosageForm}
                onChange={handleChange}
                className={inputCls}
              >
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup / Suspension</option>
                <option value="Injection">Injection</option>
                <option value="Cream/Ointment">Cream / Ointment</option>
                <option value="Pack/Unit">Pack / Unit</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Batch No.</label>
              <input
                type="text"
                name="batchNo"
                placeholder="B-2026-09"
                value={form.batchNo}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Expiry Date</label>
              <input
                type="date"
                name="expiryDate"
                value={form.expiryDate}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Stock Qty *</label>
              <input
                type="number"
                min="0"
                name="quantity"
                required
                value={form.quantity}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Reorder Level</label>
              <input
                type="number"
                min="0"
                name="reorderLevel"
                value={form.reorderLevel}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className={labelCls}>Unit Cost (KES)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="unitCost"
                value={form.unitCost}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Selling Price (KES) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="unitPrice"
                required
                value={form.unitPrice}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pb-2 cursor-pointer">
              <input
                type="checkbox"
                name="taxable"
                checked={form.taxable}
                onChange={handleChange}
                className="rounded border-slate-300 dark:border-slate-600 text-emerald-600"
              />
              VATable item (16%)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? "Saving..." : isEdit ? "Update Stock" : "Save Stock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const PharmacyStockPOS = () => {
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | low_stock | expiring | out_of_stock

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // POS cart state
  const [cart, setCart] = useState([]);
  const [patientRef, setPatientRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [discount, setDiscount] = useState("0");
  const [applyVat, setApplyVat] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const receiptRef = useRef(null);
  const handlePrintReceipt = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Pharmacy-Receipt-${receipt?.receiptNo || Date.now()}`,
  });

  const fetchStock = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/clinic/staff?type=list_stock");
      const rows = res.data?.records ?? res.data?.items ?? res.data ?? [];
      console.log(res.data);
      setStock(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to load pharmacy stock."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStock();
  }, [fetchStock]);

  const handleSavedItem = (saved, isEdit) => {
    setStock((prev) => {
      if (isEdit) {
        return prev.map((row) => (row.id === saved.id ? saved : row));
      }
      return [saved, ...prev];
    });
  };

  const addToCart = (item) => {
    const available = Number(item.quantity) || 0;
    if (available <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        const nextQty = Math.min(available, existing.qty + 1);
        return prev.map((c) => (c.id === item.id ? { ...c, qty: nextQty } : c));
      }
      return [
        ...prev,
        {
          id: item.id,
          sku: item.sku,
          name: item.name,
          unitPrice: Number(item.unitPrice) || 0,
          taxable: Boolean(item.taxable),
          maxQty: available,
          qty: 1,
        },
      ];
    });
  };

  const updateCartQty = (id, nextQty) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.id !== id) return c;
          const clamped = Math.max(0, Math.min(c.maxQty, Number(nextQty) || 0));
          return { ...c, qty: clamped };
        })
        .filter((c) => c.qty > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  };

  const filteredStock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stock.filter((item) => {
      const qty = Number(item.quantity) || 0;
      const reorder = Number(item.reorderLevel) || 10;
      const expDays = daysUntil(item.expiryDate);

      if (filter === "out_of_stock" && qty > 0) return false;
      if (filter === "low_stock" && (qty === 0 || qty > reorder)) return false;
      if (filter === "expiring" && (expDays === null || expDays > 60)) return false;

      if (!q) return true;
      return (
        (item.name || "").toLowerCase().includes(q) ||
        (item.genericName || "").toLowerCase().includes(q) ||
        (item.sku || "").toLowerCase().includes(q) ||
        (item.batchNo || "").toLowerCase().includes(q)
      );
    });
  }, [stock, search, filter]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0);
    const vatBase = cart.reduce(
      (sum, c) => (applyVat || c.taxable ? sum + c.unitPrice * c.qty : sum),
      0
    );
    const vat = vatBase * 0.16;
    const disc = Math.max(0, Math.min(subtotal, Number(discount) || 0));
    const total = Math.max(0, subtotal + vat - disc);
    return { subtotal, vat, discount: disc, total };
  }, [cart, discount, applyVat]);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setCheckingOut(true);
    setError("");

    const payload = {
      patientId: patientRef.trim() || null,
      paymentMethod,
      items: cart.map((c) => ({
        stockId: c.id,
        sku: c.sku,
        name: c.name,
        qty: c.qty,
        unitPrice: c.unitPrice,
      })),
      subtotal: totals.subtotal,
      vat: totals.vat,
      discount: totals.discount,
      total: totals.total,
    };

    try {
      const res = await api.post("/clinic/staff?type=checkout", payload);
      const receiptNo = res.data?.receiptNo || `RX-${Date.now().toString().slice(-6)}`;

      // Deduct stock locally so inventory stays accurate immediately
      setStock((prev) =>
        prev.map((item) => {
          const sold = cart.find((c) => c.id === item.id);
          if (!sold) return item;
          return {
            ...item,
            quantity: Math.max(0, (Number(item.quantity) || 0) - sold.qty),
          };
        })
      );

      setReceipt({
        receiptNo,
        createdAt: new Date().toISOString(),
        patientId: payload.patientId || "Walk-in",
        paymentMethod,
        items: cart,
        ...totals,
      });
      setCart([]);
      setDiscount("0");
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "POS checkout failed."
      );
    } finally {
      setCheckingOut(false);
    }
  };

  const lowStockCount = stock.filter(
    (i) => (Number(i.quantity) || 0) <= (Number(i.reorderLevel) || 10)
  ).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Boxes className="text-emerald-600 dark:text-emerald-400" size={24} />
            Pharmacy Stock &amp; POS
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            SKUs: <strong>{stock.length}</strong> | Low/Out of stock alerts:{" "}
            <strong className="text-amber-600 dark:text-amber-400">{lowStockCount}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchStock}
            disabled={loading}
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Refresh stock"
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

      {/* Main Split: Stock List (left) + POS Cart (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Inventory List */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 text-slate-400" size={15} />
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
                ["expiring", "Expiring ≤60d"],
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
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">Batch / Exp</th>
                  <th className="px-3 py-2.5">Qty</th>
                  <th className="px-3 py-2.5">Price</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      <Loader2 className="animate-spin inline mr-2" size={16} />
                      Loading stock...
                    </td>
                  </tr>
                ) : filteredStock.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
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
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {item.sku || "NO-SKU"} · {item.dosageForm || "Unit"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div className="font-mono">{item.batchNo || "—"}</div>
                          <div
                            className={
                              expDays !== null && expDays <= 60
                                ? "text-amber-600 dark:text-amber-400 font-semibold"
                                : "text-slate-400"
                            }
                          >
                            {item.expiryDate ? String(item.expiryDate).slice(0, 10) : "—"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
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
                        <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                          {formatMoney(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => addToCart(item)}
                              disabled={qty <= 0}
                              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              + Cart
                            </button>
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
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* POS Checkout Panel */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm lg:sticky lg:top-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ShoppingCart size={17} className="text-blue-600 dark:text-blue-400" />
              Dispensing POS ({cart.reduce((s, c) => s + c.qty, 0)})
            </h3>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-[11px] text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Patient / Client ID</label>
              <input
                type="text"
                placeholder="Optional"
                value={patientRef}
                onChange={(e) => setPatientRef(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={inputCls}
              >
                <option value="M-Pesa">M-Pesa</option>
                <option value="Cash">Cash</option>
                <option value="Insurance / SHA">Insurance / SHA</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>

          {cart.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Click <strong>+ Cart</strong> on any stock item to start a sale.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {cart.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-500">
                      {formatMoney(c.unitPrice)} ea · max {c.maxQty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min="1"
                      max={c.maxQty}
                      value={c.qty}
                      onChange={(e) => updateCartQty(c.id, e.target.value)}
                      className="w-14 px-2 py-1 text-center rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeFromCart(c.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyVat}
                  onChange={(e) => setApplyVat(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Apply 16% VAT to all items
              </label>
              <div className="flex items-center gap-1">
                <span className="text-slate-500">Disc:</span>
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-20 px-2 py-1 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-right"
                />
              </div>
            </div>

            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span>{formatMoney(totals.subtotal)}</span>
            </div>
            {totals.vat > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>VAT (16%)</span>
                <span>{formatMoney(totals.vat)}</span>
              </div>
            )}
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span>-{formatMoney(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200 dark:border-slate-700">
              <span>Total Due</span>
              <span>{formatMoney(totals.total)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || checkingOut}
            onClick={handleCheckout}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            {checkingOut ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <CreditCard size={15} />
            )}
            {checkingOut ? "Processing Sale..." : `Complete Sale (${formatMoney(totals.total)})`}
          </button>

          {/* Last Receipt Preview + Isolated Print */}
          {receipt && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 space-y-2 text-xs">
              <div ref={receiptRef} className="bg-white dark:bg-slate-900 print:bg-white text-slate-900 dark:text-slate-100 print:text-slate-900 p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between font-bold border-b border-slate-200 pb-1">
                  <span className="flex items-center gap-1 text-emerald-700">
                    <PackageCheck size={14} /> Receipt #{receipt.receiptNo}
                  </span>
                  <span className="text-[10px] font-normal">{receipt.paymentMethod}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  Patient: {receipt.patientId} · {new Date(receipt.createdAt).toLocaleString()}
                </div>
                {receipt.items.map((row) => (
                  <div key={row.id} className="flex justify-between text-[11px]">
                    <span>
                      {row.name} × {row.qty}
                    </span>
                    <span className="font-semibold">{formatMoney(row.qty * row.unitPrice)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold border-t border-slate-200 pt-1">
                  <span>Total Paid</span>
                  <span>{formatMoney(receipt.total)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="w-full py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={13} /> Print Receipt
              </button>
            </div>
          )}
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

export default PharmacyStockPOS;