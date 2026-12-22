
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { attendanceApi } from "../api/attendanceApi";
import { RefreshCw } from "lucide-react";

const formatDate = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getShiftDateTimeBounds = (record) => {
  const shift = record.shift;
  if (!record.attendanceDate || !shift?.startTime || !shift?.endTime) return null;
  const date = new Date(record.attendanceDate).toISOString().slice(0, 10);
  const clock = (value) => {
    const parsed = new Date(value);
    return `${String(parsed.getUTCHours()).padStart(2, "0")}:${String(parsed.getUTCMinutes()).padStart(2, "0")}`;
  };
  const startClock = clock(shift.startTime);
  const endClock = clock(shift.endTime);
  const startMinutes = Number(startClock.slice(0, 2)) * 60 + Number(startClock.slice(3));
  const endMinutes = Number(endClock.slice(0, 2)) * 60 + Number(endClock.slice(3));
  const endDate = endMinutes <= startMinutes
    ? new Date(new Date(`${date}T00:00:00`).getTime() + 86400000).toISOString().slice(0, 10)
    : date;
  return { min: `${date}T${startClock}`, max: `${endDate}T${endClock}` };
};

const getStatusStyle = (status) => {
  const styles = {
    PRESENT: "bg-green-100 text-green-700",
    HALF_DAY: "bg-yellow-100 text-yellow-700",
    LATE: "bg-orange-100 text-orange-700",
    ABSENT: "bg-red-100 text-red-700",
    ON_LEAVE: "bg-blue-100 text-blue-700",
    HOLIDAY: "bg-purple-100 text-purple-700",
    WEEK_OFF: "bg-gray-100 text-gray-700",
    WFH: "bg-indigo-100 text-indigo-700",
    INCOMPLETE: "bg-rose-100 text-rose-700",
  };

  return styles[status] || "bg-gray-100 text-gray-700";
};

const getDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getPresetDates = (preset) => {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

  if (preset === "THIS_WEEK") {
    const day = (today.getDay() + 6) % 7;
    start.setDate(today.getDate() - day);
  } else if (preset === "THIS_MONTH") {
    start.setDate(1);
  } else if (preset === "PREVIOUS_MONTH") {
    start.setDate(1);
    start.setMonth(start.getMonth() - 1);
    end.setDate(0);
  }

  return {
    startDate: getDateString(start),
    endDate: getDateString(end),
  };
};

const SummaryCard = ({ title, value, subtitle, color }) => (
  <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
    <p className="text-sm font-medium text-gray-500">{title}</p>
    <p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p>
    <p className="mt-1 text-xs text-gray-400">{subtitle}</p>
  </div>
);

const AttendanceDonut = ({ breakdown }) => {
  const values = [
    { label: "Present", value: breakdown?.present || 0, color: "#10B981" },
    { label: "Half Day", value: breakdown?.halfDay || 0, color: "#F59E0B" },
    { label: "Absent", value: breakdown?.absent || 0, color: "#F43F5E" },
    { label: "Other", value: breakdown?.other || 0, color: "#8B5CF6" },
  ];

  const total = values.reduce((sum, item) => sum + item.value, 0);

  let current = 0;
  const segments = values.map((item) => {
    const start = current;
    current += total ? (item.value / total) * 100 : 0;
    return `${item.color} ${start}% ${current}%`;
  });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
      <div
        className="relative flex h-48 w-48 shrink-0 items-center justify-center rounded-full"
        style={{
          background:
            total > 0
              ? `conic-gradient(${segments.join(", ")})`
              : "#E5E7EB",
        }}
      >
        <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white">
          <span className="text-3xl font-bold text-[#102D50]">
            {total}
          </span>
          <span className="text-xs text-gray-500">Records</span>
        </div>
      </div>

      <div className="w-full space-y-4 sm:max-w-xs">
        {values.map((item) => (
          <div key={item.label} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-sm text-gray-600">{item.label}</span>
            </div>
            <span className="text-sm font-semibold text-[#102D50]">
              {item.value}
            </span>
          </div>
        ))}
        {total === 0 && (
          <p className="text-sm text-gray-400">No attendance data available.</p>
        )}
      </div>
    </div>
  );
};

