
import { useMemo, useState } from "react";
import {
  Clock3,
  Hourglass,
  CalendarDays,
  ClipboardList,
  PieChart,
} from "lucide-react";
import { getCurrentUser } from "../../../services/storage/currentUser";

import {
  useShifts,
  useAvailableShifts,
  useCreateShift,
  useUpdateShift,
  useDeleteShift,
  useEmployeesForShiftAssignment,
  useAssignEmployeeShift,
} from "../hooks/useShifts";

import {
  useCreateShiftChangeRequest,
  useShiftChangeRequests,
  useApproveShiftChangeRequest,
  useRejectShiftChangeRequest,
} from "../hooks/useShiftChangeRequests";

const DAYS_OF_WEEK = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const initialForm = {
  name: "",
  startTime: "09:00",
  endTime: "18:00",
  lunchStartTime: "",
  lunchEndTime: "",
  graceMinutes: 15,
  weeklyOffDays: ["SUNDAY"],
  status: "ACTIVE",
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Something went wrong.";

const getResponseData = (queryData) => queryData?.data ?? queryData;

const formatShiftTime = (time) => {
  if (!time) return "--";
  if (/^\d{2}:\d{2}$/.test(time)) return time;

  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return time;

  return date.toISOString().slice(11, 16);
};

// Regular hours include the entire shift duration, including lunch.
const calculateRegularHours = (startTime, endTime) => {
  if (!startTime || !endTime) return 0;

  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;

  if (endMinutes <= startMinutes) return 0;

  return Number(((endMinutes - startMinutes) / 60).toFixed(2));
};

const formatRequestDate = (date) => {
  if (!date) return "--";

  const parsedDate = new Date(date);

  return Number.isNaN(parsedDate.getTime())
    ? "--"
    : parsedDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const getStatusClasses = (status) => {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "REJECTED":
      return "bg-red-50 text-red-700 ring-red-200";
    default:
      return "bg-amber-50 text-amber-700 ring-amber-200";
  }
};

const formatEmployeeName = (employee) =>
  `${employee?.firstName || ""} ${employee?.lastName || ""}`.trim() ||
  employee?.employeeCode ||
  "Employee";

function ShiftDistribution({ shifts, employees }) {
  const distribution = useMemo(() => {
    return shifts.map((shift) => ({
      id: shift.id,
      name: shift.name,
      count: employees.filter(
        (employee) => employee.shiftId === shift.id
      ).length,
    }));
  }, [shifts, employees]);

  const totalAssigned = distribution.reduce(
    (total, item) => total + item.count,
    0
  );

  const colors = [
    "#4f46e5",
    "#0d9488",
    "#d97706",
    "#db2777",
    "#64748b",
    "#7c3aed",
  ];

  let cumulativePercentage = 0;

  const segments = distribution
    .filter((item) => item.count > 0)
    .map((item) => {
      const percentage = (item.count / totalAssigned) * 100;
      const segment = {
        ...item,
        percentage,
        offset: cumulativePercentage,
      };

      cumulativePercentage += percentage;
      return segment;
    });

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
          <PieChart size={20} />
        </div>
        <div>
          <h2 className="font-semibold text-slate-800">
            Employee Shift Distribution
          </h2>
          <p className="text-xs text-slate-500">
            Employees assigned to each shift
          </p>
        </div>
      </div>

      {totalAssigned === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          No assigned employees found.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-48 w-48 shrink-0">
            <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90">
              <circle
                cx="21"
                cy="21"
                r="15.915"
                fill="transparent"
                stroke="#e2e8f0"
                strokeWidth="7"
              />

              {segments.map((segment, index) => (
                <circle
                  key={segment.id}
                  cx="21"
                  cy="21"
                  r="15.915"
                  fill="transparent"
                  stroke={colors[index % colors.length]}
                  strokeWidth="7"
                  strokeDasharray={`${segment.percentage} ${100 - segment.percentage}`}
                  strokeDashoffset={-segment.offset}
                />
              ))}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-slate-800">
                {totalAssigned}
              </span>
              <span className="text-xs text-slate-500">Assigned</span>
            </div>
          </div>

          <div className="w-full space-y-3">
            {distribution.map((item, index) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{
                      backgroundColor: colors[index % colors.length],
                    }}
                  />
                  <span className="truncate text-sm text-slate-700">
                    {item.name}
                  </span>
                </div>

                <span className="text-sm font-semibold text-slate-800">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function ShiftManagementPage() {
  const user = useMemo(() => getCurrentUser(), []);

  const roles = user?.roles || [];
  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("MANAGER");
  const isEmployee = roles.includes("EMPLOYEE");
  const canManage = isAdmin || isManager;
  const isRegularEmployee = isEmployee && !canManage;

  const shiftsQuery = useShifts({});
  const employeesQuery = useEmployeesForShiftAssignment(canManage);
  const availableShiftsQuery = useAvailableShifts(isRegularEmployee);

  const requestsQuery = useShiftChangeRequests(
    { page: 1, limit: 100 },
    canManage || isRegularEmployee
  );

  const createMutation = useCreateShift();
  const updateMutation = useUpdateShift();
  const deleteMutation = useDeleteShift();
  const assignMutation = useAssignEmployeeShift();

  const createRequestMutation = useCreateShiftChangeRequest();
  const approveRequestMutation = useApproveShiftChangeRequest();
  const rejectRequestMutation = useRejectShiftChangeRequest();

  const shifts = getResponseData(shiftsQuery.data) || [];
  const employees = getResponseData(employeesQuery.data) || [];
  const availableShifts = getResponseData(availableShiftsQuery.data) || [];
  const shiftChangeRequests = getResponseData(requestsQuery.data) || [];

  const currentShift = isRegularEmployee ? shifts[0] || null : null;

  const [showForm, setShowForm] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [form, setForm] = useState(initialForm);

  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [selectedShift, setSelectedShift] = useState("");

  const [requestedShiftId, setRequestedShiftId] = useState("");
  const [requestReason, setRequestReason] = useState("");

  const [reviewingRequestId, setReviewingRequestId] = useState(null);
  const [reviewComments, setReviewComments] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const [notice, setNotice] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  const showNotice = (type, message) => {
    setNotice({ type, message });
  };

  // Shift CRUD

  const openCreateForm = () => {
    setEditingShift(null);
    setForm(initialForm);
    setShowForm(true);
  };

  const openEditForm = (shift) => {
    setEditingShift(shift);

    setForm({
      name: shift.name || "",
      startTime: formatShiftTime(shift.startTime) || "09:00",
      endTime: formatShiftTime(shift.endTime) || "18:00",
      lunchStartTime: shift.lunchStartTime
        ? formatShiftTime(shift.lunchStartTime)
        : "",
      lunchEndTime: shift.lunchEndTime
        ? formatShiftTime(shift.lunchEndTime)
        : "",
      graceMinutes: shift.graceMinutes ?? 15,
      weeklyOffDays: shift.weeklyOffDays || ["SUNDAY"],
      status: shift.status || "ACTIVE",
    });

    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingShift(null);
    setForm(initialForm);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const toggleWeeklyOffDay = (day) => {
    setForm((previous) => ({
      ...previous,
      weeklyOffDays: previous.weeklyOffDays.includes(day)
        ? previous.weeklyOffDays.filter((item) => item !== day)
        : [...previous.weeklyOffDays, day],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = {
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      lunchStartTime: form.lunchStartTime || null,
      lunchEndTime: form.lunchEndTime || null,
      graceMinutes: Number(form.graceMinutes),
      weeklyOffDays: form.weeklyOffDays,
      status: form.status,
    };

    if (!payload.name) {
      showNotice("error", "Please enter a shift name.");
      return;
    }

    if (payload.endTime <= payload.startTime) {
      showNotice("error", "End time must be later than start time.");
      return;
    }

    if (Boolean(payload.lunchStartTime) !== Boolean(payload.lunchEndTime)) {
      showNotice(
        "error",
        "Enter both lunch start and lunch end times, or leave both empty."
      );
      return;
    }

    if (payload.lunchStartTime) {
      if (
        payload.lunchEndTime <= payload.lunchStartTime ||
        payload.lunchStartTime < payload.startTime ||
        payload.lunchEndTime > payload.endTime
      ) {
        showNotice(
          "error",
          "Lunch time must be later than its start and fall within shift hours."
        );
        return;
      }
    }

    if (
      !Number.isInteger(payload.graceMinutes) ||
      payload.graceMinutes < 0
    ) {
      showNotice("error", "Grace minutes must be a non-negative integer.");
      return;
    }

    try {
      if (editingShift) {
        await updateMutation.mutateAsync({
          shiftId: editingShift.id,
          data: payload,
        });

        showNotice("success", "Shift updated successfully.");
      } else {
        await createMutation.mutateAsync(payload);
        showNotice("success", "Shift created successfully.");
      }

      closeForm();
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  const handleDelete = (shift) => {
    setConfirmation({
      title: "Delete Shift",
      message: `Are you sure you want to delete "${shift.name}"? This action cannot be undone.`,
      confirmText: "Delete Shift",
      type: "danger",
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync(shift.id);
          showNotice("success", "Shift deleted successfully.");
        } catch (error) {
          showNotice("error", getErrorMessage(error));
        }
      },
    });
  };

  const handleToggleStatus = async (shift) => {
    const nextStatus =
      shift.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    try {
      await updateMutation.mutateAsync({
        shiftId: shift.id,
        data: { status: nextStatus },
      });

      showNotice(
        "success",
        `Shift ${nextStatus.toLowerCase()} successfully.`
      );
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  // Employee shift assignment

  const handleAssign = async (event) => {
    event.preventDefault();

    if (!selectedEmployee) {
      showNotice("error", "Please select an employee.");
      return;
    }

    try {
      await assignMutation.mutateAsync({
        employeeId: selectedEmployee,
        shiftId: selectedShift || null,
      });

      showNotice(
        "success",
        selectedShift
          ? "Shift assigned successfully."
          : "Shift unassigned successfully."
      );

      setSelectedEmployee("");
      setSelectedShift("");
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  // Employee shift-change request

  const handleShiftChangeRequest = async (event) => {
    event.preventDefault();

    if (!requestedShiftId) {
      showNotice("error", "Please select a shift.");
      return;
    }

    if (requestReason.trim().length < 3) {
      showNotice(
        "error",
        "Please provide a reason of at least 3 characters."
      );
      return;
    }

    if (requestedShiftId === currentShift?.id) {
      showNotice("error", "You are already assigned to this shift.");
      return;
    }

    try {
      await createRequestMutation.mutateAsync({
        requestedShiftId,
        reason: requestReason.trim(),
      });

      showNotice("success", "Shift change request submitted successfully.");
      setRequestedShiftId("");
      setRequestReason("");
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  // Request review

  const openReview = (request) => {
    setReviewingRequestId(request.id);
    setReviewComments("");
    setRejectionReason("");
  };

  const closeReview = () => {
    setReviewingRequestId(null);
    setReviewComments("");
    setRejectionReason("");
  };

  const handleApproveRequest = (request) => {
    setConfirmation({
      title: "Approve Shift Change",
      message: "Are you sure you want to approve this shift-change request?",
      confirmText: "Approve Request",
      type: "success",
      onConfirm: async () => {
        try {
          await approveRequestMutation.mutateAsync({
            requestId: request.id,
            data: {
              reviewerComments: reviewComments.trim() || undefined,
            },
          });

          closeReview();
          showNotice("success", "Shift-change request approved.");
        } catch (error) {
          showNotice("error", getErrorMessage(error));
        }
      },
    });
  };

  const handleRejectRequest = async (request) => {
    if (rejectionReason.trim().length < 3) {
      showNotice(
        "error",
        "Please provide a rejection reason of at least 3 characters."
      );
      return;
    }

    try {
      await rejectRequestMutation.mutateAsync({
        requestId: request.id,
        data: {
          reviewerComments: reviewComments.trim() || undefined,
          rejectionReason: rejectionReason.trim(),
        },
      });

      closeReview();
      showNotice("success", "Shift-change request rejected.");
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  const isSaving =
    createMutation.isPending || updateMutation.isPending;

  // Loading and error states

  if (shiftsQuery.isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="text-sm font-medium text-slate-500">
          Loading shifts...
        </div>
      </div>
    );
  }

  if (shiftsQuery.isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {getErrorMessage(shiftsQuery.error)}
        <button
          onClick={() => shiftsQuery.refetch()}
          className="ml-3 font-semibold underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isRegularEmployee ? "My Shift" : "Shift Management"}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {isRegularEmployee
              ? "View your assigned shift and request a shift change."
              : "Manage shifts, employee assignments and shift-change requests."}
          </p>
        </div>

        {isAdmin && (
          <span className="text-xs text-slate-500">
            Only Admin can edit or delete shift definitions.
          </span>
        )}
      </div>

      {/* Notifications */}

      {notice && (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : notice.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : notice.type === "info"
                  ? "border-blue-200 bg-blue-50 text-blue-800"
                  : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-start gap-2">
            <span className="font-bold">
              {notice.type === "success"
                ? "✓"
                : notice.type === "warning"
                  ? "!"
                  : notice.type === "info"
                    ? "i"
                    : "×"}
            </span>
            <p>{notice.message}</p>
          </div>

          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold opacity-70 hover:opacity-100"
            aria-label="Close notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Employee current shift */}

      {isRegularEmployee && (
        <div className="overflow-hidden rounded-xl border border-indigo-100 bg-white shadow-sm">
          <div className="bg-indigo-600 px-6 py-5 text-white">
            <p className="text-sm font-medium text-indigo-100">
              YOUR CURRENT ASSIGNMENT
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {currentShift?.name || "No Shift Assigned"}
            </h2>

            <p className="mt-2 text-sm text-indigo-100">
              {currentShift
                ? `${formatShiftTime(currentShift.startTime)} – ${formatShiftTime(currentShift.endTime)}`
                : "Please contact your manager or administrator."}
            </p>
          </div>

          {currentShift && (
            <div className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    Regular Hours
                  </p>
                  <Clock3 size={20} className="text-indigo-600" />
                </div>
                <p className="mt-4 text-3xl font-bold text-slate-900">
                  {currentShift.regularHours} hrs
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    Grace Period
                  </p>
                  <Hourglass size={20} className="text-amber-600" />
                </div>
                <p className="mt-4 text-3xl font-bold text-slate-900">
                  {currentShift.graceMinutes} min
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    Weekly Off
                  </p>
                  <CalendarDays size={20} className="text-emerald-600" />
                </div>
                <p className="mt-4 text-lg font-bold text-slate-900">
                  {(currentShift.weeklyOffDays || [])
                    .map(
                      (day) =>
                        day.charAt(0) + day.slice(1).toLowerCase()
                    )
                    .join(", ") || "None"}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-600">
                    Lunch Time
                  </p>
                  <Clock3 size={20} className="text-amber-600" />
                </div>
                <p className="mt-4 text-xl font-bold text-slate-900">
                  {currentShift.lunchStartTime && currentShift.lunchEndTime
                    ? `${formatShiftTime(currentShift.lunchStartTime)} – ${formatShiftTime(currentShift.lunchEndTime)}`
                    : "Not configured"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Lunch can be started only within this window.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Employee request form */}

      {isRegularEmployee && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-800">
              Request Shift Change
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select your preferred shift and provide a reason. Your request
              will be reviewed by your branch manager or administrator.
            </p>
          </div>

          {availableShiftsQuery.isLoading ? (
            <p className="text-sm text-slate-500">
              Loading available shifts...
            </p>
          ) : availableShiftsQuery.isError ? (
            <div className="text-sm text-red-600">
              {getErrorMessage(availableShiftsQuery.error)}
              <button
                type="button"
                onClick={() => availableShiftsQuery.refetch()}
                className="ml-2 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleShiftChangeRequest}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Requested Shift *
                </label>

                <select
                  value={requestedShiftId}
                  onChange={(event) =>
                    setRequestedShiftId(event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">Select a shift</option>

                  {availableShifts
                    .filter((shift) => shift.id !== currentShift?.id)
                    .map((shift) => (
                      <option key={shift.id} value={shift.id}>
                        {shift.name} ({formatShiftTime(shift.startTime)} –{" "}
                        {formatShiftTime(shift.endTime)})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Reason for Request *
                </label>

                <textarea
                  value={requestReason}
                  onChange={(event) =>
                    setRequestReason(event.target.value)
                  }
                  rows={4}
                  maxLength={500}
                  required
                  minLength={3}
                  placeholder="Explain why you are requesting this shift change..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />

                <p className="mt-1 text-right text-xs text-slate-400">
                  {requestReason.length}/500 characters
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={
                    createRequestMutation.isPending ||
                    !requestedShiftId ||
                    !requestReason.trim()
                  }
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {createRequestMutation.isPending
                    ? "Submitting..."
                    : "Submit Request"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Employee request history */}

      {isRegularEmployee && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <ClipboardList size={21} className="shrink-0 text-indigo-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Shift Change Requests
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {shiftChangeRequests.length} requests
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium">
              <span className="text-amber-600">
                Pending:{" "}
                {shiftChangeRequests.filter(
                  (request) => request.status === "PENDING"
                ).length}
              </span>
              <span className="text-emerald-600">
                Approved:{" "}
                {shiftChangeRequests.filter(
                  (request) => request.status === "APPROVED"
                ).length}
              </span>
              <span className="text-red-600">
                Rejected:{" "}
                {shiftChangeRequests.filter(
                  (request) => request.status === "REJECTED"
                ).length}
              </span>
            </div>
          </div>

          {requestsQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading request history...
            </div>
          ) : requestsQuery.isError ? (
            <div className="p-6 text-sm text-red-600">
              {getErrorMessage(requestsQuery.error)}
              <button
                type="button"
                onClick={() => requestsQuery.refetch()}
                className="ml-2 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : shiftChangeRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No shift-change requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Shift Change</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Reviewer</th>
                    <th className="px-5 py-4">Details</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {shiftChangeRequests.map((request) => {
                    const reviewerName = request.reviewer?.employee
                      ? formatEmployeeName(request.reviewer.employee)
                      : request.reviewer?.email || null;

                    return (
                      <tr key={request.id} className="align-top hover:bg-slate-50">
                        <td className="whitespace-nowrap px-5 py-5 text-slate-700">
                          {formatRequestDate(request.createdAt)}
                        </td>

                        <td className="min-w-[250px] px-5 py-5">
                          <p className="font-semibold text-slate-800">
                            {request.currentShift?.name || "No current shift"}
                            <span className="px-1.5 text-slate-400">→</span>
                            {request.requestedShift?.name || "Requested shift"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {request.currentShift
                              ? `${formatShiftTime(request.currentShift.startTime)} – ${formatShiftTime(request.currentShift.endTime)}`
                              : "No current shift"}
                            {" → "}
                            {request.requestedShift
                              ? `${formatShiftTime(request.requestedShift.startTime)} – ${formatShiftTime(request.requestedShift.endTime)}`
                              : "--"}
                          </p>
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${getStatusClasses(request.status)}`}
                          >
                            {request.status}
                          </span>
                        </td>

                        <td className="min-w-[150px] px-5 py-5">
                          {reviewerName ? (
                            <>
                              <p className="font-medium text-slate-800">
                                {reviewerName}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {formatRequestDate(request.reviewedAt)}
                              </p>
                            </>
                          ) : (
                            <span className="text-slate-400">
                              {request.status === "PENDING"
                                ? "Awaiting review"
                                : "—"}
                            </span>
                          )}
                        </td>

                        <td className="min-w-[240px] max-w-sm px-5 py-5 text-slate-500">
                          <p>{request.reason || "—"}</p>

                          {request.reviewerComments && (
                            <p className="mt-2 text-slate-600">
                              <strong>Review: </strong>
                              {request.reviewerComments}
                            </p>
                          )}

                          {request.rejectionReason && (
                            <p className="mt-2 text-red-600">
                              <strong>Rejection: </strong>
                              {request.rejectionReason}
                            </p>
                          )}

                          {request.status === "PENDING" && (
                            <p className="mt-2 text-xs text-amber-700">
                              Your current shift remains unchanged until approval.
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin / Manager shift distribution */}

      {canManage && (
        <>
          {employeesQuery.isLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
              Loading employee shift distribution...
            </div>
          ) : employeesQuery.isError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              Could not load employee shift distribution:{" "}
              {getErrorMessage(employeesQuery.error)}
            </div>
          ) : (
            <ShiftDistribution shifts={shifts} employees={employees} />
          )}
        </>
      )}

      {/* Admin / Manager request review */}

      {canManage && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <ClipboardList size={21} className="text-indigo-600" />
              <div>
                <h2 className="font-semibold text-slate-800">
                  Shift Change Request Review
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Review pending employee requests
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => requestsQuery.refetch()}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              Refresh requests
            </button>
          </div>

          {requestsQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading shift-change requests...
            </div>
          ) : requestsQuery.isError ? (
            <div className="p-6 text-sm text-red-600">
              {getErrorMessage(requestsQuery.error)}
              <button
                type="button"
                onClick={() => requestsQuery.refetch()}
                className="ml-2 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : shiftChangeRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No shift-change requests found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-5 py-4">Requested Change</th>
                    <th className="px-5 py-4">Reason</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {shiftChangeRequests.map((request) => {
                    const employee = request.employee;
                    const employeeName = employee
                      ? formatEmployeeName(employee)
                      : request.requesterRole === "MANAGER"
                        ? "Manager"
                        : "Employee";

                    const isOwnRequest =
                      request.submittedBy === user?.id ||
                      request.submittedBy?.id === user?.id;

                    const canReview =
                      request.status === "PENDING" && !isOwnRequest;

                    const isReviewing =
                      reviewingRequestId === request.id;

                    return (
                      <tr key={request.id} className="align-top hover:bg-slate-50/60">
                        <td className="min-w-[180px] px-5 py-5">
                          <p className="font-semibold text-slate-800">
                            {employeeName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {employee?.employeeCode ||
                              request.requesterRole ||
                              "—"}
                          </p>
                        </td>

                        <td className="min-w-[220px] px-5 py-5">
                          <p className="font-semibold text-slate-800">
                            {request.currentShift?.name || "No current shift"}
                            <span className="px-1.5 text-slate-400">→</span>
                            {request.requestedShift?.name || "Requested shift"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {request.requestedShift
                              ? `${formatShiftTime(request.requestedShift.startTime)} – ${formatShiftTime(request.requestedShift.endTime)}`
                              : "--"}
                          </p>
                        </td>

                        <td className="min-w-[200px] max-w-xs px-5 py-5 text-slate-600">
                          {request.reason || "—"}
                          {request.rejectionReason && (
                            <p className="mt-2 text-xs text-red-600">
                              Rejection: {request.rejectionReason}
                            </p>
                          )}
                          {request.reviewerComments && (
                            <p className="mt-2 text-xs text-slate-500">
                              Review: {request.reviewerComments}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-5 text-slate-600">
                          {formatRequestDate(request.createdAt)}
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${getStatusClasses(request.status)}`}
                          >
                            {request.status}
                          </span>
                        </td>

                        <td className="min-w-[220px] px-5 py-5">
                          {canReview ? (
                            <div className="space-y-3">
                              {!isReviewing ? (
                                <button
                                  type="button"
                                  onClick={() => openReview(request)}
                                  className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                >
                                  Review Request
                                </button>
                              ) : (
                                <div className="space-y-3">
                                  <textarea
                                    value={reviewComments}
                                    onChange={(event) =>
                                      setReviewComments(event.target.value)
                                    }
                                    rows={2}
                                    maxLength={500}
                                    placeholder="Reviewer comments (optional)"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                                  />

                                  <textarea
                                    value={rejectionReason}
                                    onChange={(event) =>
                                      setRejectionReason(event.target.value)
                                    }
                                    rows={2}
                                    maxLength={500}
                                    placeholder="Rejection reason (required to reject)"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                                  />

                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleApproveRequest(request)
                                      }
                                      disabled={
                                        approveRequestMutation.isPending ||
                                        rejectRequestMutation.isPending
                                      }
                                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                      {approveRequestMutation.isPending
                                        ? "Approving..."
                                        : "Approve"}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRejectRequest(request)
                                      }
                                      disabled={
                                        approveRequestMutation.isPending ||
                                        rejectRequestMutation.isPending
                                      }
                                      className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                    >
                                      {rejectRequestMutation.isPending
                                        ? "Rejecting..."
                                        : "Reject"}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={closeReview}
                                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : request.status === "PENDING" && isOwnRequest ? (
                            <span className="text-xs text-slate-500">
                              Awaiting another reviewer
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">
                              No action available
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Shift create / edit form */}

      {showForm && isAdmin && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-800">
              {editingShift ? "Edit Shift" : "Create Shift"}
            </h2>

            <button
              type="button"
              onClick={closeForm}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Shift Name *
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  placeholder="General Shift"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Start Time *
                </label>
                <input
                  type="time"
                  name="startTime"
                  value={form.startTime}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  End Time *
                </label>
                <input
                  type="time"
                  name="endTime"
                  value={form.endTime}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Lunch Start Time
                </label>
                <input
                  type="time"
                  name="lunchStartTime"
                  value={form.lunchStartTime}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Lunch End Time
                </label>
                <input
                  type="time"
                  name="lunchEndTime"
                  value={form.lunchEndTime}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Grace Minutes
                </label>
                <input
                  type="number"
                  name="graceMinutes"
                  min="0"
                  step="1"
                  value={form.graceMinutes}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Regular Hours (Automatic)
                </label>
                <input
                  type="number"
                  value={calculateRegularHours(
                    form.startTime,
                    form.endTime
                  )}
                  readOnly
                  className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Calculated from shift start and end times, including lunch.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Status
                </label>
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Weekly Off Days
              </label>

              <div className="flex flex-wrap gap-3">
                {DAYS_OF_WEEK.map((day) => (
                  <label
                    key={day}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600"
                  >
                    <input
                      type="checkbox"
                      checked={form.weeklyOffDays.includes(day)}
                      onChange={() => toggleWeeklyOffDay(day)}
                      className="accent-indigo-600"
                    />
                    {day.charAt(0) + day.slice(1).toLowerCase()}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving
                  ? "Saving..."
                  : editingShift
                    ? "Update Shift"
                    : "Create Shift"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin / Manager available shifts */}

      {canManage && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-800">
              Available Shifts
            </h2>

            <button
              type="button"
              onClick={() => shiftsQuery.refetch()}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              Refresh
            </button>
          </div>

          {shifts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No shift found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Shift Name</th>
                    <th className="px-5 py-3">Timing</th>
                    <th className="px-5 py-3">Lunch Time</th>
                    <th className="px-5 py-3">Regular Hours</th>
                    <th className="px-5 py-3">Grace</th>
                    <th className="px-5 py-3">Weekly Off</th>
                    <th className="px-5 py-3">Status</th>
                    {isAdmin && <th className="px-5 py-3">Actions</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {shifts.map((shift) => (
                    <tr key={shift.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-medium text-slate-800">
                        {shift.name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatShiftTime(shift.startTime)} -{" "}
                        {formatShiftTime(shift.endTime)}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {shift.lunchStartTime && shift.lunchEndTime
                          ? `${formatShiftTime(shift.lunchStartTime)} - ${formatShiftTime(shift.lunchEndTime)}`
                          : "Not configured"}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {shift.regularHours} hrs
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {shift.graceMinutes} min
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {(shift.weeklyOffDays || [])
                          .map(
                            (day) =>
                              day.charAt(0) + day.slice(1).toLowerCase()
                          )
                          .join(", ") || "None"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            shift.status === "ACTIVE"
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {shift.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditForm(shift)}
                              className="font-medium text-indigo-600 hover:text-indigo-800"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStatus(shift)}
                              disabled={updateMutation.isPending}
                              className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                            >
                              {shift.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(shift)}
                              disabled={deleteMutation.isPending}
                              className="font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin / Manager employee shift assignment */}

      {canManage && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-lg font-semibold text-slate-800">
            Employee Shift Assignment
          </h2>

          <p className="mb-5 text-sm text-slate-500">
            Assign an active shift or remove an employee's current assignment.
          </p>

          {employeesQuery.isLoading ? (
            <p className="text-sm text-slate-500">Loading employees...</p>
          ) : employeesQuery.isError ? (
            <p className="text-sm text-red-600">
              {getErrorMessage(employeesQuery.error)}
            </p>
          ) : (
            <form
              onSubmit={handleAssign}
              className="grid gap-4 sm:grid-cols-3"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Employee
                </label>

                <select
                  value={selectedEmployee}
                  onChange={(event) =>
                    setSelectedEmployee(event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select employee</option>

                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {formatEmployeeName(employee)} ({employee.employeeCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Shift
                </label>

                <select
                  value={selectedShift}
                  onChange={(event) =>
                    setSelectedShift(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Unassign current shift</option>

                  {shifts
                    .filter((shift) => shift.status === "ACTIVE")
                    .map((shift) => (
                      <option key={shift.id} value={shift.id}>
                        {shift.name} ({formatShiftTime(shift.startTime)} -{" "}
                        {formatShiftTime(shift.endTime)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={assignMutation.isPending}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {assignMutation.isPending
                    ? "Saving..."
                    : "Save Assignment"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Confirmation Modal */}

      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold ${
                confirmation.type === "danger"
                  ? "bg-red-100 text-red-600"
                  : "bg-emerald-100 text-emerald-600"
              }`}
            >
              {confirmation.type === "danger" ? "!" : "✓"}
            </div>

            <h2
              id="confirmation-title"
              className="text-lg font-bold text-slate-900"
            >
              {confirmation.title}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              {confirmation.message}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  deleteMutation.isPending ||
                  approveRequestMutation.isPending
                }
                onClick={async () => {
                  const action = confirmation.onConfirm;
                  setConfirmation(null);
                  await action();
                }}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                  confirmation.type === "danger"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {deleteMutation.isPending ||
                approveRequestMutation.isPending
                  ? "Processing..."
                  : confirmation.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ShiftManagementPage;
