import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Building2,
  CreditCard,
  AlertCircle,
} from "lucide-react";
import { auth } from "../fb/init";
import api from "../services/api";
import logo from "../migad.png";

const PLANS = [
  {
    id: "starter",
    name: "Starter Clinic",
    price: 2500,
    desc: "Consultations, EMR, Lab & Pharmacy POS",
  },
  {
    id: "pro",
    name: "Multi-Staff Pro",
    price: 5000,
    desc: "Unlimited staff, Z-Reports, Insurance & Analytics",
  },
];

const inputCls =
  "w-full bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500";
const labelCls =
  "block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5";

const Signup = () => {
  const navigate = useNavigate();
  const [step] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    clinicName: "",
    address: "",
    phoneNo: "",
    regNo: "",
    adminName: "",
    email: "",
    password: "",
    planId: "starter",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        form.email.trim(),
        form.password
      );
      const token = await cred.user.getIdToken();
      sessionStorage.setItem("token", token);

      const res = await api.post(
        "/auth/onboard",
        {
          clinicName: form.clinicName.trim(),
          address: form.address.trim(),
          phoneNo: form.phoneNo.trim(),
          regNo: form.regNo.trim(),
          name: form.adminName.trim() || form.clinicName.trim(),
          email: form.email.trim(),
          planId: form.planId,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const data = res.data || {};
      sessionStorage.setItem("role", data.role || "Admin");
      sessionStorage.setItem("clientId", data.clientId || "");
      sessionStorage.setItem("facility", data.facility || form.clinicName.trim());
      sessionStorage.setItem("userName", data.name || form.adminName.trim());
      sessionStorage.setItem(
        "subscriptionStatus",
        data.subscriptionStatus || "PENDING_PAYMENT"
      );

      navigate("/payment", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* LEFT SIDE: Branding & Steps */}
      <div className="hidden md:flex md:w-5/12 bg-blue-700 dark:bg-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden border-r border-blue-600/30 dark:border-slate-800">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-blue-600/50 dark:bg-blue-600/15 pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-80 h-80 rounded-full bg-blue-800/50 dark:bg-emerald-600/10 pointer-events-none" />

        <div className="relative z-10 flex items-center">
          <div className="bg-white/95 rounded-2xl px-6 py-3.5 shadow-lg">
            <img
              src={logo}
              alt="Migad Clinic"
              className="w-52 h-auto max-h-20 object-contain"
            />
          </div>
        </div>

        <div className="relative z-10 my-auto space-y-6 py-10">
          <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
            Onboard Your Clinic in Minutes
          </h1>
          <p className="text-blue-100 dark:text-slate-300 text-sm leading-relaxed">
            Register your facility details, complete the setup checkout, and get
            immediate access to EMR, Laboratory, Pharmacy POS, and Billing.
          </p>

          <div className="space-y-3 text-sm">
            <div
              className={`flex items-center gap-3 p-3.5 rounded-xl border ${
                step === 1
                  ? "bg-white/15 border-white/30 font-semibold"
                  : "bg-white/5 border-white/10 text-blue-100"
              }`}
            >
              <Building2 className="w-5 h-5 shrink-0" />
              <span>1. Clinic &amp; Registration Details</span>
            </div>
            <div
              className={`flex items-center gap-3 p-3.5 rounded-xl border ${
                step === 2
                  ? "bg-white/15 border-white/30 font-semibold"
                  : "bg-white/5 border-white/10 text-blue-100"
              }`}
            >
              <CreditCard className="w-5 h-5 shrink-0" />
              <span>2. Checkout &amp; Account Activation</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-blue-100 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            Verified registration keeps patient data isolated per facility
          </div>
        </div>

        <div className="relative z-10 text-xs text-blue-200 dark:text-slate-500">
          © {new Date().getFullYear()} Migad Clinic Management System.
        </div>
      </div>

      {/* RIGHT SIDE: Centered Form Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-slate-50/70 dark:bg-slate-950">
        <div className="md:hidden flex justify-center mb-6">
          <div className="bg-white rounded-2xl px-6 py-3 shadow-sm border border-slate-100">
            <img
              src={logo}
              alt="Migad Clinic"
              className="w-44 h-auto max-h-16 object-contain"
            />
          </div>
        </div>

        <div className="w-full max-w-lg bg-white dark:bg-slate-900 p-7 sm:p-8 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <img src={logo} alt="Migad Clinic" className="h-9 object-contain" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full shrink-0">
              <Building2 size={13} /> Payment required to unlock
            </span>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Register Your Clinic
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Create your account now; you&apos;ll be redirected to checkout
              before entering the dashboard.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2"
            >
              <AlertCircle size={15} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className={labelCls}>Clinic Name *</label>
                <input
                  type="text"
                  name="clinicName"
                  value={form.clinicName}
                  onChange={handleChange}
                  placeholder="e.g. Migad Medical Clinic"
                  className={inputCls}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address *</label>
                <input
                  type="text"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Town, building, street"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Phone Number *</label>
                <input
                  type="tel"
                  name="phoneNo"
                  value={form.phoneNo}
                  onChange={handleChange}
                  placeholder="07XXXXXXXX"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Reg No. *</label>
                <input
                  type="text"
                  name="regNo"
                  value={form.regNo}
                  onChange={handleChange}
                  placeholder="KMPDC / Reg No."
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Admin Name</label>
                <input
                  type="text"
                  name="adminName"
                  value={form.adminName}
                  onChange={handleChange}
                  placeholder="Dr. Jane Doe"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Plan</label>
                <select
                  name="planId"
                  value={form.planId}
                  onChange={handleChange}
                  className={inputCls}
                >
                  {PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (KES {p.price.toLocaleString("en-KE")}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Email *</label>
                <input
                  type="email"
                  autoComplete="new-email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="admin@clinic.com"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Min 6 characters"
                    className={`${inputCls} pr-10`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="animate-spin w-4 h-4" />
              ) : (
                "Create Account & Proceed to Payment"
              )}
            </button>
          </form>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Already registered?{" "}
            <Link
              to="/login"
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;