const MonthlyTrend = ({ months }) => (
  <div className="space-y-5">
    {months?.map((item) => {
      const percentage = item.attendancePercentage;
      const label = new Date(`${item.month}-01T00:00:00`).toLocaleDateString(
        "en-IN",
        { month: "short", year: "numeric" }
      );

      return (
        <div key={item.month}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">
              {label}
            </span>
            {percentage == null ? (
              <span className="text-xs text-gray-400">No data</span>
            ) : (
              <span className="text-sm font-semibold text-[#102D50]">
                {percentage.toFixed(2)}%
              </span>
            )}
          </div>

          <div className="h-3 overflow-hidden rounded-full bg-gray-100">
            {percentage != null && (
              <div
                className="h-full rounded-full bg-[#0878F9] transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, percentage))}%`,
                }}
              />
            )}
          </div>

          <div className="mt-1 flex gap-3 text-xs text-gray-400">
            <span>Present: {item.present}</span>
            <span>Half day: {item.halfDay}</span>
            <span>Absent: {item.absent}</span>
          </div>
        </div>
      );
    })}
  </div>
);

function AttendanceReviewQueue() {
  const queryClient = useQueryClient();
  const [formValues, setFormValues] = useState({});
  const [employeeFilter, setEmployeeFilter] = useState("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["attendance-review-queue"],
    queryFn: () => attendanceApi.getReviewQueue({ page: 1, limit: 50 }),
    refetchInterval: 60000,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ attendanceId, payload }) =>
      attendanceApi.resolveReview(attendanceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-review-queue"] });
      queryClient.invalidateQueries({ queryKey: ["team-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["team-attendance-analytics"] });
    },
  });

  const records = data?.data || [];
  const normalizedFilter = employeeFilter.trim().toLowerCase();
  const filteredRecords = normalizedFilter
    ? records.filter((record) => {
        const employeeName = [record.employee?.firstName, record.employee?.lastName]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const employeeCode = (record.employee?.employeeCode || "").toLowerCase();
        return employeeName.includes(normalizedFilter) || employeeCode.includes(normalizedFilter);
      })
    : records;

  const updateValue = (attendanceId, key, value) => {
    setFormValues((current) => ({
      ...current,
      [attendanceId]: {
        ...current[attendanceId],
        [key]: value,
      },
    }));
  };

  const submitReview = (record) => {
    const values = formValues[record.id] || {};
    const reason = (values.reason || "").trim();
    if (reason.length < 5) {
      window.alert("Please enter a review reason with at least 5 characters.");
      return;
    }

    const action = values.action || (
  record.reviewReason === "MISSED_CHECKOUT"
    ? "ADD_CHECKOUT"
    : record.reviewReason === "MISSED_ACTIVITY_CONFIRMATIONS"
      ? "MARK_HALF_DAY"
      : record.reviewReason === "EARLY_CHECKOUT_DURATION" &&
          record.status === "INCOMPLETE"
        ? "MARK_HALF_DAY"
        : "CONFIRM_HALF_DAY"
        );
    const payload = { action, reason };

    if (action === "ADD_CHECKOUT") {
      if (!values.checkoutTime) {
        window.alert("Please enter the verified checkout date and time.");
        return;
      }
      const shiftBounds = getShiftDateTimeBounds(record);
      if (!shiftBounds) {
        window.alert("Assigned shift timings are unavailable. Cannot add a checkout time.");
        return;
      }

      // datetime-local values use the same YYYY-MM-DDTHH:mm format as these bounds.
      // String comparison is chronological for this normalized format.
      if (
        values.checkoutTime < shiftBounds.min ||
        values.checkoutTime > shiftBounds.max
      ) {
        window.alert(
          `Checkout time must be within the assigned shift: ${shiftBounds.min.replace("T", " ")} to ${shiftBounds.max.replace("T", " ")}.`
        );
        return;
      }

      const checkoutTime = new Date(values.checkoutTime);
      if (Number.isNaN(checkoutTime.getTime())) {
        window.alert("Please enter a valid checkout date and time.");
        return;
      }
      payload.checkoutTime = checkoutTime.toISOString();
    }

    reviewMutation.mutate({ attendanceId: record.id, payload });
  };

  return (
    <section className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#102D50]">Employee Attendance Review Queue</h2>
          <p className="mt-1 text-sm text-gray-500">
            Review automatically flagged late check-ins and missed check-outs.
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
          {records.length} pending
        </span>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Filter review queue by employee</label>
          <input
            type="search"
            value={employeeFilter}
            onChange={(event) => setEmployeeFilter(event.target.value)}
            placeholder="Enter employee name or employee code..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
          />
        </div>
        <p className="text-xs text-gray-500 sm:pb-2">Showing {filteredRecords.length} of {records.length} pending records</p>
      </div>

      {isLoading && <p className="text-sm text-gray-500">Loading attendance reviews...</p>}
      {isError && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Could not load the review queue: {error?.response?.data?.message || error?.message || "Request failed"}
        </p>
      )}
      {!isLoading && !isError && records.length === 0 && (
        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
          There are no employee attendance records awaiting review.
        </p>
      )}
      {!isLoading && !isError && records.length > 0 && filteredRecords.length === 0 && (
        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
          No pending reviews match that employee. Try a different name or employee code.
        </p>
      )}

      <div className="space-y-4">
        {filteredRecords.map((record) => {
          const values = formValues[record.id] || {};
          const isMissedCheckout = record.reviewReason === "MISSED_CHECKOUT";
          const isIncompleteEarlyCheckout = record.reviewReason === "EARLY_CHECKOUT_DURATION" && record.status === "INCOMPLETE";
          const action = values.action || (isMissedCheckout ? "ADD_CHECKOUT" : isIncompleteEarlyCheckout ? "MARK_HALF_DAY" : "CONFIRM_HALF_DAY");
          const shiftBounds = isMissedCheckout ? getShiftDateTimeBounds(record) : null;
          const employeeName = [record.employee?.firstName, record.employee?.lastName]
            .filter(Boolean)
            .join(" ") || "Employee";
          const checkIn = record.logs?.find((log) => log.eventType === "CHECK_IN");

          return (
            <article key={record.id} className="rounded-lg border border-gray-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{employeeName}</h3>
                  <p className="text-xs text-gray-500">
                    {record.employee?.employeeCode || "—"} · {formatDate(record.attendanceDate)}
                  </p>
                  <p className="mt-2 text-sm text-gray-600">
                    Check-in: {formatTime(checkIn?.eventTime)} · Current status: {record.status}
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  {record.reviewReason === "LATE_CHECK_IN" ? "Late check-in" : record.reviewReason === "MISSED_CHECKOUT" ? "Missed checkout" : record.reviewReason}
                </span>
              </div>

              {(
  record.reviewReason === "MISSED_ACTIVITY_CONFIRMATIONS" ||
  record.reviewReason === "LATE_CHECK_IN" ||
  record.reviewReason === "EARLY_CHECKOUT_DURATION"
) && (
  <div className="mt-4">
    <label className="mb-1 block text-sm font-medium text-gray-700">
      Review decision
    </label>

    <select
      value={action}
      onChange={(event) =>
        updateValue(record.id, "action", event.target.value)
      }
      className="w-full rounded-lg border border-gray-300 px-3 py-2 sm:max-w-sm"
    >
      {record.reviewReason === "MISSED_ACTIVITY_CONFIRMATIONS" ? (
        <>
          <option value="MARK_HALF_DAY">Mark half day</option>
          <option value="MARK_PRESENT">Mark present</option>
          <option value="MARK_ABSENT">Mark absent</option>
        </>
      ) : isIncompleteEarlyCheckout ? (
        <>
          <option value="MARK_HALF_DAY">Mark half day</option>
          <option value="MARK_ABSENT">Mark absent</option>
        </>
      ) : (
        <>
          <option value="CONFIRM_HALF_DAY">Confirm half day</option>
          <option value="MARK_PRESENT">Mark present</option>
        </>
      )}
    </select>
  </div>
)}

              {isMissedCheckout && (
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium text-gray-700">Verified checkout time within assigned shift</label>
                  <input
                    type="datetime-local"
                    min={shiftBounds?.min}
                    max={shiftBounds?.max}
                    disabled={!shiftBounds}
                    value={values.checkoutTime || ""}
                    onChange={(event) => updateValue(record.id, "checkoutTime", event.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 sm:max-w-sm disabled:cursor-not-allowed disabled:bg-gray-100"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    {shiftBounds
                      ? `Select a time between ${shiftBounds.min.replace("T", " ")} and ${shiftBounds.max.replace("T", " ")}. The attendance date remains ${formatDate(record.attendanceDate)}; overnight checkout may fall on the following calendar date.`
                      : "Assigned shift timings are unavailable, so checkout cannot be added from this review."}
                  </p>
                </div>
              )}

              <div className="mt-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">Review reason (minimum 5 characters)</label>
                <textarea
                  rows={2}
                  value={values.reason || ""}
                  onChange={(event) => updateValue(record.id, "reason", event.target.value)}
                  placeholder="Explain why this attendance decision is being made..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => submitReview(record)}
                  disabled={reviewMutation.isPending}
                  className="rounded-lg bg-[#0878F9] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {reviewMutation.isPending ? "Saving..." : "Submit review"}
                </button>
                {reviewMutation.isError && reviewMutation.variables?.attendanceId === record.id && (
                  <p className="text-sm text-red-600">
                    {reviewMutation.error?.response?.data?.message || reviewMutation.error?.message || "Unable to submit review"}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function TeamAttendancePage() {
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    status: "",
    employeeCode: "",
    employeeStatus: "ACTIVE",
    page: 1,
    limit: 20,
  });

  const [datePreset, setDatePreset] = useState("ALL");
  const now = new Date();
  const [exportMonth, setExportMonth] = useState(String(now.getMonth() + 1));
  const [exportYear, setExportYear] = useState(String(now.getFullYear()));
  const [exportingEmployeeId, setExportingEmployeeId] = useState(null);
  const [exportingMonthly, setExportingMonthly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);

      await Promise.all([
        queryClient.refetchQueries({
          queryKey: ["team-attendance"],
          type: "active",
        }),
        queryClient.refetchQueries({
          queryKey: ["team-attendance-analytics"],
          type: "active",
        }),
        queryClient.refetchQueries({
          queryKey: ["attendance-review-queue"],
          type: "active",
        }),
      ]);
    } catch (error) {
      window.alert(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to refresh attendance data."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const downloadExcel = (response, fallbackName) => {
    const blob = new Blob([response.data], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const contentDisposition = response.headers?.["content-disposition"];
    const filenameMatch = contentDisposition?.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i);
    const filename = filenameMatch?.[1]
      ? decodeURIComponent(filenameMatch[1].replace(/\"/g, ""))
      : fallbackName;
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleMonthlyExport = async () => {
    try {
      setExportingMonthly(true);
      const response = await attendanceApi.exportMonthly(
        Number(exportMonth),
        Number(exportYear)
      );
      downloadExcel(response, `attendance-${exportYear}-${exportMonth}.xlsx`);
    } catch (exportError) {
      window.alert(
        exportError?.response?.data?.message ||
          "Unable to export monthly attendance. Please try again."
      );
    } finally {
      setExportingMonthly(false);
    }
  };

  const handleEmployeeExport = async (employeeId, employeeCode) => {
    if (!employeeId) {
      window.alert("Employee ID is missing from this attendance record.");
      return;
    }
    try {
      setExportingEmployeeId(employeeId);
      const response = await attendanceApi.exportEmployee(
        employeeId,
        Number(exportMonth),
        Number(exportYear)
      );
      downloadExcel(
        response,
        `attendance-${employeeCode || "employee"}-${exportYear}-${exportMonth}.xlsx`
      );
    } catch (exportError) {
      window.alert(
        exportError?.response?.data?.message ||
          "Unable to export employee attendance. Please try again."
      );
    } finally {
      setExportingEmployeeId(null);
    }
  };

  const queryParams = {
    ...(filters.startDate && { startDate: filters.startDate }),
    ...(filters.endDate && { endDate: filters.endDate }),
    ...(filters.status && { status: filters.status }),
    ...(filters.employeeCode.trim() && {
      employeeCode: filters.employeeCode.trim(),
    }),
    page: filters.page,
    limit: filters.limit,
  };

  const analyticsParams = {
    ...(filters.employeeCode.trim() && {
      employeeCode: filters.employeeCode.trim(),
    }),
    employeeStatus: filters.employeeStatus,
  };

  const {
    data,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["team-attendance", queryParams],
    queryFn: () => attendanceApi.getTeamHistory(queryParams),
    placeholderData: (previousData) => previousData,
  });

  const {
    data: analyticsResponse,
    isLoading: analyticsLoading,
    isError: analyticsError,
  } = useQuery({
    queryKey: ["team-attendance-analytics", analyticsParams],
    queryFn: () => attendanceApi.getTeamAnalytics(analyticsParams),
    placeholderData: (previousData) => previousData,
  });

  const records = data?.data || [];
  const pagination = data?.pagination;
  const analytics = analyticsResponse?.data;
  const breakdown = analytics?.breakdown;
  const alerts = analytics?.reviewAlerts;

  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
      page: 1,
    }));
  };

  const handleDatePreset = (preset) => {
    setDatePreset(preset);

    if (preset === "ALL") {
      setFilters((previous) => ({
        ...previous,
        startDate: "",
        endDate: "",
        page: 1,
      }));
      return;
    }

    if (preset === "CUSTOM") return;

    const dates = getPresetDates(preset);

    setFilters((previous) => ({
      ...previous,
      ...dates,
      page: 1,
    }));
  };

  const clearFilters = () => {
    setDatePreset("ALL");
    setFilters({
      startDate: "",
      endDate: "",
      status: "",
      employeeCode: "",
      employeeStatus: "ACTIVE",
      page: 1,
      limit: 20,
    });
  };

  // Keep the rest of your existing JSX unchanged.


return (
  <div className="space-y-6 p-4 md:p-6">
    {/* Page heading and refresh button */}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-[#102D50]">
          Team Attendance
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Monitor branch attendance, monthly trends, and employee records.
        </p>
      </div>

      <button
        type="button"
        onClick={handleRefresh}
        disabled={refreshing}
        className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <RefreshCw
          className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
        />
        {refreshing ? "Refreshing..." : "Refresh"}
      </button>
    </div>

      {/* Excel exports */}
      <div className="flex flex-col gap-3 rounded-xl border border-blue-100 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div className="grid grid-cols-2 gap-3 sm:w-auto">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Export month</label>
            <select
              value={exportMonth}
              onChange={(event) => setExportMonth(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                <option key={month} value={month}>
                  {new Date(2000, month - 1, 1).toLocaleString("en-IN", { month: "long" })}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Export year</label>
            <input
              type="number"
              min="2000"
              max="2100"
              value={exportYear}
              onChange={(event) => setExportYear(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleMonthlyExport}
          disabled={exportingMonthly || !exportMonth || !/^\d{4}$/.test(exportYear)}
          className="rounded-lg bg-[#102D50] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b4778] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exportingMonthly ? "Preparing Excel..." : "Export Monthly Excel"}
        </button>
      </div>

      {/* Employee and date filters */}
      <div className="rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Employee Code
            </label>
            <input
              type="text"
              placeholder="Search employee code..."
              value={filters.employeeCode}
              onChange={(event) =>
                updateFilter("employeeCode", event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Employee Status
            </label>
            <select
              value={filters.employeeStatus}
              onChange={(event) =>
                updateFilter("employeeStatus", event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              <option value="ACTIVE">Active Employees</option>
              <option value="ALL">All Employees</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Clear All Filters
            </button>
          </div>
        </div>

        {/* <div className="mt-5">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Attendance Date Range
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              ["ALL", "All Dates"],
              ["TODAY", "Today"],
              ["THIS_WEEK", "This Week"],
              ["THIS_MONTH", "This Month"],
              ["PREVIOUS_MONTH", "Previous Month"],
              ["CUSTOM", "Custom Range"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => handleDatePreset(value)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  datePreset === value
                    ? "bg-[#0878F9] text-white"
                    : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {datePreset === "CUSTOM" && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                max={filters.endDate || undefined}
                onChange={(event) =>
                  updateFilter("startDate", event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                min={filters.startDate || undefined}
                onChange={(event) =>
                  updateFilter("endDate", event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>
        )} */}
      </div>

      {/* Analytics */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#102D50]">
            Attendance Analytics
          </h2>
          <span className="text-xs text-gray-400">
            Based on recorded attendance · Last 6 months
          </span>
        </div>

        {analyticsLoading ? (
          <div className="rounded-xl border bg-white p-8 text-center text-gray-500">
            Loading attendance analytics...
          </div>
        ) : analyticsError ? (
          <div className="rounded-xl border bg-white p-8 text-center text-red-600">
            Unable to load attendance analytics.
          </div>
        ) : analytics ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                title="Employees"
                value={analytics.employeeCount}
                subtitle="Employees in selected scope"
                color="text-[#0878F9]"
              />
              <SummaryCard
                title="Recorded Attendance"
                value={analytics.recordedAttendanceDays}
                subtitle="Attendance records in the period"
                color="text-[#102D50]"
              />
              <SummaryCard
                title="Attendance Percentage"
                value={
                  analytics.attendancePercentage == null
                    ? "No data"
                    : `${analytics.attendancePercentage.toFixed(2)}%`
                }
                subtitle="Based on eligible recorded days"
                color="text-emerald-600"
              />
              <SummaryCard
                title="Records Requiring Review"
                value={alerts?.needsReview ?? 0}
                subtitle="Attendance flagged for review"
                color="text-rose-600"
              />
            </div>

            {!analytics.hasAttendanceData && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                No eligible attendance data is available for this selection yet.
                Analytics will update automatically as attendance records are created.
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
                <h3 className="mb-5 font-semibold text-[#102D50]">
                  Attendance Breakdown
                </h3>
                <AttendanceDonut breakdown={breakdown} />
              </div>

              <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
                <h3 className="mb-5 font-semibold text-[#102D50]">
                  Monthly Attendance Trend
                </h3>
                <MonthlyTrend months={analytics.monthlyTrend} />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
              <h3 className="mb-4 font-semibold text-[#102D50]">
                Attendance Review Alerts
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-rose-50 p-4">
                  <p className="text-sm text-gray-600">Needs Review</p>
                  <p className="mt-1 text-2xl font-bold text-rose-600">
                    {alerts?.needsReview ?? 0}
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50 p-4">
                  <p className="text-sm text-gray-600">Incomplete Attendance</p>
                  <p className="mt-1 text-2xl font-bold text-amber-600">
                    {alerts?.incomplete ?? 0}
                  </p>
                </div>
                <div className="rounded-lg bg-purple-50 p-4">
                  <p className="text-sm text-gray-600">Missed Confirmations</p>
                  <p className="mt-1 text-2xl font-bold text-purple-600">
                    {alerts?.missedConfirmations ?? 0}
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* Attendance table filters */}
      <div className="rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
        <h2 className="mb-4 font-semibold text-[#102D50]">
          Attendance Records
        </h2>

        <div className="max-w-sm">
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Attendance Status
          </label>
          <select
            value={filters.status}
            onChange={(event) => updateFilter("status", event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="">All Statuses</option>
            <option value="PRESENT">Present</option>
            <option value="ABSENT">Absent</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="LATE">Late</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="HOLIDAY">Holiday</option>
            <option value="WEEK_OFF">Week Off</option>
            <option value="WFH">Work From Home</option>
            <option value="INCOMPLETE">Incomplete</option>
          </select>
        </div>
                <div className="mt-5">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Attendance Date Range
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              ["ALL", "All Dates"],
              ["TODAY", "Today"],
              ["THIS_WEEK", "This Week"],
              ["THIS_MONTH", "This Month"],
              ["PREVIOUS_MONTH", "Previous Month"],
              ["CUSTOM", "Custom Range"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => handleDatePreset(value)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  datePreset === value
                    ? "bg-[#0878F9] text-white"
                    : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {datePreset === "CUSTOM" && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                max={filters.endDate || undefined}
                onChange={(event) =>
                  updateFilter("startDate", event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                min={filters.startDate || undefined}
                onChange={(event) =>
                  updateFilter("endDate", event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>
        )}
      </div>

      {/* Existing attendance table */}
      <div className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">
            Loading team attendance...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-red-600">
            {error?.response?.data?.message ||
              error?.message ||
              "Unable to load team attendance."}
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No attendance records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-[#EAF4FF] text-[#102D50]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Employee Code</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Working Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Review</th>
                  <th className="px-4 py-3">Export</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {records.map((record) => {
                  const checkIn = record.logs?.find(
                    (log) => log.eventType === "CHECK_IN"
                  );

                  const checkOut = [...(record.logs || [])]
                    .reverse()
                    .find((log) => log.eventType === "CHECK_OUT");

                  const employeeName = [
                    record.employee?.firstName,
                    record.employee?.lastName,
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <tr key={record.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">
                        {employeeName || "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {record.employee?.employeeCode || "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {formatDate(record.attendanceDate)}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                      <div className="font-medium text-gray-800">
                        {record.shift?.name || "—"}
                      </div>
                      {record.shift?.startTime && record.shift?.endTime && (
                        <div className="mt-1 text-xs text-gray-500">
                          {formatTime(record.shift.startTime)} – {formatTime(record.shift.endTime)}
                        </div>
                      )}
                    </td>
                      <td className="px-4 py-3 text-gray-600">
                        {formatTime(checkIn?.eventTime)}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {formatTime(checkOut?.eventTime)}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {record.workingHours != null
                          ? `${Number(record.workingHours).toFixed(2)} hrs`
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                            record.status
                          )}`}
                        >
                          {record.status?.replaceAll("_", " ") || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {record.needsReview
                          ? record.reviewReason || "Needs review"
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleEmployeeExport(
                              record.employee?.id,
                              record.employee?.employeeCode
                            )
                          }
                          disabled={Boolean(exportingEmployeeId)}
                          className="whitespace-nowrap rounded-md border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {exportingEmployeeId === record.employee?.id
                            ? "Exporting..."
                            : "Export Excel"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!isLoading && !isError && pagination && (
          <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3">
            <p className="text-sm text-gray-500">
              Page {pagination.page} of {pagination.totalPages || 1}
              {" · "}
              {pagination.total} records
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={filters.page <= 1}
                onClick={() =>
                  setFilters((previous) => ({
                    ...previous,
                    page: previous.page - 1,
                  }))
                }
                className="rounded-lg border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={filters.page >= (pagination.totalPages || 1)}
                onClick={() =>
                  setFilters((previous) => ({
                    ...previous,
                    page: previous.page + 1,
                  }))
                }
                className="rounded-lg border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      <AttendanceReviewQueue />
    </div>
  );
}
