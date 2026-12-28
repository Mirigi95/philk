import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
} from "firebase/auth";
import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  Activity,
  UserCheck,
  Stethoscope,
  Pill,
  FlaskConical,
  CalendarClock,
} from "lucide-react";
import { auth } from "../fb/init";
import api from "../services/api";
import logo from "../migad.png";

const SERVICES = [
  {
    icon: Stethoscope,
    title: "Consultations & EMR",
    desc: "Vitals, ICD-10 diagnosis & clinical notes",
  },
  {
    icon: Pill,
    title: "Pharmacy & POS",
    desc: "Batch stock tracking, prescriptions & receipts",
  },
  {
    icon: FlaskConical,
    title: "Laboratory & LOINC",
    desc: "Test orders, panels & flagged results",
  },
  {
    icon: CalendarClock,
    title: "Scheduling & Billing",
    desc: "Appointments, insurance & M-Pesa/cash sales",
  },
];

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const resetTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const processServerAuth = async (token) => {
    sessionStorage.setItem("token", token);

    const res = await api.post(
      "/auth",
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const { role, clientId, facility, name } = res.data || {};

    sessionStorage.setItem("role", role || "");
    sessionStorage.setItem("facility", facility || "");
    sessionStorage.setItem("clientId", clientId || "");
    sessionStorage.setItem("userName", name || "");

    navigate(role === "Admin" ? "/" : "/dashboard", { replace: true });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim() || !password) {
      setError("All fields are required.");
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const token = await cred.user.getIdToken();
      await processServerAuth(token);
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password.");
      setPassword("");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setMessage("");
    setLoading(true);
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const token = await result.user.getIdToken();
      await processServerAuth(token);
    } catch {
      setError("Google Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("Reset link sent! Check your inbox.");
      resetTimerRef.current = setTimeout(() => setIsResetMode(false), 3000);
    } catch {
      setError("Failed to send reset email. Verify your address.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* LEFT SIDE: Branding & Services Panel */}
      <div className="hidden md:flex md:w-1/2 bg-blue-700 dark:bg-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden border-r border-blue-600/30 dark:border-slate-800">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-blue-600/50 dark:bg-blue-600/15 pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-80 h-80 rounded-full bg-blue-800/50 dark:bg-emerald-600/10 pointer-events-none" />

        {/* Logo */}
        <div className="relative z-10 flex items-center">
          <div className="bg-white/95 rounded-2xl px-6 py-3.5 shadow-lg">
            <img
              src={logo}
              alt="Migad Clinic"
              className="w-56 h-auto max-h-20 object-contain"
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="relative z-10 my-auto max-w-lg py-10 space-y-6">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight leading-tight mb-3">
              Streamlined Healthcare Management System
            </h1>
            <p className="text-blue-100 dark:text-slate-300 text-base leading-relaxed">
              Manage patient records, coordinate care, dispense medications, and
              process lab diagnostics from one unified clinical workspace.
            </p>
          </div>

          {/* Services We Offer */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-200 dark:text-blue-400">
              Services &amp; Modules
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SERVICES.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="bg-white/10 dark:bg-slate-800/70 border border-white/10 dark:border-slate-700/70 p-3.5 rounded-xl backdrop-blur-sm space-y-1"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Icon className="w-4 h-4 text-blue-200 dark:text-emerald-400 shrink-0" />
                    {title}
                  </div>
                  <p className="text-xs text-blue-100/90 dark:text-slate-400 leading-snug">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Trust / Security Badges */}
          <div className="flex flex-wrap gap-3 pt-1 text-xs text-blue-50 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 bg-white/10 dark:bg-slate-800/80 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-200 dark:text-blue-400" />
              Encrypted records
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 dark:bg-slate-800/80 px-3 py-1.5 rounded-full">
              <Activity className="w-3.5 h-3.5 text-blue-200 dark:text-emerald-400" />
              Real-time workflow
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 dark:bg-slate-800/80 px-3 py-1.5 rounded-full">
              <UserCheck className="w-3.5 h-3.5 text-blue-200 dark:text-purple-400" />
              Role-based access
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-xs text-blue-200 dark:text-slate-500">
          © {new Date().getFullYear()} Migad Clinic Management System. All rights
          reserved.
        </div>
      </div>

      {/* RIGHT SIDE: Login / Reset Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50/50 dark:bg-slate-950">
        <div className="w-full max-w-md">
          {/* Mobile Header Branding */}
          <div className="md:hidden flex justify-center mb-6">
            <div className="bg-white rounded-2xl px-6 py-4 shadow-sm border border-slate-100">
              <img
                src={logo}
                alt="Migad Clinic"
                className="w-52 h-auto max-h-20 object-contain"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-800">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                {isResetMode ? "Reset Password" : "Welcome Back"}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
                {isResetMode
                  ? "Enter your email to receive a recovery link"
                  : "Access your clinic administration portal"}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 bg-red-50 dark:bg-red-950/60 border-l-4 border-red-500 text-red-700 dark:text-red-300 text-sm rounded-r-lg"
              >
                {error}
              </div>
            )}
            {message && (
              <div
                role="status"
                className="mb-5 p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border-l-4 border-emerald-500 text-emerald-700 dark:text-emerald-300 text-sm rounded-r-lg"
              >
                {message}
              </div>
            )}

            {!isResetMode ? (
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    placeholder="doctor@migadclinic.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 px-4 py-3 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
                    required
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsResetMode(true)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 px-4 py-3 pr-11 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-lg shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="animate-spin w-5 h-5" />
                  ) : (
                    "Sign In to Portal"
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-5">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2"
                  >
                    Recovery Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    placeholder="Enter registered clinic email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 px-4 py-3 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-lg shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="animate-spin w-5 h-5" />
                  ) : (
                    "Send Reset Link"
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsResetMode(false)}
                  className="w-full flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-sm hover:text-slate-800 dark:hover:text-slate-200 transition-colors pt-2 cursor-pointer"
                >
                  <ArrowLeft size={16} /> Back to Login
                </button>
              </form>
            )}

            {!isResetMode && (
              <>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase tracking-wider">
                    <span className="px-3 bg-white dark:bg-slate-900 text-slate-400 font-medium">
                      Or continue with
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-all shadow-sm font-medium text-sm disabled:opacity-60 cursor-pointer"
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                    className="w-5 h-5"
                  />
                  Sign in with Google
                </button>
              </>
            )}

            <p className="text-center mt-6 text-sm text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?{" "}
              <Link
                to="/onboard"
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                Create Account
              </Link>
            </p>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Clinic Support:{" "}
                <a
                  href="mailto:danmirigi@outlook.com"
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  danmirigi@outlook.com
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;