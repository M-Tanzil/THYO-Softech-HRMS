
import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  XCircle,
  Search,
  Plus,
  UserPlus,
  X,
  Pencil,
  AlertCircle,
} from "lucide-react";

const initialRequests = [
  {
    id: "LR001",
    employee: "Priya Das",
    department: "Finance",
    type: "Casual Leave",
    from: "2026-09-28",
    to: "2026-09-29",
    days: 2,
    reason: "Personal work",
    status: "Pending",
  },
  {
    id: "LR002",
    employee: "Rahul Kumar",
    department: "Human Resources",
    type: "Sick Leave",
    from: "2026-09-28",
    to: "2026-09-28",
    days: 1,
    reason: "Health reasons",
    status: "Approved",
  },
  {
    id: "LR003",
    employee: "Riya Pradhan",
    department: "Design",
    type: "Annual Leave",
    from: "2026-10-02",
    to: "2026-10-04",
    days: 3,
    reason: "Family vacation",
    status: "Pending",
  },
  {
    id: "LR004",
    employee: "Amit Kumar",
    department: "Engineering",
    type: "Casual Leave",
    from: "2026-09-25",
    to: "2026-09-26",
    days: 2,
    reason: "Personal work",
    status: "Rejected",
  },
];

const emptyForm = {
  employee: "",
  department: "",
  type: "Casual Leave",
  from: "",
  to: "",
  reason: "",
  status: "Pending",
};

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const calculateDays = (from, to) => {
  if (!from || !to) return 0;

  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);

  const difference = Math.round(
    (end - start) / (1000 * 60 * 60 * 24)
  );

  return difference >= 0 ? difference + 1 : 0;
};

