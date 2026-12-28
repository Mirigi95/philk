import React, { useState } from "react";
import { Settings as SettingsIcon, Building2, Stethoscope, FlaskConical } from "lucide-react";
import ClinicInfo from "./ClinicInfo";
import ChargesManager from "./ChargesManager";

const SECTIONS = [
  {
    key: "clinic",
    label: "Clinic info",
    hint: "Name, contacts and receipt details",
    icon: Building2,
    render: () => <ClinicInfo />,
  },
  {
    key: "services",
    label: "Service charges",
    hint: "Consultation and procedure fees",
    icon: Stethoscope,
    render: () => (
      <ChargesManager
        key="service_charges"
        type="service_charges"
        title="Service charges"
        description="Fees for consultations, procedures and other clinic services. Billing reads these prices."
        itemLabel="service"
        categorySuggestions={["Consultation", "Procedure", "Review", "Injection", "Dressing", "Other"]}
      />
    ),
  },
  {
    key: "lab",
    label: "Lab charges",
    hint: "Price list for laboratory tests",
    icon: FlaskConical,
    render: () => (
      <ChargesManager
        key="lab_charges"
        type="lab_charges"
        title="Lab charges"
        description="Prices for laboratory tests. Test names should match what doctors request."
        itemLabel="test"
        categorySuggestions={["Hematology", "Biochemistry", "Microbiology", "Parasitology", "Serology", "Urinalysis", "Imaging"]}
      />
    ),
  },
];

const Settings = () => {
  const [active, setActive] = useState("clinic");
  const current = SECTIONS.find((s) => s.key === active) || SECTIONS[0];

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
          <SettingsIcon size={21} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900 leading-tight">Settings</h1>
          <p className="text-sm text-slate-500">Set up your clinic and fee schedules before billing.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
        {/* Navigation */}
        <nav aria-label="Settings sections" className="bg-white border border-slate-200 rounded-2xl shadow-sm p-2">
          <ul className="flex md:flex-col gap-1 overflow-x-auto">
            {SECTIONS.map(({ key, label, hint, icon: Icon }) => {
              const isActive = key === active;
              return (
                <li key={key} className="shrink-0 md:shrink">
                  <button
                    type="button"
                    onClick={() => setActive(key)}
                    aria-current={isActive ? "page" : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                      isActive
                        ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon size={18} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold whitespace-nowrap">{label}</span>
                      <span className="hidden md:block text-[11px] text-slate-400 font-normal">{hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Display area */}
        <section aria-live="polite" className="min-w-0">
          {current.render()}
        </section>
      </div>
    </div>
  );
};

export default Settings;