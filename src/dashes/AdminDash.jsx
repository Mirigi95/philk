import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link, useNavigate, useLocation, useOutlet } from "react-router-dom";
import {
  Users,
  Calendar,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Circle,
  Stethoscope,
  Pill,
  LogOut,
  Loader2,
  Shield,
  X,
  Clock3,
  UserPlus,
  ClipboardList,
  Settings,
  Sparkles,
  ChevronRight,
  Building2,
  LayoutDashboard,
  History,
  FlaskConical,
  Menu,
  Smile,
  HeartPulse,
  Receipt,
  StoreIcon,
  File,
  GraphHub,
} from "lucide-react";
import { ThemeSwitch } from "../ThemeSwitch";
import AppointmentForm from "../front/NewAppointment";

// Canonical department keys matching AddStaff.jsx
const DEPARTMENTS = {
  ADMIN: "administration",
  GENERAL: "general_practice",
  NURSING: "nursing",
  PHARMACY: "pharmacy",
  LAB: "laboratory",
  RECEPTION: "reception",
  DENTAL: "dental",
};

const ALL_CLINICAL_DEPTS = [
  DEPARTMENTS.GENERAL,
  DEPARTMENTS.NURSING,
  DEPARTMENTS.PHARMACY,
  DEPARTMENTS.LAB,
  DEPARTMENTS.RECEPTION,
  DEPARTMENTS.DENTAL,
];

// RBAC helper: admins/superusers pass; otherwise department must match.
function canAccess({ roles, departments } = {}, userRole, userDept) {
  const normalizedRole = (userRole || "").toLowerCase();
  if (normalizedRole === "admin" || normalizedRole === "administrator") {
    return true;
  }
  if (Array.isArray(roles) && roles.length > 0) {
    const roleMatch = roles.map((r) => r.toLowerCase()).includes(normalizedRole);
    if (!roleMatch) return false;
  }
  if (Array.isArray(departments) && departments.length > 0) {
    return departments.includes((userDept || "").toLowerCase());
  }
  return true;
}

const DEPARTMENT_NAV = [
  {
    department: "Overview",
    key: "overview",
    items: [
      {
        label: "Dashboard",
        route: "/",
        icon: LayoutDashboard,
        departments: [...ALL_CLINICAL_DEPTS, DEPARTMENTS.ADMIN],
      },
      {
        label: "Appointments",
        route: "/appointment",
        icon: Calendar,
        departments: [DEPARTMENTS.RECEPTION, DEPARTMENTS.GENERAL, DEPARTMENTS.DENTAL],
      },
    ],
  },
  {
    department: "General Practice",
    key: DEPARTMENTS.GENERAL,
    items: [
      {
        label: "New Consultation",
        route: "/consult",
        icon: Stethoscope,
        departments: [DEPARTMENTS.GENERAL],
      },
      {
        label: "Consultation List",
        route: "/constlist",
        icon: ClipboardList,
        departments: [DEPARTMENTS.GENERAL, DEPARTMENTS.NURSING],
      },
      {
        label: "Treatment History",
        route: "/history",
        icon: History,
        departments: [DEPARTMENTS.GENERAL, DEPARTMENTS.NURSING],
      },
    ],
  },
  {
    department: "Nursing",
    key: DEPARTMENTS.NURSING,
    items: [
      {
        label: "Triage & Vitals",
        route: "/vitals",
        icon: HeartPulse,
        departments: [DEPARTMENTS.NURSING],
      },
      {
        label: "Patient Queue",
        route: "/list",
        icon: Users,
        departments: [DEPARTMENTS.NURSING, DEPARTMENTS.RECEPTION],
      },
    ],
  },
  {
    department: "Pharmacy",
    key: DEPARTMENTS.PHARMACY,
    items: [
      {
        label: "Prescriptions",
        route: "/prescription",
        icon: Pill,
        departments: [DEPARTMENTS.PHARMACY],
      },
       {
        label: "Sales Point",
        route: "/pos",
        icon: StoreIcon,
        departments: [DEPARTMENTS.PHARMACY],
      },
      {
        label: "Inventory",
        route: "/stock",
        icon: File,
        departments: [DEPARTMENTS.PHARMACY],
      },
       {
        label: "Sales",
        route: "/sales",
        icon: GraphHub,
        departments: [DEPARTMENTS.PHARMACY],
      },
    ],
  },
  {
    department: "Laboratory",
    key: DEPARTMENTS.LAB,
    items: [
      {
        label: "Lab Tests",
        route: "/labtest",
        icon: FlaskConical,
        departments: [DEPARTMENTS.LAB],
      },
      {
        label: "Lab Results",
        route: "/labresult",
        icon: FlaskConical,
        departments: [DEPARTMENTS.LAB, DEPARTMENTS.GENERAL],
      },
    ],
  },
 
  {
    department: "Reception & Billing",
    key: DEPARTMENTS.RECEPTION,
    items: [
      {
        label: "Register Patient",
        route: "/client",
        icon: UserPlus,
        departments: [DEPARTMENTS.RECEPTION],
      },
      {
        label: "Billing & Invoices",
        route: "/billing",
        icon: Receipt,
        departments: [DEPARTMENTS.RECEPTION],
      },
    ],
  },
  {
    department: "Administration",
    key: DEPARTMENTS.ADMIN,
    items: [
      {
        label: "Staff & Doctors",
        route: "/staff",
        icon: Users,
        roles: ["admin"],
      },
      {
        label: "Clinic Settings",
        route: "/settings",
        icon: Settings,
        roles: ["admin"],
      },
    ],
  },
];

