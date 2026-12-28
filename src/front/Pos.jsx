import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  ShoppingCart,
  Trash2,
  CreditCard,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
  Smartphone,
  Banknote,
  ShieldCheck,
  Pill,
  User,
} from "lucide-react";
import api from "../services/api";
import ReceiptModal from "./PharmaReceipt";

const LOW_STOCK_THRESHOLD = 5;

const PAYMENT_METHODS = [
  { value: "M-Pesa", label: "M-Pesa", icon: Smartphone },
  { value: "Cash", label: "Cash", icon: Banknote },
  { value: "Insurance / SHA", label: "Insurance / SHA", icon: ShieldCheck },
  { value: "Card", label: "Card", icon: CreditCard },
];

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition";

const labelCls =
  "block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5";

const cardCls =
  "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm";

function getAuthHeaders() {
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `KES ${n.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function readCachedStock() {
  try {
    const raw = sessionStorage.getItem("pharmacy_stock_cache_v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.rows) ? parsed.rows : null;
  } catch {
    return null;
  }
}

const PharmacyPOS = ({ stockCatalog = null, onSaleComplete }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [cart, setCart] = useState([]);
  const [patientRef, setPatientRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [discount, setDiscount] = useState("0");
  const [applyVat, setApplyVat] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [receipt, setReceipt] = useState(null);

  // Debounced lookup: uses provided/cached catalog first (0 reads), else hits backend search
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchError("");
      return;
    }

    const timer = setTimeout(async () => {
      const lower = q.toLowerCase();
      const localPool =
        Array.isArray(stockCatalog) && stockCatalog.length > 0
          ? stockCatalog
          : readCachedStock();

      if (localPool) {
        setResults(
          localPool
            .filter(
              (item) =>
                (item.name || "").toLowerCase().includes(lower) ||
                (item.genericName || "").toLowerCase().includes(lower) ||
                (item.sku || "").toLowerCase().includes(lower)
            )
            .slice(0, 12)
        );
        return;
      }

      setSearching(true);
      setSearchError("");
      try {
        const res = await api.get("/clinic/staff?type=list_stock", {
          params: { q, limit: 12 },
          headers: getAuthHeaders(),
        });
        const rows = res.data?.records ?? res.data?.items ?? res.data ?? [];
        setResults(Array.isArray(rows) ? rows : []);
      } catch (err) {
        setSearchError(err.response?.data?.message || "Failed to search medications.");
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, stockCatalog]);

  const addToCart = (item) => {
    const available = Number(item.quantity) || 0;
    if (available <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.id === item.id ? { ...c, qty: Math.min(available, c.qty + 1) } : c
        );
      }
      return [
        ...prev,
        {
          id: item.id,
          sku: item.sku || "",
          name: item.name,
          unitPrice: Number(item.unitPrice) || 0,
          taxable: Boolean(item.taxable),
          maxQty: available,
          qty: 1,
        },
      ];
    });
    setQuery("");
    setResults([]);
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

  const removeFromCart = (id) => setCart((prev) => prev.filter((row) => row.id !== id));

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

  const itemCount = cart.reduce((s, c) => s + c.qty, 0);

  const handleCheckout = async () => {
    if (cart.length === 0 || checkingOut) return;
    setCheckingOut(true);
    setCheckoutError("");

    const payload = {
      action: "checkout",
      patientId: patientRef.trim() || null,
      paymentMethod,
      applyVat,
      discount: totals.discount,
      items: cart.map((c) => ({
        stockId: c.id,
        sku: c.sku,
        name: c.name,
        qty: c.qty,
        unitPrice: c.unitPrice,
      })),
    };

    try {
      const res = await api.post("/clinic/staff?type=checkout", payload, {
        headers: getAuthHeaders(),
      });
      const receiptNo = res.data?.receiptNo || `RX-${Date.now().toString().slice(-6)}`;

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
      setPatientRef("");
      onSaleComplete?.(payload.items);
    } catch (err) {
      setCheckoutError(err.response?.data?.message || err.message || "POS checkout failed.");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto text-slate-900 dark:text-slate-100 space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <ShoppingCart size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold leading-tight">Pharmacy Point of Sale</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search stock, build the order and complete the sale.
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Current order</div>
          <div className="text-sm font-bold tabular-nums">
            {itemCount} item{itemCount === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        {/* ============ LEFT: search + cart ============ */}
        <div className="space-y-5">
          {/* Search */}
          <div className={`${cardCls} p-4 relative`}>
            <label htmlFor="pos-search" className={labelCls}>
              Find medication
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                id="pos-search"
                type="text"
                value={query}
                autoComplete="off"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) {
                    e.preventDefault();
                    addToCart(results[0]);
                  }
                  if (e.key === "Escape") {
                    setQuery("");
                    setResults([]);
                  }
                }}
                placeholder="Search by name, generic name or SKU (press Enter to add the first match)"
                className={`${inputCls} pl-9 pr-9 py-2.5`}
              />
              {searching && (
                <Loader2
                  size={16}
                  className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              )}
            </div>

            {searchError && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-2">{searchError}</p>
            )}

            {query.trim().length >= 2 && !searching && !searchError && results.length === 0 && (
              <p className="text-xs text-slate-500 mt-2">No matching stock found.</p>
            )}

            {results.length > 0 && (
              <div className="absolute left-4 right-4 top-[calc(100%-0.5rem)] z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {results.map((item, i) => {
                  const qty = Number(item.quantity) || 0;
                  const out = qty <= 0;
                  const low = !out && qty <= LOW_STOCK_THRESHOLD;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={out}
                      onClick={() => addToCart(item)}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        i === 0 ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-8 w-8 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center">
                          <Pill size={15} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.genericName ? `${item.genericName} · ` : ""}
                            <span className="font-mono">{item.sku || "NO-SKU"}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold tabular-nums">{formatMoney(item.unitPrice)}</div>
                        <div
                          className={`text-[11px] font-medium ${
                            out
                              ? "text-red-600"
                              : low
                              ? "text-amber-600"
                              : "text-slate-500"
                          }`}
                        >
                          {out ? "Out of stock" : low ? `Low stock: ${qty}` : `In stock: ${qty}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cart */}
          <div className={cardCls}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold">Order items</h3>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="py-14 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
                  <ShoppingCart size={20} />
                </div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">The order is empty</p>
                <p className="text-xs text-slate-400 mt-0.5">Search above to add medications.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[11px] uppercase tracking-wide text-slate-500 bg-slate-50 dark:bg-slate-800/50">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Item</th>
                      <th className="px-3 py-2 text-center font-semibold">Qty</th>
                      <th className="px-4 py-2 text-right font-semibold">Total</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cart.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{c.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatMoney(c.unitPrice)} each
                            {c.taxable && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                                VAT
                              </span>
                            )}
                            <span className="ml-1.5 text-slate-400">· max {c.maxQty}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden">
                            <button
                              type="button"
                              aria-label={`Decrease ${c.name}`}
                              onClick={() => updateCartQty(c.id, c.qty - 1)}
                              className="h-8 w-8 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Minus size={14} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              max={c.maxQty}
                              value={c.qty}
                              onChange={(e) => updateCartQty(c.id, e.target.value)}
                              className="w-12 h-8 text-center text-sm bg-transparent border-x border-slate-300 dark:border-slate-700 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              aria-label={`Increase ${c.name}`}
                              disabled={c.qty >= c.maxQty}
                              onClick={() => updateCartQty(c.id, c.qty + 1)}
                              className="h-8 w-8 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatMoney(c.unitPrice * c.qty)}
                        </td>
                        <td className="pr-3">
                          <button
                            type="button"
                            aria-label={`Remove ${c.name}`}
                            onClick={() => removeFromCart(c.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ============ RIGHT: checkout panel ============ */}
        <aside className={`${cardCls} lg:sticky lg:top-4 overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold">Checkout</h3>
          </div>

          <div className="p-5 space-y-5">
            {/* Customer */}
            <div>
              <label htmlFor="pos-patient" className={labelCls}>
                Patient / client ID
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  id="pos-patient"
                  type="text"
                  placeholder="Optional, blank for walk-in"
                  value={patientRef}
                  onChange={(e) => setPatientRef(e.target.value)}
                  className={`${inputCls} pl-9`}
                />
              </div>
            </div>

            {/* Payment method */}
            <div>
              <span className={labelCls}>Payment method</span>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map(({ value, label, icon: Icon }) => {
                  const active = paymentMethod === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPaymentMethod(value)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold text-left transition cursor-pointer ${
                        active
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <Icon size={15} className="shrink-0" />
                      <span className="leading-tight">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Adjustments */}
            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">Apply 16% VAT to all items</span>
                <input
                  type="checkbox"
                  checked={applyVat}
                  onChange={(e) => setApplyVat(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
              </label>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label htmlFor="pos-discount" className="text-slate-700 dark:text-slate-300">
                  Discount
                </label>
                <div className="relative w-32">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">KES</span>
                  <input
                    id="pos-discount"
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className={`${inputCls} pl-10 text-right tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Totals */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(totals.subtotal)}</span>
              </div>
              {totals.vat > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>VAT (16%)</span>
                  <span className="tabular-nums">{formatMoney(totals.vat)}</span>
                </div>
              )}
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatMoney(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 mt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-sm font-semibold">Total due</span>
                <span className="text-2xl font-extrabold tabular-nums">{formatMoney(totals.total)}</span>
              </div>
            </div>

            {checkoutError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-start gap-2"
              >
                <AlertCircle size={15} className="shrink-0 mt-px" />
                {checkoutError}
              </div>
            )}

            <button
              type="button"
              disabled={cart.length === 0 || checkingOut}
              onClick={handleCheckout}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              {checkingOut ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
              {checkingOut ? "Processing sale..." : `Complete sale · ${formatMoney(totals.total)}`}
            </button>
          </div>
        </aside>
      </div>

      {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
};

export default PharmacyPOS;