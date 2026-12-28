import React, { useEffect, useState } from "react";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import api from "../services/api";

const FIELDS = [
  {
    key: "clinicName",
    label: "Clinic name",
    required: true,
    span: 2,
    placeholder: "e.g. Migad Medical Centre",
  },
  {
    key: "address",
    label: "Address / location",
    span: 2,
    placeholder: "Street, town",
  },
  { key: "phoneNo", label: "Phone number", type: "tel", placeholder: "07XXXXXXXX" },
  { key: "email", label: "Email", type: "email", placeholder: "admin@clinic.com" },
  { key: "regNo", label: "Facility Reg / Licence no.", placeholder: "KMPDC / Reg No." },
  { key: "pin", label: "KRA PIN", placeholder: "Optional" },
  {
    key: "footerNote",
    label: "Receipt footer note",
    span: 2,
    textarea: true,
    placeholder: "Printed at the bottom of receipts",
  },
];

const inputCls =
  "w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition";

const authHeaders = () => {
  const token =
    localStorage.getItem("token") || sessionStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const empty = Object.fromEntries(FIELDS.map((f) => [f.key, ""]));

const ClinicInfo = () => {
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get("/clinic/staff", {
          params: { type: "info" },
          headers: authHeaders(),
        });

        const raw = res.data?.info || res.data || {};
        const picked = {
          clinicName: raw.clinicName || raw.name || "",
          address: raw.address || "",
          phoneNo: raw.phoneNo || raw.phone || "",
          email: raw.email || "",
          regNo: raw.regNo || raw.licenseNo || "",
          pin: raw.pin || "",
          footerNote: raw.footerNote || "",
        };

        if (!cancelled) {
          setForm(picked);
          setSaved(picked);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Failed to load clinic info."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = FIELDS.some((f) => form[f.key] !== saved[f.key]);

  const handleChange = (key, value) => {
    setForm((p) => ({ ...p, [key]: value }));
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.put(
        "/clinic/staff",
        {
          type: "update_info",
          clinicName: form.clinicName.trim(),
          name: form.clinicName.trim(),
          address: form.address.trim(),
          phoneNo: form.phoneNo.trim(),
          email: form.email.trim(),
          regNo: form.regNo.trim(),
          pin: form.pin.trim(),
          footerNote: form.footerNote.trim(),
        },
        {
          params: { type: "update_info" },
          headers: authHeaders(),
        }
      );

      setSaved(form);
      setSuccess("Clinic information saved.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save clinic info.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-slate-900 dark:text-slate-100"
    >
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Clinic information
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          These details appear on receipts, reports, and printed records.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="animate-spin inline-block mr-2" size={16} />{" "}
          Loading...
        </div>
      ) : (
        <div className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
            >
              <AlertCircle size={16} /> {error}
            </div>
          )}
          {success && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2"
            >
              <CheckCircle2 size={16} /> {success}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map((f) => (
              <div key={f.key} className={f.span === 2 ? "sm:col-span-2" : ""}>
                <label
                  htmlFor={`ci-${f.key}`}
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  {f.label}
                  {f.required && <span className="text-red-500"> *</span>}
                </label>
                {f.textarea ? (
                  <textarea
                    id={`ci-${f.key}`}
                    rows={2}
                    value={form[f.key]}
                    placeholder={f.placeholder}
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    className={inputCls}
                  />
                ) : (
                  <input
                    id={`ci-${f.key}`}
                    type={f.type || "text"}
                    value={form[f.key]}
                    required={f.required}
                    placeholder={f.placeholder}
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    className={inputCls}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => {
                setForm(saved);
                setSuccess("");
              }}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Discard changes
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
};

export default ClinicInfo;