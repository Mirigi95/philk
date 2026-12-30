import { useState } from "react";
import {
    createUserWithEmailAndPassword,
    updateProfile,
    deleteUser,
    signOut,
} from "firebase/auth";
import api from "../services/api";
import { secondaryAuth } from "../fb/init";

const AUTH_ERRORS = {
    "auth/email-already-in-use": "An account with this email already exists.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
};

const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:text-white text-slate-900 placeholder:dark:text-white text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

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
const ALLOWED_ROLES = ["staff", "admin"];
// onCreated(uid) is called after the staff member is fully created.
// The tenant is taken from the server session, so no tenantId is sent.
const AddStaff = ({ onCreated }) => {
    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("staff");
    const [phone, setPhone] = useState("");
    const [department, setDepartment] = useState("")
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    async function handleSubmit(e) {
        e.preventDefault();
        if (loading) return;

        setError("");
        setSuccess("");

        const cleanName = displayName.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanPhone = phone.trim() || null;

        setLoading(true);
        let createdUser = null;
        let createdUid = null;

        try {
            const cred = await createUserWithEmailAndPassword(
                secondaryAuth,
                cleanEmail,
                password
            );
            createdUser = cred.user;

            await updateProfile(createdUser, { displayName: cleanName });

            await api.post("/clinic/staff", {
                action: "add_staff",
                uid: createdUser.uid,
                email: cleanEmail,
                displayName: cleanName,
                staffRole: role,
                department: department,
                phone: cleanPhone,
            });

            createdUid = createdUser.uid;
            setSuccess(`Added ${cleanName} (${cleanEmail}).`);
            setDisplayName("");
            setEmail("");
            setPassword("");
            setPhone("");
            setRole("staff");
        } catch (err) {
            // Roll back the Auth account so the email isn't left orphaned and the
            // form can be retried. (del_staff only removes a Firestore doc, which
            // doesn't exist yet at this point.)
            let rollbackFailed = false;
            if (createdUser) {
                try {
                    await deleteUser(createdUser);
                } catch {
                    rollbackFailed = true;
                }
            }

            const msg =
                err?.response?.data?.error ||
                AUTH_ERRORS[err?.code] ||
                err?.message ||
                "Failed to add staff member.";

            setError(
                rollbackFailed
                    ? `${msg} The login account was created but could not be removed automatically. Contact support before retrying with this email.`
                    : msg
            );
        } finally {
            await signOut(secondaryAuth).catch(() => { });
            setLoading(false);
        }

        // Called outside the try block so an error in the parent's callback
        // can never trigger the rollback of a staff member that was saved.
        if (createdUid) onCreated?.(createdUid);
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white dark:bg-blue-900 dark:text-shadow-amber-50 p-6 shadow-sm"
        >
            <div className="space-y-1">
                <h2 className="text-lg font-semibold dark:text-white text-slate-900">Add Staff</h2>
                <p className="text-sm dark:text-white text-slate-500">
                    Create a login and register the staff member under your clinic.
                </p>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                    {error}
                </div>
            )}

            {success && (
                <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700"
                >
                    {success}
                </div>
            )}

            <div className="space-y-1.5">
                <label htmlFor="staff-name" className="block text-sm font-medium dark:text-white text-slate-700">
                    Full Name
                </label>
                <input
                    id="staff-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                    className={inputClass}
                />
            </div>

            <div className="space-y-1.5">
                <label htmlFor="staff-email" className="block text-sm font-medium dark:text-white text-slate-700">
                    Email
                </label>
                <input
                    id="staff-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={inputClass}
                />
            </div>

            <div className="space-y-1.5">
                <label htmlFor="staff-password" className="block text-sm font-medium dark:text-white text-slate-700">
                    Temporary Password
                </label>
                <input
                    id="staff-password"
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className={inputClass}
                />
            </div>
            <div className="space-y-1.5">
                <label htmlFor="staff-department" className="block text-sm font-medium dark:text-white text-slate-700">
                    Clinic Department
                </label>
                <select
                    id="staff-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                    className={`${inputClass} bg-white dark:bg-slate-700`}
                >
                    <option value="">Select department</option>
                    <option value="general_practice">General Practice</option>
                    <option value="nursing">Nursing</option>
                    <option value="mch">MCH</option>
                    <option value="pharmacy">Pharmacy</option>
                    <option value="laboratory">Laboratory</option>
                    <option value="reception">Reception &amp; Billing</option>
                    <option value="dental">Dental</option>
                </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <label htmlFor="staff-role" className="block text-sm font-medium dark:text-white text-slate-700">
                        Role
                    </label>
                    <select
                        id="staff-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className={`${inputClass} bg-white dark:bg-gray-800`}
                    >
                        {STAFF_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                                {r.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="staff-phone" className="block text-sm font-medium dark:text-white text-slate-700">
                        Phone
                    </label>
                    <input
                        id="staff-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputClass}
                    />
                </div>
            </div>

            <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
                {loading ? "Adding..." : "Add Staff"}
            </button>
        </form>
    );
};

export default AddStaff;