function Leave() {
  const [leaveRequests, setLeaveRequests] = useState(initialRequests);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const pending = leaveRequests.filter(
    (item) => item.status === "Pending"
  ).length;

  const approved = leaveRequests.filter(
    (item) => item.status === "Approved"
  ).length;

  const rejected = leaveRequests.filter(
    (item) => item.status === "Rejected"
  ).length;

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return leaveRequests;

    return leaveRequests.filter((item) =>
      [
        item.employee,
        item.department,
        item.type,
        item.status,
        item.reason,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [leaveRequests, search]);

  const duration = calculateDays(form.from, form.to);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowModal(true);
  };

  const openEditModal = (request) => {
    setEditingId(request.id);
    setForm({
      employee: request.employee,
      department: request.department,
      type: request.type,
      from: request.from,
      to: request.to,
      reason: request.reason || "",
      status: request.status,
    });
    setError("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!form.employee.trim() || !form.department.trim()) {
      setError("Please enter employee name and department.");
      return;
    }

    if (!form.from || !form.to || duration <= 0) {
      setError("Please select a valid leave date range.");
      return;
    }

    if (editingId) {
      setLeaveRequests((current) =>
        current.map((item) =>
          item.id === editingId
            ? {
                ...item,
                ...form,
                employee: form.employee.trim(),
                department: form.department.trim(),
                reason: form.reason.trim(),
                days: duration,
              }
            : item
        )
      );
      setSuccess("Leave request updated successfully.");
    } else {
      const newRequest = {
        id: `LR${String(Date.now()).slice(-6)}`,
        ...form,
        employee: form.employee.trim(),
        department: form.department.trim(),
        reason: form.reason.trim(),
        days: duration,
        status: "Pending",
      };

      setLeaveRequests((current) => [newRequest, ...current]);
      setSuccess("Leave request created successfully.");
    }

    closeModal();
  };

  const updateStatus = (id, status) => {
    setLeaveRequests((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status } : item
      )
    );

    setSuccess(`Leave request ${status.toLowerCase()} successfully.`);
  };

  const getStatusStyle = (status) => {
    if (status === "Approved") {
      return "bg-emerald-50 text-emerald-700";
    }
    if (status === "Rejected") {
      return "bg-red-50 text-red-700";
    }
    return "bg-amber-50 text-amber-700";
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Workforce
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Leave Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Review employee leave requests and manage leave records.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Apply Leave
        </button>
      </div>

      {/* Messages */}
      {success && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {success}
          </span>
          <button onClick={() => setSuccess("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<CalendarDays className="h-5 w-5 text-indigo-600" />}
          label="Total Requests"
          value={leaveRequests.length}
        />
        <SummaryCard
          icon={<Clock3 className="h-5 w-5 text-amber-600" />}
          label="Pending"
          value={pending}
        />
        <SummaryCard
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          label="Approved"
          value={approved}
        />
        <SummaryCard
          icon={<XCircle className="h-5 w-5 text-red-600" />}
          label="Rejected"
          value={rejected}
        />
      </div>

      {/* Directory */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Leave Requests
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Review and manage employee leave applications.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search requests..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                {["Employee", "Leave Type", "From", "To", "Days", "Status", "Actions"].map((heading) => (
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
              {filteredRequests.length ? (
                filteredRequests.map((request) => (
                  <tr key={request.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                          {request.employee.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{request.employee}</p>
                          <p className="text-xs text-gray-500">{request.department}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">{request.type}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{formatDate(request.from)}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{formatDate(request.to)}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-700">{request.days}</td>

                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(request.status)}`}>
                        {request.status}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          title="Edit request"
                          onClick={() => openEditModal(request)}
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {request.status === "Pending" && (
                          <>
                            <button
                              type="button"
                              title="Approve"
                              onClick={() => updateStatus(request.id, "Approved")}
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Reject"
                              onClick={() => updateStatus(request.id, "Rejected")}
                              className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-gray-500">
                    No leave requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PREMIUM APPLY / EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
          <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

            <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

            {/* Gradient Header */}
            <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
              <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
                    <CalendarDays className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                      Workforce Management
                    </p>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                      {editingId ? "Edit Leave Request" : "Apply for Leave"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                      Enter employee details and leave schedule.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-6 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Employee Details */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <UserPlus className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Employee Information</h3>
                      <p className="text-xs text-slate-400">Identify the employee applying for leave</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">Employee Name *</label>
                      <input
                        required
                        value={form.employee}
                        onChange={(event) => setForm({ ...form, employee: event.target.value })}
                        placeholder="Enter employee name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">Department *</label>
                      <input
                        required
                        value={form.department}
                        onChange={(event) => setForm({ ...form, department: event.target.value })}
                        placeholder="e.g. Engineering"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>
                  </div>
                </section>

                {/* Leave Details */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                      <CalendarDays className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Leave Details</h3>
                      <p className="text-xs text-slate-400">Choose leave category and dates</p>
                    </div>
                  </div>

                  <label className="mb-2 block text-xs font-semibold text-slate-700">Leave Type *</label>
                  <select
                    value={form.type}
                    onChange={(event) => setForm({ ...form, type: event.target.value })}
                    className="mb-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    <option>Casual Leave</option>
                    <option>Sick Leave</option>
                    <option>Annual Leave</option>
                    <option>Unpaid Leave</option>
                    <option>Other</option>
                  </select>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">From Date *</label>
                      <input
                        type="date"
                        required
                        value={form.from}
                        onChange={(event) => setForm({ ...form, from: event.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">To Date *</label>
                      <input
                        type="date"
                        required
                        min={form.from || undefined}
                        value={form.to}
                        onChange={(event) => setForm({ ...form, to: event.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Total Leave Duration</p>
                      <p className="mt-1 text-lg font-bold text-indigo-950">
                        {duration} {duration === 1 ? "Day" : "Days"}
                      </p>
                    </div>
                    <CalendarDays className="h-6 w-6 text-indigo-600" />
                  </div>
                </section>

                {/* Reason */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900">Reason for Leave</h3>
                    <p className="mt-1 text-xs text-slate-400">Provide a brief explanation</p>
                  </div>

                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Description</label>
                    <span className="text-[10px] text-slate-400">{form.reason.length}/500</span>
                  </div>

                  <textarea
                    rows={4}
                    maxLength={500}
                    value={form.reason}
                    onChange={(event) => setForm({ ...form, reason: event.target.value })}
                    placeholder="Explain the reason for your leave..."
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                </section>

                {/* Live Preview */}
                <section className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Leave Request Preview</p>
                  <h3 className="mt-2 text-lg font-bold text-indigo-950">
                    {form.employee.trim() || "Employee Name"}
                  </h3>
                  <p className="mt-1 text-sm text-indigo-700">
                    {form.type} · {duration} {duration === 1 ? "day" : "days"}
                  </p>
                  <p className="mt-2 text-xs text-indigo-600">
                    {form.from ? formatDate(form.from) : "Start date"} – {form.to ? formatDate(form.to) : "End date"}
                  </p>
                </section>

                {editingId && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5">
                    <label className="mb-2 block text-xs font-semibold text-slate-700">Request Status</label>
                    <select
                      value={form.status}
                      onChange={(event) => setForm({ ...form, status: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                    >
                      <option>Pending</option>
                      <option>Approved</option>
                      <option>Rejected</option>
                    </select>
                  </section>
                )}
              </div>

              {/* Footer */}
              <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <p className="hidden text-xs text-slate-400 sm:block">
                  <span className="font-semibold text-slate-600">*</span> Required fields
                </p>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 sm:flex-none"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 sm:flex-none"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {editingId ? "Save Changes" : "Submit Request"}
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

export default Leave;