const SETUP_TASKS = [
  {
    id: 1,
    title: "Clinic Profile & Operating Hours",
    completed: true,
    route: "/settings",
    roles: ["admin"],
  },
  {
    id: 2,
    title: "Add Staff & Doctors",
    completed: true,
    route: "/staff",
    roles: ["admin"],
  },
  {
    id: 3,
    title: "Configure Appointment Slots",
    completed: false,
    route: "/schedules",
    departments: [DEPARTMENTS.RECEPTION],
  },
  {
    id: 4,
    title: "Setup Billing & Insurance Codes",
    completed: false,
    route: "/billing",
    departments: [DEPARTMENTS.RECEPTION],
  },
];

function getSessionValue(key, fallback) {
  return sessionStorage.getItem(key) || localStorage.getItem(key) || fallback;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const outlet = useOutlet();

  const role = getSessionValue("role", "Administrator");
  const department = (
    getSessionValue("department", DEPARTMENTS.ADMIN) || ""
  ).toLowerCase();
  const facility = getSessionValue("facility", "Medical");

  const [userName, setUserName] = useState(() =>
    getSessionValue("userName", "Admin")
  );
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [accessNotice, setAccessNotice] = useState("");

  const [statsData, setStatsData] = useState({
    totalPatients: 0,
    todayAppointments: 0,
  });

  // Filter navigation groups by RBAC
  const visibleNavGroups = useMemo(() => {
    return DEPARTMENT_NAV.map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccess(item, role, department)),
    })).filter((group) => group.items.length > 0);
  }, [role, department]);

  const visibleSetupTasks = useMemo(
    () => SETUP_TASKS.filter((task) => canAccess(task, role, department)),
    [role, department]
  );

  // Guard nested outlet routes against direct URL access
  useEffect(() => {
    if (!outlet) return;
    const allItems = DEPARTMENT_NAV.flatMap((g) => g.items);
    const matched = allItems.find((item) =>
      location.pathname.startsWith(item.route) && item.route !== "/admin"
    );
    if (matched && !canAccess(matched, role, department)) {
      navigate("/admin", { replace: true });
    }
  }, [outlet, location.pathname, role, department, navigate]);

  const fetchDashboardData = useCallback(async (signal) => {
    setLoading(true);
    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [clientsRes, apptsRes] = await Promise.all([
        fetch("/api/clients", { headers, signal }).then((res) =>
          res.ok ? res.json() : []
        ),
        fetch("/api/appointments", { headers, signal }).then((res) =>
          res.ok ? res.json() : []
        ),
      ]);

      if (signal?.aborted) return;

      const clientList = Array.isArray(clientsRes)
        ? clientsRes
        : clientsRes.clients || [];
      const apptList = Array.isArray(apptsRes)
        ? apptsRes
        : apptsRes.appointments || [];

      setAppointments(apptList.slice(0, 5));
      setStatsData({
        totalPatients: clientList.length || 0,
        todayAppointments: apptList.length || 0,
      });
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Error loading dashboard data:", error);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboardData(controller.signal);
    return () => controller.abort();
  }, [fetchDashboardData]);

  const handleOpenAppointmentForm = (client = null) => {
    const allowed = canAccess(
      { departments: [DEPARTMENTS.RECEPTION, DEPARTMENTS.GENERAL, DEPARTMENTS.DENTAL] },
      role,
      department
    );
    if (!allowed) {
      setAccessNotice("Your department does not have permission to book appointments.");
      return;
    }
    setAccessNotice("");
    setSelectedClient(client);
    setIsAppointmentModalOpen(true);
  };

  const handleCloseAppointmentForm = () => {
    setSelectedClient(null);
    setIsAppointmentModalOpen(false);
  };

  const handleAppointmentSuccess = () => {
    handleCloseAppointmentForm();
    fetchDashboardData();
  };

  const handleLogout = async () => {
    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      if (token) {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch (err) {
      console.error("Logout request error:", err);
    } finally {
      sessionStorage.clear();
      localStorage.clear();
      setUserName("Admin");
      navigate("/login", { replace: true });
    }
  };

  const completedSetupCount = visibleSetupTasks.filter((t) => t.completed).length;

  const stats = [
    {
      title: "Total Patients",
      value: statsData.totalPatients,
      description: "Registered patients",
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/60",
      accent: "from-blue-500 to-cyan-500",
    },
    {
      title: "Today's Appointments",
      value: statsData.todayAppointments,
      description: "Booked sessions",
      icon: Calendar,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-950/60",
      accent: "from-emerald-500 to-teal-500",
    },
    {
      title: "Active Doctors",
      value: "14",
      description: "2 currently on leave",
      icon: Stethoscope,
      color: "text-violet-600",
      bg: "bg-violet-50 dark:bg-violet-950/60",
      accent: "from-violet-500 to-purple-500",
    },
    {
      title: "Pending Prescriptions",
      value: "19",
      description: "Requires dispatch",
      icon: Pill,
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950/60",
      accent: "from-amber-500 to-orange-500",
    },
  ];

  const quickActions = useMemo(
    () =>
      [
        {
          title: "New Appointment",
          description: "Schedule a patient",
          icon: Calendar,
          action: () => handleOpenAppointmentForm(),
          color: "bg-blue-600 hover:bg-blue-700",
          departments: [DEPARTMENTS.RECEPTION, DEPARTMENTS.GENERAL, DEPARTMENTS.DENTAL],
        },
        {
          title: "Add Patient",
          description: "Register a patient",
          icon: UserPlus,
          action: () => navigate("/client"),
          color: "bg-emerald-600 hover:bg-emerald-700",
          departments: [DEPARTMENTS.RECEPTION],
        },
        {
          title: "Consultation",
          description: "Open consultation",
          icon: Stethoscope,
          action: () => navigate("/consult"),
          color: "bg-violet-600 hover:bg-violet-700",
          departments: [DEPARTMENTS.GENERAL],
        },
        {
          title: "View Patients",
          description: "Manage patient records",
          icon: Users,
          action: () => navigate("/list"),
          color: "bg-slate-800 hover:bg-slate-900",
          departments: [DEPARTMENTS.NURSING, DEPARTMENTS.RECEPTION, DEPARTMENTS.GENERAL],
        },
      ].filter((qa) => canAccess(qa, role, department)),
    [role, department, navigate]
  );

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900 flex flex-col md:flex-row dark:bg-slate-950 dark:text-slate-100">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-blue-100/40 blur-3xl dark:bg-blue-900/20" />
        <div className="absolute top-[45%] -left-40 h-96 w-96 rounded-full bg-cyan-100/30 blur-3xl dark:bg-cyan-900/15" />
      </div>

      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR NAVIGATION (GROUPED BY DEPARTMENT) */}
      <aside
        className={`fixed md:sticky top-0 left-0 h-screen w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between z-50 transition-transform duration-300 ease-in-out shrink-0 dark:bg-slate-900 dark:border-slate-800 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-5 overflow-y-auto flex-1">
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-md shadow-blue-500/20">
                <Building2 className="text-white" size={20} />
              </div>
              <div className="leading-tight">
                <h1 className="font-bold text-slate-900 text-base truncate max-w-32.5 dark:text-slate-100">
                  {facility}
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Online
                </span>
              </div>
            </div>

            <button
              type="button"
              className="md:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg dark:hover:text-slate-200"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="space-y-6" aria-label="Department navigation">
            {visibleNavGroups.map((group) => (
              <div key={group.key}>
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 dark:text-slate-500">
                  {group.department}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.route;

                    return (
                      <Link
                        key={item.route}
                        to={item.route}
                        onClick={() => setIsSidebarOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                          isActive
                            ? "bg-blue-50 text-blue-600 border border-blue-100 shadow-sm dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-900"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                        }`}
                      >
                        <Icon
                          size={17}
                          className={
                            isActive
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-slate-400 dark:text-slate-500"
                          }
                        />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-blue-100/70 border border-blue-200/50 flex items-center justify-center shrink-0 dark:bg-blue-950 dark:border-blue-900">
                <Shield size={16} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div className="leading-tight truncate max-w-28">
                <p className="text-xs font-bold text-slate-800 truncate dark:text-slate-100">
                  {userName}
                </p>
                <p className="text-[10px] text-slate-400 capitalize truncate dark:text-slate-400">
                  {role} • {department.replace("_", " ")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors dark:hover:bg-red-950/60"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="bg-white/80 backdrop-blur-md sticky top-0 z-30 border-b border-slate-200/80 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 dark:bg-slate-900/85 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open sidebar"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate dark:text-slate-100">
                Welcome back, {userName}
              </h2>
              <p className="text-xs text-slate-500 truncate dark:text-slate-400">
                {facility} • {department.replace("_", " ")} overview
              </p>
            </div>
          </div>

          <ThemeSwitch />
        </header>

        <main className="p-4 sm:p-8 flex-1 space-y-8">
          {accessNotice && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 flex items-center justify-between"
            >
              <span>{accessNotice}</span>
              <button
                type="button"
                onClick={() => setAccessNotice("")}
                className="text-amber-700 hover:text-amber-900"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {outlet ? (
            outlet
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden dark:bg-slate-900 dark:border-slate-800"
                    >
                      <div
                        className={`absolute top-0 left-0 right-0 h-1 bg-linear-to-r ${item.accent}`}
                      />
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs font-medium text-slate-500 mb-1 dark:text-slate-400">
                            {item.title}
                          </p>
                          <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                            {loading ? (
                              <Loader2
                                className="animate-spin text-slate-400"
                                size={20}
                              />
                            ) : (
                              item.value
                            )}
                          </h3>
                        </div>
                        <div className={`p-3 rounded-xl ${item.bg} ${item.color}`}>
                          <Icon size={20} />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-3 flex items-center gap-1">
                        <TrendingUp size={12} className="text-emerald-500" />
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {quickActions.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 dark:text-slate-300">
                    Quick Actions
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {quickActions.map((qa) => {
                      const Icon = qa.icon;
                      return (
                        <button
                          key={qa.title}
                          type="button"
                          onClick={qa.action}
                          className={`${qa.color} text-white p-4 rounded-2xl shadow-sm text-left transition-all flex items-center justify-between group`}
                        >
                          <div>
                            <p className="font-bold text-sm">{qa.title}</p>
                            <p className="text-xs text-white/80">
                              {qa.description}
                            </p>
                          </div>
                          <div className="p-2 bg-white/10 rounded-xl group-hover:scale-110 transition-transform">
                            <Icon size={18} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {visibleSetupTasks.length > 0 && (
                  <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 dark:text-slate-100">
                        <Sparkles size={16} className="text-amber-500" />
                        Clinic Setup Checklist
                      </h3>
                      <span className="text-xs font-semibold text-slate-400">
                        {completedSetupCount}/{visibleSetupTasks.length} Done
                      </span>
                    </div>

                    <div className="space-y-2">
                      {visibleSetupTasks.map((task) => (
                        <div
                          key={task.id}
                          onClick={() => navigate(task.route)}
                          className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors dark:border-slate-800 dark:hover:bg-slate-800/70"
                        >
                          <div className="flex items-center gap-3">
                            {task.completed ? (
                              <CheckCircle2
                                size={18}
                                className="text-emerald-500 shrink-0"
                              />
                            ) : (
                              <Circle
                                size={18}
                                className="text-slate-300 shrink-0 dark:text-slate-600"
                              />
                            )}
                            <span
                              className={`text-xs font-medium ${
                                task.completed
                                  ? "line-through text-slate-400"
                                  : "text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>
                          <ChevronRight size={14} className="text-slate-400" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className={`${
                    visibleSetupTasks.length > 0 ? "lg:col-span-2" : "lg:col-span-3"
                  } bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 dark:text-slate-100">
                      <Clock3 size={16} className="text-blue-600" />
                      Recent Appointments
                    </h3>
                    <Link
                      to="/appointment"
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 dark:text-blue-400"
                    >
                      View All <ArrowRight size={12} />
                    </Link>
                  </div>

                  {loading ? (
                    <div className="flex justify-center p-8">
                      <Loader2 className="animate-spin text-slate-400" size={24} />
                    </div>
                  ) : appointments.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      No recent appointments found.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {appointments.map((appt, i) => (
                        <div
                          key={appt.id || appt._id || i}
                          className="py-3 flex items-center justify-between hover:bg-slate-50/50 px-2 rounded-xl transition-colors dark:hover:bg-slate-800/50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs dark:bg-blue-950 dark:text-blue-300">
                              {appt.clientName?.[0] || "P"}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {appt.clientName || "Unnamed Patient"}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {appt.date || "Today"} •{" "}
                                {appt.time || "Scheduled"}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-900">
                            {appt.status || "Confirmed"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {isAppointmentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200 dark:bg-slate-900">
            <div className="h-1.5 bg-linear-to-r from-blue-600 via-cyan-500 to-emerald-500" />

            <button
              type="button"
              onClick={handleCloseAppointmentForm}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors z-10 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close appointment form"
            >
              <X size={18} />
            </button>

            <div className="p-1 sm:p-2">
              <AppointmentForm
                preselectedClient={selectedClient}
                onCancel={handleCloseAppointmentForm}
                onSuccess={handleAppointmentSuccess}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}