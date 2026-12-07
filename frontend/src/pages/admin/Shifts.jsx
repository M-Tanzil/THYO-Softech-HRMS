
import { useEffect, useMemo, useState } from "react";
import {
  Clock3,
  Building2,
  MapPin,
  Plus,
  Search,
  Pencil,
  Power,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import api from "../../services/api/axios";
import {
  getShifts,
  createShift,
  updateShift,
  updateShiftStatus,
} from "../../services/api/shifts";

const weekdays = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

const initialForm = {
  companyId: "",
  branchId: "",
  name: "",
  startTime: "09:00",
  endTime: "18:00",
  graceMinutes: "15",
  regularHours: "9",
  weeklyOffDays: ["SUNDAY"],
  status: "ACTIVE",
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

const isActive = (item) =>
  String(item.status || "ACTIVE").toUpperCase() === "ACTIVE";

function formatTime(time) {
  if (!time) return "—";

  const [hours, minutes] = String(time).slice(0, 5).split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDuration(start, end) {
  if (!start || !end) return "—";

  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);

  const startValue = startHour * 60 + startMinute;
  let endValue = endHour * 60 + endMinute;

  if (endValue <= startValue) {
    endValue += 24 * 60;
  }

  const minutes = endValue - startValue;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes
    ? `${hours}h ${remainingMinutes}m`
    : `${hours} hours`;
}

function Shifts() {
  const [shifts, setShifts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [branches, setBranches] = useState([]);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [shiftData, companyResponse, branchResponse] =
        await Promise.all([
          getShifts(),
          api.get("/companies"),
          api.get("/branches"),
        ]);

      setShifts(Array.isArray(shiftData) ? shiftData : []);
      setCompanies(
        Array.isArray(companyResponse.data?.data)
          ? companyResponse.data.data
          : []
      );
      setBranches(
        Array.isArray(branchResponse.data?.data)
          ? branchResponse.data.data
          : []
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeCompanies = useMemo(
    () => companies.filter(isActive),
    [companies]
  );

  const activeBranches = useMemo(
    () => branches.filter(isActive),
    [branches]
  );

  const availableBranches = useMemo(
    () =>
      activeBranches.filter(
        (branch) => branch.companyId === form.companyId
      ),
    [activeBranches, form.companyId]
  );

  const filteredShifts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return shifts;

    return shifts.filter((shift) =>
      [
        shift.name,
        shift.company?.name,
        shift.branch?.name,
        shift.branch?.code,
        shift.startTime,
        shift.endTime,
        shift.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [shifts, search]);

  const activeCount = shifts.filter(isActive).length;

  const averageGrace = shifts.length
    ? Math.round(
        shifts.reduce(
          (total, shift) => total + Number(shift.graceMinutes || 0),
          0
        ) / shifts.length
      )
    : 0;

  const openCreate = () => {
    const companyId = activeCompanies[0]?.id || "";

    const firstBranch = activeBranches.find(
      (branch) => branch.companyId === companyId
    );

    setEditingId(null);
    setForm({
      ...initialForm,
      companyId,
      branchId: firstBranch?.id || "",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const openEdit = (shift) => {
    setEditingId(shift.id);

    setForm({
      companyId: shift.companyId || shift.company?.id || "",
      branchId: shift.branchId || shift.branch?.id || "",
      name: shift.name || "",
      startTime: shift.startTime?.slice(0, 5) || "09:00",
      endTime: shift.endTime?.slice(0, 5) || "18:00",
      graceMinutes: String(shift.graceMinutes ?? 0),
      regularHours:
        shift.regularHours == null
          ? ""
          : String(shift.regularHours),
      weeklyOffDays: shift.weeklyOffDays || ["SUNDAY"],
      status: shift.status || "ACTIVE",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const handleCompanyChange = (companyId) => {
    const firstBranch = activeBranches.find(
      (branch) => branch.companyId === companyId
    );

    setForm((previous) => ({
      ...previous,
      companyId,
      branchId: firstBranch?.id || "",
    }));
  };

  const toggleWeekday = (day) => {
    setForm((previous) => ({
      ...previous,
      weeklyOffDays: previous.weeklyOffDays.includes(day)
        ? previous.weeklyOffDays.filter((item) => item !== day)
        : [...previous.weeklyOffDays, day],
    }));
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.companyId) {
      setError("Please select a company.");
      return;
    }

    if (!form.branchId) {
      setError("Please select a branch.");
      return;
    }

    if (form.startTime === form.endTime) {
      setError("Start time and end time cannot be the same.");
      return;
    }

    if (Number(form.graceMinutes) < 0) {
      setError("Grace minutes cannot be negative.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        companyId: form.companyId,
        branchId: form.branchId,
        name: form.name.trim(),
        startTime: form.startTime,
        endTime: form.endTime,
        graceMinutes: Number(form.graceMinutes || 0),
        regularHours:
          form.regularHours === ""
            ? null
            : Number(form.regularHours),
        weeklyOffDays: form.weeklyOffDays,
        status: form.status,
      };

      if (editingId) {
        await updateShift(editingId, payload);
        setSuccess("Shift updated successfully.");
      } else {
        await createShift(payload);
        setSuccess("Shift created successfully.");
      }

      setModalOpen(false);
      setEditingId(null);
      setForm(initialForm);

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (shift) => {
    const nextStatus = isActive(shift) ? "INACTIVE" : "ACTIVE";

    const confirmed = window.confirm(
      `${nextStatus === "INACTIVE" ? "Deactivate" : "Activate"} ${shift.name}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await updateShiftStatus(shift.id, nextStatus);

      setSuccess(
        `${shift.name} ${
          nextStatus === "ACTIVE" ? "activated" : "deactivated"
        } successfully.`
      );

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Organization
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Shifts
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage working shifts, timings, and employee schedules.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Shift
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Clock3 className="h-5 w-5 text-indigo-600" />}
          label="Total Shifts"
          value={shifts.length}
        />

        <SummaryCard
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          label="Active Shifts"
          value={activeCount}
        />

        <SummaryCard
          icon={<Building2 className="h-5 w-5 text-purple-600" />}
          label="Branches with Shifts"
          value={new Set(shifts.map((item) => item.branchId)).size}
        />

        <SummaryCard
          icon={<Clock3 className="h-5 w-5 text-orange-600" />}
          label="Average Grace Time"
          value={`${averageGrace} min`}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Shift Directory
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Live shift records from your database.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search shifts..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                {[
                  "Shift",
                  "Company / Branch",
                  "Working Hours",
                  "Grace",
                  "Weekly Off",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className={`px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                      heading === "Actions" ? "text-right" : ""
                    }`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    <LoaderCircle className="mx-auto mb-2 h-6 w-6 animate-spin" />
                    Loading shifts...
                  </td>
                </tr>
              ) : filteredShifts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-sm text-gray-500"
                  >
                    No shifts found.
                  </td>
                </tr>
              ) : (
                filteredShifts.map((shift) => (
                  <tr
                    key={shift.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
                          <Clock3 className="h-5 w-5 text-indigo-600" />
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {shift.name}
                          </p>
                          <p className="text-xs text-gray-400">
                            {shift.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-gray-800">
                        {shift.company?.name || "—"}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="h-3 w-3" />
                        {shift.branch?.name || "—"}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      <p className="text-sm font-semibold text-gray-900">
                        {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
                      </p>
                      <p className="mt-1 text-xs text-gray-400">
                        {getDuration(shift.startTime, shift.endTime)}
                        {shift.regularHours != null
                          ? ` · ${shift.regularHours} regular hours`
                          : ""}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700">
                        {shift.graceMinutes ?? 0} min
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {(shift.weeklyOffDays || [])
                        .map(
                          (day) =>
                            day.charAt(0) + day.slice(1).toLowerCase()
                        )
                        .join(", ") || "None"}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          isActive(shift)
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isActive(shift) ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(shift)}
                          title="Edit shift"
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          onClick={() => handleStatus(shift)}
                          title={isActive(shift) ? "Deactivate" : "Activate"}
                          className={`rounded-lg p-2 ${
                            isActive(shift)
                              ? "text-red-600 hover:bg-red-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

{modalOpen && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
    <div className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

      {/* Premium accent */}
      <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
        <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
              <Clock3 className="h-7 w-7" />
            </div>

            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                  Workforce Management
                </span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-bold text-indigo-700">
                  SCHEDULE
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {editingId ? "Edit Work Shift" : "Create New Shift"}
              </h2>

              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Configure shift timings, branch and weekly schedule.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            disabled={saving}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Form content */}
      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex-1 space-y-6 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* SECTION 1: BASIC DETAILS */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Shift Information
                </h3>
                <p className="text-xs text-slate-400">
                  Basic details and branch assignment
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Company <span className="text-red-500">*</span>
                </label>

                <select
                  required
                  value={form.companyId}
                  onChange={(event) =>
                    handleCompanyChange(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="">Select company</option>
                  {activeCompanies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Branch <span className="text-red-500">*</span>
                </label>

                <select
                  required
                  value={form.branchId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      branchId: event.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="">Select branch</option>
                  {availableBranches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name} ({branch.code})
                    </option>
                  ))}
                </select>

                {form.companyId && availableBranches.length === 0 && (
                  <p className="mt-2 text-xs text-red-600">
                    No active branches available for this company.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Shift Name <span className="text-red-500">*</span>
              </label>

              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. General Shift, Morning Shift"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              />
            </div>
          </section>

          {/* SECTION 2: WORKING HOURS */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Clock3 className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Working Hours
                </h3>
                <p className="text-xs text-slate-400">
                  Set shift duration and attendance grace period
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Start Time <span className="text-red-500">*</span>
                </label>

                <input
                  required
                  type="time"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      startTime: event.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  End Time <span className="text-red-500">*</span>
                </label>

                <input
                  required
                  type="time"
                  value={form.endTime}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      endTime: event.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>
            </div>

            {/* Duration Preview */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                  Scheduled Duration
                </p>
                <p className="mt-1 text-sm font-bold text-indigo-950">
                  {getDuration(form.startTime, form.endTime)}
                </p>
              </div>

              <div className="rounded-xl bg-white/80 p-2.5 text-indigo-600 shadow-sm">
                <Clock3 className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Grace Period
                </label>

                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.graceMinutes}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        graceMinutes: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-16 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                    Minutes
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Regular Working Hours
                </label>

                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.25"
                    value={form.regularHours}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        regularHours: event.target.value,
                      })
                    }
                    placeholder="e.g. 8.5"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-14 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                    Hours
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: WEEKLY SCHEDULE */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Weekly Schedule
                </h3>
                <p className="text-xs text-slate-400">
                  Select weekly holidays for this shift
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {weekdays.map((day) => {
                const selected = form.weeklyOffDays.includes(day);

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleWeekday(day)}
                    className={`rounded-xl border px-2 py-3 text-center transition duration-200 ${
                      selected
                        ? "border-indigo-300 bg-indigo-50 text-indigo-700 shadow-sm"
                        : "border-slate-200 bg-white text-slate-500 hover:border-indigo-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wide">
                      {day.slice(0, 3)}
                    </span>
                    <span
                      className={`mt-1 block text-[9px] font-semibold ${
                        selected ? "text-indigo-500" : "text-slate-400"
                      }`}
                    >
                      {selected ? "OFF" : "WORK"}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-slate-400">
              Selected days will be saved as weekly off days.
            </p>
          </section>

          {/* STATUS */}
          {editingId && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Shift Status
              </label>

              <select
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </section>
          )}
        </div>

        {/* Premium Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="hidden text-xs text-slate-400 sm:block">
            <span className="font-semibold text-slate-600">*</span> Required fields
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                saving ||
                activeCompanies.length === 0 ||
                availableBranches.length === 0
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:flex-none"
            >
              {saving ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {editingId ? "Save Changes" : "Create Shift"}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
)}

    </div>
  );
}

function SummaryCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-50">
        {icon}
      </div>

      <p className="mt-4 text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-950">{value}</p>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

export default Shifts;
