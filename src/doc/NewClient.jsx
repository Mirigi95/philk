import React, { useState, useMemo } from "react";
import {
  User,
  Phone,
  MapPin,
  Calendar,
  Activity,
  Heart,
  Thermometer,
  Wind,
  Save,
  ArrowLeft,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import api from "../services/api";

const INITIAL_FORM = {
  clientId: "",
  fullName: "",
  idNo: "",
  phone: "",
  address: "",
  dob: "",
  age: "",
  // Minor / Guardian
  isMinor: false,
  parentName: "",
  parentPhone: "",
  guardianRelationship: "Parent",
  // Insurance
  hasInsurance: false,
  insuranceProvider: "",
  insurancePolicyNo: "",
  insuranceMemberId: "",
  // Vitals
  bloodPressure: "",
  oxygenSaturation: "",
  painLevel: "0",
  pulse: "",
  respiratoryRate: "",
  temperature: "",
};

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all";

const iconInputCls =
  "w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all";

const labelCls =
  "block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1";

function calculateAgeFromDob(dobStr) {
  if (!dobStr) return null;
  const birthDate = new Date(dobStr);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

const NewClient = ({ onCancel, onSuccess }) => {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const computedAge = useMemo(() => {
    const parsed = Number(formData.age);
    if (formData.age !== "" && !Number.isNaN(parsed)) return parsed;
    return calculateAgeFromDob(formData.dob);
  }, [formData.age, formData.dob]);

  const isMinorEffective =
    formData.isMinor || (computedAge !== null && computedAge < 18);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === "checkbox") {
      setFormData((prev) => ({
        ...prev,
        [name]: checked,
        ...(name === "hasInsurance" && !checked
          ? { insuranceProvider: "", insurancePolicyNo: "", insuranceMemberId: "" }
          : {}),
      }));
      return;
    }

    if (name === "dob" && value) {
      const age = calculateAgeFromDob(value);
      setFormData((prev) => ({
        ...prev,
        dob: value,
        age: age !== null ? String(age) : "",
        isMinor: age !== null ? age < 18 : prev.isMinor,
      }));
      return;
    }

    if (name === "age") {
      const ageNum = Number(value);
      setFormData((prev) => ({
        ...prev,
        age: value,
        isMinor: value !== "" && !Number.isNaN(ageNum) ? ageNum < 18 : prev.isMinor,
      }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!formData.clientId.trim() || !formData.fullName.trim()) {
      setError("Client ID and Full Name are required.");
      return;
    }

    if (!isMinorEffective && !formData.idNo.trim()) {
      setError("National ID / Passport is required for adult patients.");
      return;
    }

    if (isMinorEffective && !formData.parentPhone.trim()) {
      setError("Parent / Guardian phone number is required for minor patients.");
      return;
    }

    if (formData.hasInsurance && !formData.insuranceProvider.trim()) {
      setError("Please select or enter an insurance provider.");
      return;
    }

    setLoading(true);

    const payload = {
      ...formData,
      isMinor: isMinorEffective,
      parentName: isMinorEffective ? formData.parentName.trim() : "",
      parentPhone: isMinorEffective ? formData.parentPhone.trim() : "",
      guardianRelationship: isMinorEffective ? formData.guardianRelationship : "",
      insuranceProvider: formData.hasInsurance ? formData.insuranceProvider : "",
      insurancePolicyNo: formData.hasInsurance
        ? formData.insurancePolicyNo.trim()
        : "",
      insuranceMemberId: formData.hasInsurance
        ? formData.insuranceMemberId.trim()
        : "",
    };

    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");

      const response = await api.post("/clinic/clients", payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const result = response.data;
      setSuccessMsg("Client record saved successfully!");
      onSuccess?.(result.client || result);
      setFormData(INITIAL_FORM);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Failed to create client";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-sm p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <User className="text-blue-600 dark:text-blue-400" size={22} />
            Add New Client
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Register a new patient, guardian/insurance info, and initial vital signs
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg transition-colors"
          >
            <ArrowLeft size={14} /> Back
          </button>
        )}
      </div>

      {/* Notifications */}
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
        >
          <ShieldAlert size={18} className="shrink-0" />
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm"
        >
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION 1: Personal Identification */}
        <div>
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-4 flex items-center gap-2">
            <FileText size={16} className="text-slate-400 dark:text-slate-500" />
            Personal Identification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="client-id" className={labelCls}>
                Client ID <span className="text-red-500">*</span>
              </label>
              <input
                id="client-id"
                type="text"
                name="clientId"
                placeholder="e.g. PHIL/25/004"
                value={formData.clientId}
                onChange={handleChange}
                required
                className={inputCls}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="client-name" className={labelCls}>
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="client-name"
                type="text"
                name="fullName"
                placeholder="e.g. PHILEMON NYAKUNDI"
                value={formData.fullName}
                onChange={handleChange}
                required
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="client-id-no" className={labelCls}>
                National ID / Passport{" "}
                {!isMinorEffective && <span className="text-red-500">*</span>}
              </label>
              <input
                id="client-id-no"
                type="text"
                name="idNo"
                placeholder={isMinorEffective ? "Optional for minor" : "e.g. 36714489"}
                value={formData.idNo}
                onChange={handleChange}
                required={!isMinorEffective}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="client-phone" className={labelCls}>
                Phone Number {isMinorEffective && "(Optional)"}
              </label>
              <div className="relative">
                <Phone
                  size={14}
                  className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                />
                <input
                  id="client-phone"
                  type="tel"
                  name="phone"
                  placeholder="0740875749"
                  value={formData.phone}
                  onChange={handleChange}
                  className={iconInputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="client-address" className={labelCls}>
                Address / Location
              </label>
              <div className="relative">
                <MapPin
                  size={14}
                  className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                />
                <input
                  id="client-address"
                  type="text"
                  name="address"
                  placeholder="e.g. Thika / Kisii Est"
                  value={formData.address}
                  onChange={handleChange}
                  className={iconInputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="client-dob" className={labelCls}>
                Date of Birth
              </label>
              <div className="relative">
                <Calendar
                  size={14}
                  className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                />
                <input
                  id="client-dob"
                  type="date"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className={iconInputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="client-age" className={labelCls}>
                Age
              </label>
              <input
                id="client-age"
                type="number"
                min="0"
                max="130"
                name="age"
                placeholder="26"
                value={formData.age}
                onChange={handleChange}
                className={`${inputCls} bg-slate-50 dark:bg-slate-800`}
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Minor & Guardian Details */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Users size={16} className="text-amber-500 dark:text-amber-400" />
              Minor &amp; Guardian Details
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-1.5 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                name="isMinor"
                checked={isMinorEffective}
                onChange={handleChange}
                className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              />
              Patient is a Minor (&lt; 18 yrs)
            </label>
          </div>

          {isMinorEffective && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/70">
              <div>
                <label htmlFor="parent-name" className={labelCls}>
                  Parent / Guardian Name
                </label>
                <input
                  id="parent-name"
                  type="text"
                  name="parentName"
                  placeholder="e.g. Mary Nyakundi"
                  value={formData.parentName}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="parent-phone" className={labelCls}>
                  Parent / Guardian Phone <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone
                    size={14}
                    className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                  />
                  <input
                    id="parent-phone"
                    type="tel"
                    name="parentPhone"
                    placeholder="0712345678"
                    value={formData.parentPhone}
                    onChange={handleChange}
                    required={isMinorEffective}
                    className={iconInputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="guardian-rel" className={labelCls}>
                  Relationship
                </label>
                <select
                  id="guardian-rel"
                  name="guardianRelationship"
                  value={formData.guardianRelationship}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="Parent">Parent</option>
                  <option value="Mother">Mother</option>
                  <option value="Father">Father</option>
                  <option value="Legal Guardian">Legal Guardian</option>
                  <option value="Grandparent">Grandparent</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: Insurance Coverage */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck size={16} className="text-blue-600 dark:text-blue-400" />
              Insurance / Cover
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-3 py-1.5 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                name="hasInsurance"
                checked={formData.hasInsurance}
                onChange={handleChange}
                className="rounded border-blue-300 text-blue-600 focus:ring-blue-500"
              />
              Patient Has Insurance
            </label>
          </div>

          {formData.hasInsurance && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div>
                <label htmlFor="insurance-provider" className={labelCls}>
                  Insurer / Scheme <span className="text-red-500">*</span>
                </label>
                <select
                  id="insurance-provider"
                  name="insuranceProvider"
                  value={formData.insuranceProvider}
                  onChange={handleChange}
                  required={formData.hasInsurance}
                  className={inputCls}
                >
                  <option value="">Select insurer</option>
                  <option value="SHA">SHA (Social Health Authority)</option>
                  <option value="Jubilee">Jubilee Health</option>
                  <option value="AAR">AAR Insurance</option>
                  <option value="CIC">CIC Insurance</option>
                  <option value="Britam">Britam</option>
                  <option value="APA">APA Insurance</option>
                  <option value="UAP Old Mutual">UAP Old Mutual</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="insurance-member-id" className={labelCls}>
                  Member / SHA No.
                </label>
                <input
                  id="insurance-member-id"
                  type="text"
                  name="insuranceMemberId"
                  placeholder="e.g. SHA-12345678"
                  value={formData.insuranceMemberId}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="insurance-policy" className={labelCls}>
                  Policy / Scheme Number
                </label>
                <input
                  id="insurance-policy"
                  type="text"
                  name="insurancePolicyNo"
                  placeholder="e.g. POL-998877"
                  value={formData.insurancePolicyNo}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 4: Initial Vital Signs */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Activity size={16} className="text-emerald-500 dark:text-emerald-400" />
            Triage &amp; Vital Signs
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="vital-bp" className={labelCls}>
                Blood Pressure
              </label>
              <input
                id="vital-bp"
                type="text"
                name="bloodPressure"
                placeholder="114/98"
                value={formData.bloodPressure}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vital-temp" className={`${labelCls} flex items-center gap-1`}>
                <Thermometer size={12} className="text-red-500 dark:text-red-400" /> Temp (°C)
              </label>
              <input
                id="vital-temp"
                type="text"
                name="temperature"
                placeholder="39"
                value={formData.temperature}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vital-pulse" className={`${labelCls} flex items-center gap-1`}>
                <Heart size={12} className="text-pink-500 dark:text-pink-400" /> Pulse (bpm)
              </label>
              <input
                id="vital-pulse"
                type="text"
                name="pulse"
                placeholder="98"
                value={formData.pulse}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vital-rr" className={`${labelCls} flex items-center gap-1`}>
                <Wind size={12} className="text-blue-500 dark:text-blue-400" /> Resp Rate
              </label>
              <input
                id="vital-rr"
                type="text"
                name="respiratoryRate"
                placeholder="28"
                value={formData.respiratoryRate}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vital-spo2" className={labelCls}>
                SpO2 (%)
              </label>
              <input
                id="vital-spo2"
                type="text"
                name="oxygenSaturation"
                placeholder="92"
                value={formData.oxygenSaturation}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="vital-pain" className={labelCls}>
                Pain Level (0-10)
              </label>
              <select
                id="vital-pain"
                name="painLevel"
                value={formData.painLevel}
                onChange={handleChange}
                className={inputCls}
              >
                {[...Array(11).keys()].map((num) => (
                  <option key={num} value={num.toString()}>
                    {num}{" "}
                    {num === 0 ? "(No Pain)" : num === 10 ? "(Worst Pain)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400/60 text-white font-medium px-6 py-2.5 rounded-lg text-sm shadow-sm transition-all"
          >
            <Save size={16} />
            {loading ? "Saving Record..." : "Save Client Record"}
          </button>
        </div>
      </form>
    </div>
  );
};

export { NewClient };