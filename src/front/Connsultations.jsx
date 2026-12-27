import React, { useState, useEffect } from "react";
import {
  Stethoscope,
  Activity,
  AlertTriangle,
  FileText,
  Save,
  Plus,
  X,
  Thermometer,
  Heart,
  Wind,
  ShieldAlert,
  UserCheck,
  FlaskConical,
} from "lucide-react";
import api from "../services/api";

const inputCls =
  "w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all";

const textareaCls =
  "w-full p-2.5 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all";

const labelCls =
  "block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1";

const fieldLabelCls =
  "block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1";

const sectionHeadingCls =
  "text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2";

const ConsultationForm = ({ appointmentData, onCancel, onSuccess }) => {
  const appointmentId = appointmentData?.appointmentId;
  const patientName = appointmentData?.patientName;
  const clientId = appointmentData?.clientId;

  const [formData, setFormData] = useState({
    appointmentId: appointmentId || "",
    clientId: clientId || "",
    doctor: "dan",
    chiefComplaint: "",
    associatedSymptoms: "",
    onset: "",
    duration: "",
    severity: "",
    historyOfIllness: "",
    reviewOfSystems: "",
    physicalExam: "",
    assessment: "",
    diagnosisCode: "",
    plan: "",
    medications: "",
    notes: "",
    followUpDate: "",
    tests: [],

    hasAllergies: false,
    allergiesList: [],
    allergies: "",
    hasHistory: false,
    patientHistory: "",
    familyHistory: "",
    hasSocialHistory: false,
    socialHistory: "",

    vitalSigns: {
      bloodPressure: "",
      temperature: "",
      pulse: "",
      respiratoryRate: "",
      oxygenSaturation: "",
      painLevel: "0",
    },
  });

  const [currentAllergyInput, setCurrentAllergyInput] = useState("");
  const [currentTestInput, setCurrentTestInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (appointmentId || clientId) {
      setFormData((prev) => ({
        ...prev,
        appointmentId: appointmentId || prev.appointmentId,
        clientId: clientId || prev.clientId,
      }));
    }
  }, [appointmentId, clientId]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleAddTest = (e) => {
    if (e) e.preventDefault();
    const trimmed = currentTestInput.trim();
    if (!trimmed) return;

    if (!formData.tests.includes(trimmed)) {
      setFormData((prev) => ({
        ...prev,
        tests: [...prev.tests, trimmed],
      }));
    }
    setCurrentTestInput("");
  };

  const handleRemoveTest = (idx) => {
    setFormData((prev) => ({
      ...prev,
      tests: prev.tests.filter((_, i) => i !== idx),
    }));
  };

  const handleVitalChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      vitalSigns: {
        ...prev.vitalSigns,
        [name]: value,
      },
    }));
  };

  const handleAddAllergy = (e) => {
    if (e) e.preventDefault();
    const trimmed = currentAllergyInput.trim();

    if (!trimmed || formData.allergiesList.includes(trimmed)) return;

    const updatedList = [...formData.allergiesList, trimmed];
    setFormData((prev) => ({
      ...prev,
      hasAllergies: true,
      allergiesList: updatedList,
      allergies: updatedList.join(", "),
    }));
    setCurrentAllergyInput("");
  };

  const handleRemoveAllergy = (indexToRemove) => {
    const updatedList = formData.allergiesList.filter(
      (_, idx) => idx !== indexToRemove
    );
    setFormData((prev) => ({
      ...prev,
      hasAllergies: updatedList.length > 0,
      allergiesList: updatedList,
      allergies: updatedList.join(", "),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!formData.chiefComplaint.trim()) {
      setError("Chief complaint is required.");
      return;
    }

    setLoading(true);

    const payload = {
      ...formData,
      allergies: formData.hasAllergies ? formData.allergies : "",
      patientHistory: formData.hasHistory ? formData.patientHistory : null,
      familyHistory: formData.hasHistory ? formData.familyHistory : null,
      socialHistory: formData.hasSocialHistory ? formData.socialHistory : null,
      followUpDate: formData.followUpDate || null,
    };

    try {
      const response = await api.post("/clinic/consultation", payload);

      if (response.status === 200 || response.status === 201) {
        setSuccessMsg("Consultation recorded successfully!");
        setTimeout(() => {
          if (onSuccess) onSuccess();
        }, 1200);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "An error occurred during submission."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-teal-700 dark:text-teal-400 flex items-center gap-2">
            <Stethoscope className="text-blue-600 dark:text-blue-400" size={24} />
            Clinical Consultation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Appointment ID:{" "}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {formData.appointmentId || "N/A"}
            </span>
            {patientName && ` | Patient: ${patientName}`}
          </p>
        </div>
        <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/70 border border-blue-100 dark:border-blue-900 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 shrink-0">
          <UserCheck size={14} /> Attending: Dr. {formData.doctor}
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
        >
          <ShieldAlert size={18} />
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm"
        >
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION 1: Vital Signs */}
        <div>
          <h3 className={`${sectionHeadingCls} mb-3`}>
            <Activity size={16} className="text-emerald-500 dark:text-emerald-400" />
            Triage &amp; Vital Signs
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div>
              <label className={labelCls}>BP (mmHg)</label>
              <input
                type="text"
                name="bloodPressure"
                placeholder="120/80"
                value={formData.vitalSigns.bloodPressure}
                onChange={handleVitalChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={`${labelCls} flex items-center gap-1`}>
                <Thermometer size={12} className="text-red-500 dark:text-red-400" /> Temp (°C)
              </label>
              <input
                type="text"
                name="temperature"
                placeholder="36.8"
                value={formData.vitalSigns.temperature}
                onChange={handleVitalChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={`${labelCls} flex items-center gap-1`}>
                <Heart size={12} className="text-pink-500 dark:text-pink-400" /> Pulse (bpm)
              </label>
              <input
                type="text"
                name="pulse"
                placeholder="72"
                value={formData.vitalSigns.pulse}
                onChange={handleVitalChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={`${labelCls} flex items-center gap-1`}>
                <Wind size={12} className="text-blue-500 dark:text-blue-400" /> Resp Rate
              </label>
              <input
                type="text"
                name="respiratoryRate"
                placeholder="18"
                value={formData.vitalSigns.respiratoryRate}
                onChange={handleVitalChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>SpO2 (%)</label>
              <input
                type="text"
                name="oxygenSaturation"
                placeholder="98"
                value={formData.vitalSigns.oxygenSaturation}
                onChange={handleVitalChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Pain (0-10)</label>
              <select
                name="painLevel"
                value={formData.vitalSigns.painLevel}
                onChange={handleVitalChange}
                className={inputCls}
              >
                {[...Array(11).keys()].map((n) => (
                  <option key={n} value={n.toString()}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 2: Allergies & Medical History */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className={`${sectionHeadingCls} mb-3`}>
            <AlertTriangle size={16} className="text-amber-500 dark:text-amber-400" />
            Allergies &amp; Patient History
          </h3>

          <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/70 rounded-xl p-4 space-y-3 mb-4">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                name="hasAllergies"
                checked={formData.hasAllergies}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setFormData((prev) => ({
                    ...prev,
                    hasAllergies: checked,
                    allergiesList: checked ? prev.allergiesList : [],
                    allergies: checked ? prev.allergies : "",
                  }));
                }}
                className="rounded border-slate-300 dark:border-amber-700 text-amber-600 focus:ring-amber-500"
              />
              Known Patient Allergies
            </label>

            {formData.hasAllergies && (
              <div className="space-y-3 pt-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g., Penicillin, Peanuts, Latex"
                    value={currentAllergyInput}
                    onChange={(e) => setCurrentAllergyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddAllergy(e);
                      }
                    }}
                    className={`${inputCls} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={handleAddAllergy}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1 shrink-0"
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {formData.allergiesList.map((allergy, idx) => (
                    <span
                      key={`${allergy}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-medium border border-amber-200 dark:border-amber-700"
                    >
                      {allergy}
                      <button
                        type="button"
                        onClick={() => handleRemoveAllergy(idx)}
                        className="text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="hasHistory"
                  checked={formData.hasHistory}
                  onChange={handleChange}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600"
                />
                Include Past Medical &amp; Family History
              </label>
              {formData.hasHistory && (
                <div className="space-y-2">
                  <textarea
                    name="patientHistory"
                    rows={2}
                    placeholder="Patient Medical History..."
                    value={formData.patientHistory}
                    onChange={handleChange}
                    className={textareaCls}
                  />
                  <textarea
                    name="familyHistory"
                    rows={2}
                    placeholder="Family Medical History..."
                    value={formData.familyHistory}
                    onChange={handleChange}
                    className={textareaCls}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="hasSocialHistory"
                  checked={formData.hasSocialHistory}
                  onChange={handleChange}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600"
                />
                Include Social History
              </label>
              {formData.hasSocialHistory && (
                <textarea
                  name="socialHistory"
                  rows={4}
                  placeholder="Smoking, Alcohol intake, Occupation, Lifestyle..."
                  value={formData.socialHistory}
                  onChange={handleChange}
                  className={textareaCls}
                />
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: Clinical Evaluation */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className={sectionHeadingCls}>
            <FileText size={16} className="text-blue-500 dark:text-blue-400" />
            Clinical Notes &amp; Examination
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={fieldLabelCls}>
                Chief Complaint <span className="text-red-500">*</span>
              </label>
              <textarea
                name="chiefComplaint"
                rows={2}
                placeholder="e.g. Nausea, headache"
                value={formData.chiefComplaint}
                onChange={handleChange}
                required
                className={textareaCls}
              />
            </div>

            <div>
              <label className={fieldLabelCls}>Associated Symptoms</label>
              <textarea
                name="associatedSymptoms"
                rows={2}
                placeholder="Fever, chills, vomiting..."
                value={formData.associatedSymptoms}
                onChange={handleChange}
                className={textareaCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Onset</label>
              <input
                type="text"
                name="onset"
                placeholder="2 days ago"
                value={formData.onset}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Duration</label>
              <input
                type="text"
                name="duration"
                placeholder="Persistent"
                value={formData.duration}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Severity</label>
              <input
                type="text"
                name="severity"
                placeholder="Moderate"
                value={formData.severity}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={fieldLabelCls}>Review of Systems</label>
              <textarea
                name="reviewOfSystems"
                rows={2}
                placeholder="Review findings..."
                value={formData.reviewOfSystems}
                onChange={handleChange}
                className={textareaCls}
              />
            </div>

            <div>
              <label className={fieldLabelCls}>Physical Examination</label>
              <textarea
                name="physicalExam"
                rows={2}
                placeholder="Physical examination notes..."
                value={formData.physicalExam}
                onChange={handleChange}
                className={textareaCls}
              />
            </div>
          </div>

          <div>
            <label className={`${fieldLabelCls} flex items-center gap-1`}>
              <FlaskConical size={14} className="text-purple-600 dark:text-purple-400" />
              Lab Tests / Document IDs
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter test code / ID..."
                value={currentTestInput}
                onChange={(e) => setCurrentTestInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddTest(e)}
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={handleAddTest}
                className="px-3 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-medium rounded-lg transition-colors shrink-0"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {formData.tests.map((testId, idx) => (
                <span
                  key={`${testId}-${idx}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs border border-slate-200 dark:border-slate-700 font-mono"
                >
                  {testId}
                  <button
                    type="button"
                    onClick={() => handleRemoveTest(idx)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400/60 text-white font-medium px-5 py-2 rounded-lg text-xs shadow-sm transition-all"
          >
            <Save size={15} />
            {loading ? "Saving Record..." : "Save Consultation"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ConsultationForm;