import React, { useEffect, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { PackageCheck, Printer, X } from "lucide-react";

const num = (n) =>
  (Number(n) || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatMoney = (n) => `KES ${num(n)}`;

const formatDateTime = (v) => {
  const d = v?.seconds ? new Date(v.seconds * 1000) : new Date(v);
  if (isNaN(d.getTime())) return { date: "—", time: "" };
  return {
    date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  };
};

// Dashed rule used between receipt sections
const Rule = ({ strong = false }) => (
  <div
    className={`my-2 border-t ${strong ? "border-solid border-black" : "border-dashed border-neutral-400"}`}
  />
);

const Row = ({ label, value, bold = false, className = "" }) => (
  <div className={`flex justify-between gap-3 ${bold ? "font-bold" : ""} ${className}`}>
    <span>{label}</span>
    <span className="tabular-nums whitespace-nowrap">{value}</span>
  </div>
);

/**
 * Optional props:
 *  business: { name, address, phone, pin }   - printed in the header
 *  footerNote: string                        - printed at the bottom
 * Optional receipt fields: cashier, amountTendered, change
 */
const ReceiptModal = ({
  receipt,
  onClose,
  business = {},
  footerNote = "Goods sold are not returnable unless faulty or expired.",
}) => {
  const receiptRef = useRef(null);

  const handlePrintReceipt = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Pharmacy-Receipt-${receipt?.receiptNo || Date.now()}`,
    pageStyle: `
      @page { size: 80mm auto; margin: 3mm; }
      html, body { margin: 0; padding: 0; background: #fff; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .receipt-paper { width: 100% !important; max-width: none !important; box-shadow: none !important; padding: 0 !important; }
    `,
  });

  useEffect(() => {
    if (!receipt) return;
    const onKeyDown = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const items = receipt.items || [];
  const totalQty = items.reduce((s, r) => s + (Number(r.qty) || 0), 0);
  const { date, time } = formatDateTime(receipt.createdAt);
  const method = (receipt.paymentMethod || "").toString();

  const zigzag = (dir) => ({
    height: 8,
    backgroundImage:
      dir === "top"
        ? "linear-gradient(135deg, #fff 25%, transparent 25%), linear-gradient(225deg, #fff 25%, transparent 25%)"
        : "linear-gradient(45deg, #fff 25%, transparent 25%), linear-gradient(315deg, #fff 25%, transparent 25%)",
    backgroundSize: "10px 10px",
    backgroundPosition: dir === "top" ? "0 0" : "0 0",
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div
        className="w-full max-w-sm max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <div
            id="receipt-modal-title"
            className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-400"
          >
            <PackageCheck size={17} />
            Payment received
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            aria-label="Close receipt modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable paper preview */}
        <div className="flex-1 overflow-y-auto bg-slate-200 dark:bg-slate-950 px-5 py-5">
          <div className="mx-auto w-75.5 max-w-full drop-shadow-lg">
            <div style={zigzag("top")} className="bg-transparent" />

            {/* ===== Printable receipt (always light, like real paper) ===== */}
            <div
              ref={receiptRef}
              className="receipt-paper bg-white text-black px-4 py-3 font-mono text-[11px] leading-[1.45]"
            >
              {/* Header */}
              <div className="text-center">
                <div className="text-[15px] font-extrabold tracking-wide uppercase">
                  {business.name || "Pharmacy"}
                </div>
                {business.address && <div>{business.address}</div>}
                {business.phone && <div>Tel: {business.phone}</div>}
                {business.pin && <div>PIN: {business.pin}</div>}
                <div className="mt-2 inline-block border border-black px-3 py-0.5 text-[10px] font-bold tracking-[0.2em] uppercase">
                  Sales Receipt
                </div>
              </div>

              <Rule />

              {/* Meta */}
              <div className="space-y-0.5">
                <Row label="Receipt no." value={`#${receipt.receiptNo}`} bold />
                <Row label="Date" value={date} />
                <Row label="Time" value={time} />
                <Row label="Patient" value={receipt.patientId || "Walk-in"} />
                {receipt.cashier && <Row label="Served by" value={receipt.cashier} />}
              </div>

              <Rule />

              {/* Items */}
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider">
                <span>Item</span>
                <span>Amount (KES)</span>
              </div>
              <Rule />

              <div className="space-y-1.5">
                {items.length === 0 && <div className="text-center">No items</div>}
                {items.map((row, idx) => (
                  <div key={row.id || row.stockId || idx}>
                    <div className="font-semibold wrap-break-word">{row.name}</div>
                    <div className="flex justify-between text-neutral-700">
                      <span>
                        {row.qty} × {num(row.unitPrice)}
                      </span>
                      <span className="tabular-nums font-semibold text-black">
                        {num((Number(row.qty) || 0) * (Number(row.unitPrice) || 0))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <Rule />

              {/* Totals */}
              <div className="space-y-0.5">
                <Row
                  label={`Items (${items.length}) · Qty`}
                  value={totalQty}
                  className="text-neutral-700"
                />
                {typeof receipt.subtotal === "number" && (
                  <Row label="Subtotal" value={num(receipt.subtotal)} />
                )}
                {receipt.vat > 0 && <Row label="VAT (16%)" value={num(receipt.vat)} />}
                {receipt.discount > 0 && (
                  <Row label="Discount" value={`-${num(receipt.discount)}`} />
                )}
              </div>

              <Rule strong />
              <div className="flex justify-between items-baseline text-[15px] font-extrabold">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatMoney(receipt.total)}</span>
              </div>
              <Rule strong />

              {/* Payment */}
              <div className="space-y-0.5">
                <Row label="Paid by" value={method.toUpperCase() || "—"} bold />
                {receipt.amountTendered != null && (
                  <Row label="Tendered" value={num(receipt.amountTendered)} />
                )}
                {receipt.change != null && <Row label="Change" value={num(receipt.change)} />}
              </div>

              <Rule />

              {/* Footer */}
              <div className="text-center space-y-1 pb-1">
                <div className="font-bold">Thank you. Get well soon!</div>
                {footerNote && <div className="text-[10px] text-neutral-600">{footerNote}</div>}
                <div className="text-[9px] text-neutral-500 pt-1">
                  Keep this receipt for refunds and insurance claims.
                </div>
              </div>
            </div>
            {/* ===== end printable ===== */}

            <div style={zigzag("bottom")} className="bg-transparent" />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 px-5 py-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;