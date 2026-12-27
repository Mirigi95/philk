import React, { useState, useEffect, useRef } from "react";
import {
  Pill,
  AlertTriangle,
  Plus,
  Trash2,
  Save,
  Calendar,
  Activity,
  User,
  FlaskConical,
} from "lucide-react";
import api from "../services/api";

// Helper to format Date strings / Firestore timestamps to YYYY-MM-DD for HTML date inputs
const formatDateForInput = (dateVal) => {
  if (!dateVal) return "";
  if (typeof dateVal === "string") return dateVal.split("T")[0];
  if (dateVal instanceof Date) return dateVal.toISOString().split("T")[0];
  if (typeof dateVal === "object" && dateVal?.seconds) {
    return new Date(dateVal.seconds * 1000).toISOString().split("T")[0];
  }
  return "";
};

const inputCls =
  "w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all";

const compactInputCls =
  "w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all";

const labelCls =
  "block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1";

const sectionHeadingCls =
  "text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5";

const TreatmentForm = ({
  selectedConsultation = null,
  onSuccess,
  onCancel,
}) => {
  const buildInitialState = (data) => ({
    appointmentId: data?.appointmentId || data?.id || "",
    clientId: data?.clientId || "",
    patientId: data?.patientId || "",
    doctorId: data?.doctorId || "",
    doctorEmail: data?.doctorEmail || "doctor@admin.it",
    diagnosisCode: data?.diagnosisCode || "",
    diagnosisNotes: data?.diagnosisNotes || data?.chiefComplaint || "",
    treatment: data?.treatment || "",
    notes: data?.notes || "",
    followUpInterval: String(data?.followUpInterval || "7"),
    followUpDate: formatDateForInput(data?.followUpDate),
    hasAllergies: Boolean(data?.allergiesList?.length || data?.hasAllergies),
    allergiesList: data?.allergiesList || [],
    allergies: data?.allergies || "",
    prescription: data?.prescription?.length
      ? data.prescription
      : [{ medication: "", frequency: "" }],
    tests: data?.tests || [],
    vitalSigns: {
      bloodPressure: data?.vitalSigns?.bloodPressure || "",
      oxygenSaturation: data?.vitalSigns?.oxygenSaturation || "",
      pulse: data?.vitalSigns?.pulse || "",
      respiratoryRate: data?.vitalSigns?.respiratoryRate || "",
      temperature: data?.vitalSigns?.temperature || "",
    },
  });

  const [formData, setFormData] = useState(() =>
    buildInitialState(selectedConsultation)
  );
  const [currentAllergyInput, setCurrentAllergyInput] = useState("");
  const [currentTestInput, setCurrentTestInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // ICD search state
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchingIcd, setSearchingIcd] = useState(false);
  const dropdownRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (selectedConsultation) {
      setFormData(buildInitialState(selectedConsultation));
    }
  }, [selectedConsultation]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleCodeChange = (e) => {
    const value = e.target.value;
    handleChange(e);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (value.trim().length > 1) {
      setSearchingIcd(true);
      debounceRef.current = setTimeout(async () => {
        try {
          const res = await api.get("/icd/icd-search", {
            params: { q: value.trim() },
          });
          const payload = res?.data ?? res;
          const list = Array.isArray(payload?.results)
            ? payload.results
            : Array.isArray(payload)
            ? payload
            : [];
          setSuggestions(list);
          setShowDropdown(true);
        } catch (err) {
          console.error("ICD search failed:", err);
          setSuggestions([]);
        } finally {
          setSearchingIcd(false);
        }
      }, 250);
    } else {
      setSearchingIcd(false);
      setSuggestions([]);
      setShowDropdown(false);
    }
  };

  const handleSelectIcdCode = (item) => {
    setFormData((prev) => ({
      ...prev,
      diagnosisCode: item.code || "",
      diagnosisNotes: item.description || prev.diagnosisNotes,
    }));
    setShowDropdown(false);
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

  const handlePrescriptionChange = (index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      prescription: prev.prescription.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addPrescriptionRow = () => {
    setFormData((prev) => ({
      ...prev,
      prescription: [...prev.prescription, { medication: "", frequency: "" }],
    }));
  };

  const removePrescriptionRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      prescription: prev.prescription.filter((_, i) => i !== index),
    }));
  };

  const handleAddAllergy = (e) => {
    if (e) e.preventDefault();
    const trimmed = currentAllergyInput.trim();
    if (!trimmed) return;

    if (!formData.allergiesList.includes(trimmed)) {
      const updatedList = [...formData.allergiesList, trimmed];
      setFormData((prev) => ({
        ...prev,
        hasAllergies: true,
        allergiesList: updatedList,
        allergies: updatedList.join(", "),
      }));
    }
    setCurrentAllergyInput("");
  };

  const handleRemoveAllergy = (idx) => {
    const updatedList = formData.allergiesList.filter((_, i) => i !== idx);
    setFormData((prev) => ({
      ...prev,
      hasAllergies: updatedList.length > 0,
      allergiesList: updatedList,
      allergies: updatedList.join(", "),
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: "", text: "" });

    const cleanPrescription = formData.prescription.filter(
      (item) => item.medication.trim() !== "" || item.frequency.trim() !== ""
    );

    const payload = {
      ...formData,
      prescription: cleanPrescription,
      followUpInterval: Number(formData.followUpInterval) || 0,
    };

    try {
      const response = await api.post("/clinic/treatment", payload);
      setMessage({ type: "success", text: "Treatment plan saved successfully!" });
      if (onSuccess) onSuccess(response.data);
    } catch (err) {
      const errorPayload =
        err.response?.data?.error || err.response?.data?.message || err.message;
      const errorMsg =
        typeof errorPayload === "object" && errorPayload !== null
          ? errorPayload.message || JSON.stringify(errorPayload)
          : String(errorPayload || "Failed to save treatment record.");

      setMessage({ type: "error", text: errorMsg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Pill className="text-blue-600 dark:text-blue-400" size={24} />
            Treatment &amp; Prescription
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Patient ID:{" "}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {formData.clientId || "—"}
            </span>{" "}
            | Appt:{" "}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {formData.appointmentId || "—"}
            </span>
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
          <User size={13} /> {formData.doctorEmail}
        </div>
      </div>

      {/* Notifications */}
      {message.text && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`p-3.5 rounded-xl text-xs font-medium border ${
            message.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Allergy Warning Alert */}
        <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 rounded-xl p-4 space-y-3">
          <label className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300 cursor-pointer">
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
              className="rounded border-amber-300 dark:border-amber-700 text-amber-600 focus:ring-amber-500"
            />
            <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400" />
            Patient Has Known Medication / Drug Allergies
          </label>

          {formData.hasAllergies && (
            <div className="space-y-3 pt-1">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter allergy (e.g., Penicillin, NSAIDs)..."
                  value={currentAllergyInput}
                  onChange={(e) => setCurrentAllergyInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddAllergy(e)}
                  className={compactInputCls}
                />
                <button
                  type="button"
                  onClick={handleAddAllergy}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1 shrink-0"
                >
                  <Plus size={14} /> Add Tag
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {formData.allergiesList.map((allergy, idx) => (
                  <span
                    key={`${allergy}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-semibold border border-amber-300 dark:border-amber-700"
                  >
                    {allergy}
                    <button
                      type="button"
                      onClick={() => handleRemoveAllergy(idx)}
                      className="text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Diagnosis Summary with ICD Autocomplete */}
        <div
          ref={dropdownRef}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800"
        >
          <div className="relative">
            <label className={labelCls}>Diagnosis Code (ICD)</label>
            <input
              type="text"
              name="diagnosisCode"
              autoComplete="off"
              placeholder="Search ICD code or condition..."
              value={formData.diagnosisCode}
              onChange={handleCodeChange}
              onFocus={() => {
                if (
                  suggestions.length > 0 &&
                  formData.diagnosisCode.trim().length > 1
                ) {
                  setShowDropdown(true);
                }
              }}
              className={`${inputCls} font-semibold text-blue-700 dark:text-blue-300`}
            />

            {showDropdown && (
              <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-60 overflow-y-auto text-xs">
                {searchingIcd ? (
                  <div className="px-3 py-2 text-slate-400">
                    Searching ICD codes...
                  </div>
                ) : suggestions.length > 0 ? (
                  <ul>
                    {suggestions.map((item, idx) => (
                      <li
                        key={`${item.code}-${idx}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectIcdCode(item);
                        }}
                        className="px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer border-b border-slate-100 dark:border-slate-800 last:border-b-0 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-blue-700 dark:text-blue-400 shrink-0">
                          {item.code}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {item.description}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-3 py-2 text-slate-400">
                    No matching ICD codes
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className={labelCls}>Diagnosis Notes</label>
            <input
              type="text"
              name="diagnosisNotes"
              value={formData.diagnosisNotes}
              onChange={handleChange}
              className={inputCls}
            />
          </div>
        </div>

        {/* Prescription Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className={sectionHeadingCls}>
              <Pill size={15} className="text-blue-600 dark:text-blue-400" />
              Prescribed Medications
            </h3>
            <button
              type="button"
              onClick={addPrescriptionRow}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 flex items-center gap-1"
            >
              <Plus size={14} /> Add Medication
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                <tr>
                  <th className="p-3">Medication</th>
                  <th className="p-3">Frequency / Dosage</th>
                  <th className="p-3 text-center w-12">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {formData.prescription.map((item, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="p-2">
                      <input
                        type="text"
                        placeholder="e.g. Amoxyl"
                        value={item.medication}
                        onChange={(e) =>
                          handlePrescriptionChange(idx, "medication", e.target.value)
                        }
                        className={compactInputCls}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        placeholder="e.g. 2/14 or 1 tab x 3 daily"
                        value={item.frequency}
                        onChange={(e) =>
                          handlePrescriptionChange(idx, "frequency", e.target.value)
                        }
                        className={compactInputCls}
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => removePrescriptionRow(idx)}
                        disabled={formData.prescription.length === 1}
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Treatment & Lab Tests */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Treatment Procedure</label>
            <input
              type="text"
              name="treatment"
              placeholder="e.g. Injection, IV Fluid, Nebulization"
              value={formData.treatment}
              onChange={handleChange}
              className={inputCls}
            />
          </div>

          <div>
            <label className={`${labelCls} flex items-center gap-1`}>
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
                className={inputCls}
              />
              <button
                type="button"
                onClick={handleAddTest}
                className="px-3 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-medium rounded-lg shrink-0"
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

        {/* Vitals Summary */}
        <div>
          <h3 className={`${sectionHeadingCls} mb-2`}>
            <Activity size={15} className="text-emerald-600 dark:text-emerald-400" />
            Vital Signs Summary
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { name: "bloodPressure", label: "BP (mmHg)", ph: "120/80" },
              { name: "temperature", label: "Temp (°C)", ph: "36.8" },
              { name: "pulse", label: "Pulse (bpm)", ph: "72" },
              { name: "respiratoryRate", label: "Resp Rate", ph: "18" },
              { name: "oxygenSaturation", label: "SpO2 (%)", ph: "98" },
            ].map((v) => (
              <div key={v.name}>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {v.label}
                </label>
                <input
                  type="text"
                  name={v.name}
                  placeholder={v.ph}
                  value={formData.vitalSigns[v.name]}
                  onChange={handleVitalChange}
                  className={compactInputCls}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Follow-up & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={`${labelCls} flex items-center gap-1`}>
              <Calendar size={14} /> Follow-Up Schedule
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                name="followUpInterval"
                placeholder="Days (e.g. 7)"
                value={formData.followUpInterval}
                onChange={handleChange}
                className={inputCls}
              />
              <input
                type="date"
                name="followUpDate"
                value={formData.followUpDate}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Additional Clinical Notes</label>
            <textarea
              name="notes"
              rows={2}
              placeholder="Treatment notes, patient instructions..."
              value={formData.notes}
              onChange={handleChange}
              className={inputCls}
            />
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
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
            {loading ? "Saving Treatment..." : "Save Treatment Plan"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TreatmentForm;