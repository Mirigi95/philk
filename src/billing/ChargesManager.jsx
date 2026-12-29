import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Loader2, AlertCircle, X } from "lucide-react";
import api from "../services/api";

const inputCls =
    "w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition";


const money = (n) =>
    `KES ${(Number(n) || 0).toLocaleString("en-KE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const blankForm = { id: null, name: "", category: "", price: "", active: true };

/**
 * Reusable fee-schedule manager.
 * type: "service_charges" | "lab_charges" (matches the /clinic/settings API)
 */
const ChargesManager = ({
    type,
    title,
    description,
    itemLabel = "item",
    categorySuggestions = [],
}) => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [form, setForm] = useState(null); // null = closed
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError("");
        (async () => {
            try {
                const res = await api.get("/clinic/staff", {
                    params: { type: "list_service", label: type }
                });
                const list = Array.isArray(res.data)
                    ? res.data
                    : Array.isArray(res.data?.items)
                        ? res.data.items
                        : [];
                console.log();
                if (!cancelled) setItems(list);
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message || `Failed to load ${title.toLowerCase()}.`
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [type, title]);

    const categories = useMemo(
        () =>
            [
                ...new Set([
                    ...categorySuggestions,
                    ...items.map((i) => i.category).filter(Boolean),
                ]),
            ].sort(),
        [categorySuggestions, items]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = q
            ? items.filter(
                (i) =>
                    (i.name || "").toLowerCase().includes(q) ||
                    (i.category || "").toLowerCase().includes(q) ||
                    (i.type || "").toLowerCase().includes(type)
            )
            : items;
        return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }, [items, search]);

    const upsertLocal = (item) =>
        setItems((prev) =>
            prev.some((p) => p.id === item.id)
                ? prev.map((p) => (p.id === item.id ? item : p))
                : [...prev, item]
        );

    const handleSave = async (e) => {
        e.preventDefault();
        if (saving) return;

        setSaving(true);
        setError("");

        const payload = {
            label: type,
            type: form.id ? "update_service" : "add_service",
            name: form.name.trim(),
            category: form.category.trim(),
            price: Number(form.price),
            active: form.active,
        };

        try {
            const res = form.id
                ? await api.put("/clinic/staff", {
                    ...payload,
                    id: form.id,
                })
                : await api.post("/clinic/staff", payload);

            upsertLocal(res.data?.item || {
                ...payload,
                id: form.id || Date.now(),
            });

            setForm(null);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Failed to save ${itemLabel}.`
            );
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async (item) => {
        setBusyId(item.id);
        setError("");
        try {
            const res = await api.put(
                "/clinic/staff",
                { type: "update_service", id: item.id, active: !item.active },

            );
            upsertLocal(res.data?.item || { ...item, active: !item.active });
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update status.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`Delete "${item.name}"? Past bills keep their recorded price.`))
            return;
        setBusyId(item.id);
        setError("");
        console.log(item);
        try {
            await api.delete("/clinic/staff", {
                params: { type: "delete_service", id: item.id }
            });
            setItems((prev) => prev.filter((p) => p.id !== item.id));
        } catch (err) {
            setError(err.response?.data?.message || `Failed to delete ${itemLabel}.`);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-slate-900 dark:text-slate-100">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {title}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {description}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setForm({ ...blankForm })}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shrink-0 cursor-pointer"
                >
                    <Plus size={16} /> Add {itemLabel}
                </button>
            </div>

            <div className="p-6 space-y-4">
                {error && (
                    <div
                        role="alert"
                        className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center gap-2"
                    >
                        <AlertCircle size={16} /> {error}
                    </div>
                )}

                {/* Add / edit form */}
                {form && (
                    <form
                        onSubmit={handleSave}
                        className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/25 p-4 space-y-3"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {form.id ? `Edit ${itemLabel}` : `New ${itemLabel}`}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setForm(null)}
                                aria-label="Cancel"
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1.2fr_1fr] gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                                    Name *
                                </label>
                                <input
                                    autoFocus
                                    required
                                    value={form.name}
                                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                                    Category
                                </label>
                                <input
                                    list={`${type}-categories`}
                                    value={form.category}
                                    onChange={(e) =>
                                        setForm((f) => ({ ...f, category: e.target.value }))
                                    }
                                    className={inputCls}
                                />
                                <datalist id={`${type}-categories`}>
                                    {categories.map((c) => (
                                        <option key={c} value={c} />
                                    ))}
                                </datalist>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                                    Price (KES) *
                                </label>
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.price}
                                    onChange={(e) =>
                                        setForm((f) => ({ ...f, price: e.target.value }))
                                    }
                                    className={`${inputCls} text-right tabular-nums`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.active}
                                    onChange={(e) =>
                                        setForm((f) => ({ ...f, active: e.target.checked }))
                                    }
                                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600"
                                />
                                Available for billing
                            </label>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setForm(null)}
                                    className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-lg hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving && <Loader2 size={14} className="animate-spin" />}
                                    {form.id ? "Save changes" : `Add ${itemLabel}`}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                {/* Search */}
                <div className="relative">
                    <Search
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={`Search ${title.toLowerCase()}`}
                        className={`${inputCls} pl-9`}
                    />
                </div>

                {/* Table */}
                {loading ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        <Loader2 className="animate-spin inline-block mr-2" size={16} />{" "}
                        Loading...
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                        {items.length === 0
                            ? `No ${itemLabel} charges set up yet. Add your first ${itemLabel}.`
                            : "Nothing matches your search."}
                    </div>
                ) : (
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-3">Name</th>
                                    <th className="px-4 py-3">Category</th>
                                    <th className="px-4 py-3 text-right">Price</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filtered.map((item) => {
                                    const busy = busyId === item.id;
                                    return (
                                        <tr
                                            key={item.id}
                                            className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${item.active === false ? "text-slate-400 dark:text-slate-500" : ""
                                                }`}
                                        >
                                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                                                {item.name}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                                {item.category || "—"}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                                {money(item.price)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => toggleActive(item)}
                                                    title="Click to change"
                                                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset disabled:opacity-50 cursor-pointer ${item.active !== false
                                                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-emerald-600/20"
                                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 ring-slate-500/20"
                                                        }`}
                                                >
                                                    {item.active !== false ? "Active" : "Inactive"}
                                                </button>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() =>
                                                            setForm({
                                                                id: item.id,
                                                                name: item.name || "",
                                                                category: item.category || "",
                                                                price: String(item.price ?? ""),
                                                                active: item.active !== false,
                                                            })
                                                        }
                                                        aria-label={`Edit ${item.name}`}
                                                        className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 disabled:opacity-40 cursor-pointer"
                                                    >
                                                        <Pencil size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => handleDelete(item)}
                                                        aria-label={`Delete ${item.name}`}
                                                        className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 cursor-pointer"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChargesManager;