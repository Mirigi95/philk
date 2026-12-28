import { useState } from "react";
import {
  Boxes,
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

const inputCls =
  "w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-all";

const labelCls =
  "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1";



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

export {StockFormModal}