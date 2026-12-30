import { useEffect, useState, useCallback } from "react";
import api from "../services/api";
import { auth } from "../fb/init";
import AddStaff from "../forms/AddStaff";

const apiError = (err, fallback) =>
  err?.response?.data?.error || err?.message || fallback;


const STAFF_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "doctor", label: "Doctor" },
  { value: "clinical_officer", label: "Clinical Officer" },
  { value: "nurse", label: "Nurse" },
  { value: "pharmacist", label: "Pharmacist" },
  { value: "lab_technician", label: "Lab Technician" },
  { value: "receptionist", label: "Receptionist" },
  { value: "cashier", label: "Cashier / Billing" },
  { value: "staff", label: "General Staff" },
];

const Staff = ({ tenantId }) => {
  const [openForm, setOpenForm] = useState(false);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyUid, setBusyUid] = useState(null);
  const currentUid = auth.currentUser?.uid || null;
  const resolvedTenantId = tenantId ?? currentUid;

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = sessionStorage.getItem("token");
      const response = await api.get("/clinic/staff?type=my_staff", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const raw = response.data?.records || response.data?.staff || response.data || [];
      const rows = (Array.isArray(raw) ? raw : [])
        .map((row) => ({ ...row, id: row.id || row.uid }))
        .sort((a, b) =>
          (a.displayName || "").localeCompare(b.displayName || "")
        );
      setStaffList(rows);
    } catch (err) {
      setError(apiError(err, "Failed to load staff."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    if (!openForm) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpenForm(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openForm]);

  async function runAction(member, body, onSuccess, fallbackMsg) {
    const uid = member.uid || member.id;
    setBusyUid(member.id);
    setError("");
    try {
      const token = sessionStorage.getItem("token");
      await api.post(
        "/clinic/staff",
        { uid, ...body },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      onSuccess?.();
    } catch (err) {
      setError(apiError(err, fallbackMsg));
    } finally {
      setBusyUid(null);
    }
  }

  function handleToggleActive(member) {
    const nextActive = member.active === false;
    return runAction(
      member,
      { action: "update_staff", disabled: !nextActive },
      () =>
        setStaffList((prev) =>
          prev.map((r) => (r.id === member.id ? { ...r, active: nextActive } : r))
        ),
      "Failed to update staff status."
    );
  }

  function handleRoleChange(member, nextRole) {
    return runAction(
      member,
      { action: "update_staff", staffRole: nextRole },
      () =>
        setStaffList((prev) =>
          prev.map((r) => (r.id === member.id ? { ...r, role: nextRole } : r))
        ),
      "Failed to update role."
    );
  }

  function handleDeleteRecord(member) {
    const label = member.displayName || member.email || "this staff member";
    if (!window.confirm(`Delete ${label}? This removes their staff record.`)) return;

    return runAction(
      member,
      { action: "del_staff" },
      () => setStaffList((prev) => prev.filter((r) => r.id !== member.id)),
      "Failed to delete staff record."
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Staff</h2>
          <p className="text-sm text-slate-500">
            Manage team accounts, roles, and active status for your clinic.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpenForm((prev) => !prev)}
          className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${openForm
              ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
        >
          {openForm ? "Close Form" : "Add Staff"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading staff...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No staff members found.
                    </td>
                  </tr>
                ) : (
                  staffList.map((member) => {
                    const isActive = member.active !== false;
                    const isSelf = Boolean(currentUid && member.id === currentUid);
                    const isBusy = busyUid === member.id;
                    const locked = isBusy || isSelf;

                    return (
                      <tr key={member.id} className="transition hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                          {member.displayName || "—"}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {member.email || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <select
                            aria-label={`Role for ${member.displayName || member.email}`}
                            value={member.role || "staff"}
                            onChange={(e) => handleRoleChange(member, e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
                          >
                            {STAFF_ROLES.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {member.phone || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${isActive
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                                : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20"
                              }`}
                          >
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => handleToggleActive(member)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isActive ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => handleDeleteRecord(member)}
                              className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Staff modal */}
      {openForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
          onClick={() => setOpenForm(false)}
        >
          <div
            className="relative w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setOpenForm(false)}
              className="absolute right-3 top-3 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              ✕
            </button>
            <AddStaff
              tenantId={resolvedTenantId}
              onCreated={() => {
                setOpenForm(false);
                fetchStaff();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Staff;