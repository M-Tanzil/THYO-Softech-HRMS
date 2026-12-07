
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../services/storage/currentUser";
import api from "../../services/api/axios";

import {
  Users,
  UserCheck,
  UserMinus,
  Clock3,
  CalendarDays,
  UserPlus,
  Building2,
  BriefcaseBusiness,
  ArrowUpRight,
  MoreHorizontal,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

const defaultStats = {
  totalEmployees: 0,
  presentToday: 0,
  onLeave: 0,
  lateArrivals: 0,
  pendingLeaveRequests: 0,
  attendancePercentage: 0,
};

const formatDate = (date) => {
  if (!date) return "Today";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${date}T00:00:00Z`));
};

const formatTime = (date) => {
  if (!date) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
};

const getInitials = (name) =>
  (name || "Employee")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

const getStatusDetails = (status) => {
  switch (status) {
    case "PRESENT":
      return {
        label: "Present",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-100",
        icon: CheckCircle2,
      };

    case "LATE":
      return {
        label: "Late",
        className: "bg-red-50 text-red-700 ring-red-100",
        icon: AlertCircle,
      };

    case "ON_LEAVE":
      return {
        label: "On Leave",
        className: "bg-amber-50 text-amber-700 ring-amber-100",
        icon: CalendarDays,
      };

    default:
      return {
        label: "Not Marked",
        className: "bg-gray-100 text-gray-600 ring-gray-200",
        icon: Clock3,
      };
  }
};

function AdminDashboard() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    name: "Administrator",
    photo: "",
    designation: "Super Admin",
  });

  const [dashboard, setDashboard] = useState({
    date: "",
    stats: defaultStats,
    recentEmployees: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load saved admin profile
  useEffect(() => {
    const user = getCurrentUser();

    const userKey =
      user?.id || user?.email || user?.employeeId || "default";

    const profileKey = `thyo_profile_Admin_${userKey}`;

    const loadProfile = () => {
      try {
        const savedProfile = localStorage.getItem(profileKey);

        if (!savedProfile) return;

        const parsedProfile = JSON.parse(savedProfile);

        setProfile((previous) => ({
          ...previous,
          ...parsedProfile,
        }));
      } catch (error) {
        console.error("Unable to load Admin profile:", error);
      }
    };

    loadProfile();

    window.addEventListener("thyo-profile-updated", loadProfile);
    window.addEventListener("storage", loadProfile);

    return () => {
      window.removeEventListener("thyo-profile-updated", loadProfile);
      window.removeEventListener("storage", loadProfile);
    };
  }, []);

  // Fetch real dashboard data
  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/dashboard/admin");
      const result = response.data?.data;

      if (!result) {
        throw new Error("Dashboard data was not returned by the server.");
      }

      setDashboard({
        date: result.date || "",
        stats: {
          ...defaultStats,
          ...(result.stats || {}),
        },
        recentEmployees: Array.isArray(result.recentEmployees)
          ? result.recentEmployees
          : [],
      });
    } catch (error) {
      console.error("Admin dashboard fetch error:", error);

      setError(
        error.response?.data?.message ||
          error.message ||
          "Unable to load dashboard data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const stats = [
    {
      title: "Total Employees",
      value: dashboard.stats.totalEmployees,
      description: "Active employees",
      icon: Users,
      iconBg: "bg-indigo-50",
      iconColor: "text-indigo-600",
      accent: "bg-indigo-500",
      valueColor: "text-gray-950",
    },
    {
      title: "Present Today",
      value: dashboard.stats.presentToday,
      change: `${dashboard.stats.attendancePercentage}%`,
      description: "Attendance rate",
      icon: UserCheck,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      accent: "bg-emerald-500",
      valueColor: "text-emerald-700",
    },
    {
      title: "On Leave",
      value: dashboard.stats.onLeave,
      description: "Approved leave",
      icon: UserMinus,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      accent: "bg-amber-500",
      valueColor: "text-amber-700",
    },
    {
      title: "Late Arrivals",
      value: dashboard.stats.lateArrivals,
      description: "Late check-ins today",
      icon: Clock3,
      iconBg: "bg-rose-50",
      iconColor: "text-rose-600",
      accent: "bg-rose-500",
      valueColor: "text-rose-700",
    },
    {
      title: "Pending Leave",
      value: dashboard.stats.pendingLeaveRequests,
      description: "Awaiting approval",
      icon: CalendarDays,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      accent: "bg-violet-500",
      valueColor: "text-violet-700",
    },
  ];

  const attendancePercentage = Math.min(
    100,
    Math.max(0, Number(dashboard.stats.attendancePercentage) || 0)
  );

  const quickActions = [
    {
      title: "Add Employee",
      description: "Create a new employee record",
      icon: UserPlus,
      iconBg: "bg-indigo-50",
      iconColor: "text-indigo-600",
      path: "/admin/employees",
    },
    {
      title: "Organization",
      description: "Manage company and branches",
      icon: Building2,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      path: "/admin/organization",
    },
    {
      title: "Departments",
      description: "Organize company teams",
      icon: BriefcaseBusiness,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      path: "/admin/departments",
    },
  ];

  return (
    <div className="min-h-full space-y-7 bg-[#f7f8fc] pb-8">
      {/* Premium welcome header */}
      <section className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-[#111b42] via-[#202d68] to-[#4338a8] px-6 py-7 text-white shadow-xl shadow-indigo-950/10 sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-4 -top-16 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-32 right-1/4 h-72 w-72 rounded-full bg-indigo-400/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-indigo-100 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              THYO SOFTTECH · ADMINISTRATION
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Welcome back, {profile.name || "Admin"}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100/80 sm:text-base">
              Your organization at a glance. Monitor workforce activity,
              attendance and important updates from one place.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur-sm">
                <CalendarDays className="h-4 w-4 text-indigo-200" />
                <span className="text-sm font-medium text-white">
                  {formatDate(dashboard.date)}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                <span className="text-sm font-medium text-white">
                  {profile.designation || profile.role || "Super Admin"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md lg:min-w-[245px]">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/15 text-lg font-bold text-white">
              {profile.photo ? (
                <img
                  src={profile.photo}
                  alt="Admin profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile.name)
              )}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-medium text-indigo-100/70">
                Signed in as
              </p>
              <p className="mt-1 truncate text-base font-semibold text-white">
                {profile.name || "Administrator"}
              </p>
              <p className="mt-1 text-xs text-indigo-100/70">
                {profile.designation || profile.role || "Super Admin"}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5">
          <p className="text-xs font-medium text-indigo-100/70">
            Workforce overview and administration
          </p>

          <button
            type="button"
            onClick={fetchDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-800 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh data
          </button>
        </div>
      </section>

      {/* Error message */}
      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>

          <button
            type="button"
            onClick={fetchDashboard}
            className="text-sm font-semibold text-red-700 hover:underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Section heading */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Organization insights
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Workforce overview
            </h2>
          </div>

          <span className="text-xs font-medium text-slate-400">
            Live dashboard data
          </span>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-950/5"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-1 ${stat.accent} opacity-80`}
                />

                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.iconBg}`}
                  >
                    <Icon className={`h-5 w-5 ${stat.iconColor}`} />
                  </div>

                  <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-indigo-500" />
                </div>

                <p className="mt-5 text-[13px] font-semibold text-slate-500">
                  {stat.title}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3
                    className={`text-3xl font-bold tracking-tight ${stat.valueColor}`}
                  >
                    {loading ? "—" : stat.value}
                  </h3>

                  {stat.change && (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                      {loading ? "—" : stat.change}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-xs font-medium text-slate-400">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Attendance and quick actions */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Attendance overview */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600">
                Daily report
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                Attendance overview
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Today's workforce attendance summary
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/admin/attendance")}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              View details
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 items-center gap-8 md:grid-cols-2">
            {/* Attendance circle */}
            <div className="flex flex-col items-center justify-center">
              <div
                className="relative flex h-52 w-52 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#4f46e5 ${attendancePercentage}%, #e8eaf5 ${attendancePercentage}% 100%)`,
                }}
              >
                <div className="absolute inset-3 rounded-full bg-white shadow-inner" />

                <div className="relative z-10 flex flex-col items-center">
                  <span className="text-4xl font-bold tracking-tight text-slate-900">
                    {loading ? "—" : `${attendancePercentage}%`}
                  </span>
                  <span className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Attendance
                  </span>
                  <span className="mt-2 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
                    Today's rate
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs font-medium text-slate-400">
                Based on available attendance data
              </p>
            </div>

            {/* Attendance details */}
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
                    <UserCheck className="h-4 w-4 text-emerald-600" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Present
                    </p>
                    <p className="text-xs text-slate-500">Checked in today</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-emerald-700">
                  {loading ? "—" : dashboard.stats.presentToday}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/70 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
                    <CalendarDays className="h-4 w-4 text-amber-600" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      On Leave
                    </p>
                    <p className="text-xs text-slate-500">Approved leave</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-amber-700">
                  {loading ? "—" : dashboard.stats.onLeave}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/70 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
                    <Clock3 className="h-4 w-4 text-rose-600" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Late Arrivals
                    </p>
                    <p className="text-xs text-slate-500">Late check-ins</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-rose-700">
                  {loading ? "—" : dashboard.stats.lateArrivals}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600">
              Shortcuts
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Quick actions
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Frequently used administration tools
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <button
                  key={action.title}
                  type="button"
                  onClick={() => navigate(action.path)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-left transition duration-200 hover:border-indigo-200 hover:bg-indigo-50/70"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${action.iconBg}`}
                  >
                    <Icon className={`h-5 w-5 ${action.iconColor}`} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-slate-800">
                      {action.title}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {action.description}
                    </span>
                  </span>

                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
            <div className="flex items-center gap-2 text-indigo-700">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs font-bold">Administration tip</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Keep employee records and attendance information updated for
              accurate workforce reporting.
            </p>
          </div>
        </div>
      </section>

      {/* Recent employees */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600">
              Workforce
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Recent employees
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Latest employee records and today's attendance
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/admin/employees")}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50"
          >
            View all employees
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-left">
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Employee
                </th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Department
                </th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Check-in
                </th>
                <th className="px-6 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan="5"
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    Loading employee records...
                  </td>
                </tr>
              ) : dashboard.recentEmployees.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-14 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                      <Users className="h-6 w-6 text-slate-400" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-700">
                      No employee records found
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Recent employee records will appear here.
                    </p>
                  </td>
                </tr>
              ) : (
                dashboard.recentEmployees.map((employee) => {
                  const status = getStatusDetails(employee.status);
                  const StatusIcon = status.icon;

                  return (
                    <tr
                      key={employee.id}
                      className="border-b border-slate-100 last:border-0 transition hover:bg-indigo-50/30"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-indigo-100 text-sm font-bold text-indigo-700">
                            {employee.profileImage ? (
                              <img
                                src={employee.profileImage}
                                alt={employee.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(employee.name)
                            )}
                          </div>

                          <div>
                            <p className="text-sm font-bold text-slate-800">
                              {employee.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {employee.designation || employee.employeeCode}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm font-medium text-slate-600">
                        {employee.department || "—"}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${status.className}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {status.label}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-sm font-semibold text-slate-600">
                        {formatTime(employee.checkInAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => navigate("/admin/employees")}
                          title="View employees"
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <MoreHorizontal className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3">
          <p className="text-xs font-medium text-slate-400">
            Recent employee activity
          </p>
          <span className="text-xs font-semibold text-slate-500">
            {loading ? "Loading..." : `${dashboard.recentEmployees.length} records`}
          </span>
        </div>
      </section>
    </div>
  );
}

export default AdminDashboard;
