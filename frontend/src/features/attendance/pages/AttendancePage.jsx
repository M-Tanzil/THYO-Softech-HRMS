
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  LogIn,
  LogOut,
  RefreshCw,
  UserRoundCheck,
  Coffee,
  Timer,
  History,
  AlarmClock,
} from "lucide-react";

import {
  useAttendanceHistory,
  useCheckIn,
  useCheckOut,
  useLunchStatus,
  useStartLunch,
  useEndLunch,
} from "../hooks/useAttendance";

import { attendanceApi } from "../api/attendanceApi";

const formatTime = (value) => {
  if (!value) return "--:--";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatReminderTime = (value) => {
  if (!value) return "--:--";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "--:--";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const formatShiftTime = (value) => {
  if (!value) return "--:--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
};

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDuration = (seconds = 0) => {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remaining = safe % 60;

  return [hours, minutes, remaining]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};

const getLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by this browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          deviceInfo: navigator.userAgent,
        });
      },
      (error) => {
        const messages = {
          1: "Location permission denied. Please allow location access.",
          2: "Your current location could not be determined.",
          3: "Location request timed out. Please try again.",
        };

        reject(
          new Error(messages[error.code] || "Unable to get your location.")
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });

const sortEvents = (logs = []) =>
  [...logs].sort(
    (a, b) => new Date(a.eventTime) - new Date(b.eventTime)
  );

const getLatestEvent = (logs = []) => {
  const sorted = sortEvents(logs);
  return sorted.length ? sorted[sorted.length - 1] : null;
};

const getFirstEvent = (logs = [], type) =>
  sortEvents(logs).find((event) => event.eventType === type);

const getLastEvent = (logs = [], type) =>
  sortEvents(logs)
    .filter((event) => event.eventType === type)
    .at(-1);

const getBreakSeconds = (lunchBreak, now = Date.now()) => {
  if (!lunchBreak?.startedAt) return 0;

  const start = new Date(lunchBreak.startedAt).getTime();
  const scheduledEnd = lunchBreak.scheduledEndAt
    ? new Date(lunchBreak.scheduledEndAt).getTime()
    : now;

  if (!Number.isFinite(start) || !Number.isFinite(scheduledEnd)) {
    return 0;
  }

  const actualEnd =
    lunchBreak.status === "ACTIVE"
      ? Math.min(now, scheduledEnd)
      : lunchBreak.endedAt
        ? new Date(lunchBreak.endedAt).getTime()
        : scheduledEnd;

  return Math.max(0, Math.floor((actualEnd - start) / 1000));
};

const statusLabels = {
  PRESENT: "Full Day",
  HALF_DAY: "Half Day",
  ABSENT: "Absent",
  WEEK_OFF: "Weekly Off",
  HOLIDAY: "Holiday",
  INCOMPLETE: "Incomplete — Admin Review Required",
};

const statusStyles = {
  PRESENT: "bg-emerald-50 text-emerald-700",
  HALF_DAY: "bg-amber-50 text-amber-700",
  ABSENT: "bg-red-50 text-red-700",
  WEEK_OFF: "bg-slate-100 text-slate-600",
  HOLIDAY: "bg-purple-50 text-purple-700",
  INCOMPLETE: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
};

const StatItem = ({ label, value, icon: Icon }) => (
  <div className="min-w-0">
    <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
      {Icon && <Icon className="h-4 w-4 text-blue-600" />}
      {label}
    </div>
    <p className="text-lg font-semibold text-slate-900">{value}</p>
  </div>
);

const ActivityItem = ({ time, title }) => (
  <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-4 last:border-0">
    <div className="flex min-w-0 items-center gap-3">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{time}</p>
      </div>
    </div>
    <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
      Recorded
    </span>
  </div>
);

export default function AttendancePage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [now, setNow] = useState(Date.now());
  const [lunchAlert, setLunchAlert] = useState("");
  const [lunchNow, setLunchNow] = useState(Date.now());
  const [nextReminder, setNextReminder] = useState(null);

  const alertedBreakId = useRef(null);

  const today = new Date().toLocaleDateString("en-CA");

  const todayParams = useMemo(
    () => ({
      page: 1,
      limit: 20,
      startDate: today,
      endDate: today,
    }),
    [today]
  );

  const historyParams = useMemo(
    () => ({
      page: 1,
      limit: 20,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    }),
    [startDate, endDate]
  );

  const {
    data,
    isLoading,
    isError,
    error: historyError,
    refetch,
    isFetching,
  } = useAttendanceHistory(historyParams);

  const {
    data: todayData,
    refetch: refetchToday,
  } = useAttendanceHistory(todayParams);

  const checkInMutation = useCheckIn();
  const checkOutMutation = useCheckOut();
  const startLunchMutation = useStartLunch();
  const endLunchMutation = useEndLunch();

  const records = data?.data || [];
  const todayRecord = todayData?.data?.[0] || null;

  const logs = useMemo(
    () => sortEvents(todayRecord?.logs || []),
    [todayRecord?.logs]
  );

  const latestEvent = getLatestEvent(logs);
  const checkInEvent = getFirstEvent(logs, "CHECK_IN");
  const checkOutEvent = getLastEvent(logs, "CHECK_OUT");

  const isCheckedIn = latestEvent?.eventType === "CHECK_IN";
  const isCheckedOut = latestEvent?.eventType === "CHECK_OUT";

  // Keep the working timer updated.
  useEffect(() => {
    if (!isCheckedIn) return;

    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [isCheckedIn]);

  // Load and periodically refresh the next activity reminder.
  useEffect(() => {
    let mounted = true;

    const loadNextReminder = async () => {
      if (!isCheckedIn) {
        setNextReminder(null);
        return;
      }

      try {
        const response = await attendanceApi.getNextConfirmation();

        if (mounted) {
          setNextReminder(response?.data?.scheduledAt || null);
        }
      } catch (error) {
        if (mounted) {
          console.error("Could not load next activity reminder:", error);
        }
      }
    };

    loadNextReminder();

    const intervalId = window.setInterval(loadNextReminder, 10000);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, [isCheckedIn]);

  const totalSeconds = useMemo(() => {
    let accumulated = 0;
    let activeCheckIn = null;

    for (const event of logs) {
      const eventTime = new Date(event.eventTime).getTime();
      if (!Number.isFinite(eventTime)) continue;

      if (event.eventType === "CHECK_IN" && activeCheckIn === null) {
        activeCheckIn = eventTime;
      } else if (
        event.eventType === "CHECK_OUT" &&
        activeCheckIn !== null
      ) {
        accumulated += Math.max(0, eventTime - activeCheckIn);
        activeCheckIn = null;
      }
    }

    if (activeCheckIn !== null) {
      accumulated += Math.max(0, now - activeCheckIn);
    }

    return Math.floor(accumulated / 1000);
  }, [logs, now]);

  const checkInTime = checkInEvent?.eventTime;
  const checkOutTime = checkOutEvent?.eventTime;

  const lunchStatusQuery = useLunchStatus(todayRecord?.employeeId);
  const lunchStatusResponse = lunchStatusQuery.data;
  const lunchStatus =
    lunchStatusResponse?.data || lunchStatusResponse || null;

  const lunchBreak = lunchStatus?.lunchBreak || null;
  const lunchUsed = Boolean(lunchStatus?.used);
  const lunchActive = Boolean(lunchStatus?.active);

  useEffect(() => {
    if (!lunchActive) return;

    const interval = setInterval(() => {
      setLunchNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [lunchActive]);

  const lunchRemainingSeconds = lunchActive
    ? Math.max(
        0,
        Math.ceil(
          (new Date(lunchBreak?.scheduledEndAt).getTime() - lunchNow) /
            1000
        )
      )
    : 0;

  const breakSeconds = getBreakSeconds(lunchBreak, lunchNow);
  const netSeconds = Math.max(0, totalSeconds - breakSeconds);

  useEffect(() => {
    if (
      !lunchBreak?.id ||
      !lunchActive ||
      lunchRemainingSeconds > 0 ||
      alertedBreakId.current === lunchBreak.id
    ) {
      return;
    }

    alertedBreakId.current = lunchBreak.id;
    setLunchAlert("Your scheduled lunch break has ended.");
  }, [lunchBreak?.id, lunchActive, lunchRemainingSeconds]);

  const isSubmitting =
    checkInMutation.isPending || checkOutMutation.isPending;

  const handleAttendanceAction = async (action) => {
    setMessage("");
    setError("");

    try {
      setMessage("Getting your current location...");
      const location = await getLocation();

      setMessage("Submitting your attendance...");

      if (action === "check-in") {
        await checkInMutation.mutateAsync(location);
        setMessage("Check-in successful.");
      } else {
        await checkOutMutation.mutateAsync(location);
        setNextReminder(null);
        setMessage("Check-out successful.");
      }

      await Promise.all([refetch(), refetchToday()]);

      try {
        await lunchStatusQuery.refetch();
      } catch {
        // Keep attendance action successful if lunch status refresh fails.
      }
    } catch (err) {
      setMessage("");
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Something went wrong. Please try again."
      );
    }
  };

  const handleStartLunch = async () => {
    setError("");
    setMessage("");
    setLunchAlert("");

    try {
      await startLunchMutation.mutateAsync();
      await lunchStatusQuery.refetch();
      setLunchNow(Date.now());
      setMessage("Your lunch break has started.");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to start your lunch break."
      );
    }
  };

  const handleEndLunch = async () => {
    setError("");
    setMessage("");

    try {
      await endLunchMutation.mutateAsync();
      await lunchStatusQuery.refetch();
      setLunchNow(Date.now());
      setMessage("Your lunch break has ended. Welcome back!");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to end your lunch break."
      );
    }
  };

  const refreshAttendance = async () => {
    await Promise.all([refetch(), refetchToday()]);

    try {
      await lunchStatusQuery.refetch();
    } catch {
      // Ignore lunch status refresh failure.
    }
  };

  const todayLabel = new Date().toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const shift = todayRecord?.shift;

  const shiftTiming =
    shift?.startTime && shift?.endTime
      ? `${formatShiftTime(shift.startTime)} – ${formatShiftTime(
          shift.endTime
        )}`
      : "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3">
            <CalendarDays className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#102D50]">
              My Attendance
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {todayLabel} · Today's attendance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />
            Live tracking
          </span>

          <button
            type="button"
            onClick={refreshAttendance}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-blue-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {lunchAlert && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-800"
        >
          <div className="flex items-center gap-2">
            <AlarmClock className="h-4 w-4" />
            {lunchAlert}
          </div>
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
          {historyError?.message || "Unable to load attendance history."}
        </div>
      )}

      <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-8">
        <div className="mx-auto mb-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
          {!isCheckedIn ? (
            <button
              type="button"
              onClick={() => handleAttendanceAction("check-in")}
              disabled={isSubmitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0878F9] px-6 py-4 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogIn className="h-5 w-5" />
              {checkInMutation.isPending ? "Checking in..." : "CHECK IN"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleAttendanceAction("check-out")}
              disabled={isSubmitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0878F9] px-6 py-4 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogOut className="h-5 w-5" />
              {checkOutMutation.isPending ? "Checking out..." : "CHECK OUT"}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              document
                .getElementById("attendance-history")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-blue-100 bg-white px-6 py-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
          >
            <History className="h-5 w-5" />
            Attendance history
          </button>
        </div>

        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Total working time
          </p>
          <p className="mt-2 text-4xl font-bold tracking-tight text-[#102D50] sm:text-5xl tabular-nums">
            {formatDuration(totalSeconds)}
          </p>

          <div className="mx-auto mt-5 flex h-44 w-44 items-center justify-center rounded-full border-[7px] border-blue-600 bg-blue-50 shadow-[0_8px_30px_rgba(8,120,249,0.14)] sm:h-48 sm:w-48">
            <div className="flex flex-col items-center">
              <UserRoundCheck className="mb-2 h-8 w-8 text-blue-600" />
              <p className="text-base font-bold text-[#102D50]">
                {isCheckedIn
                  ? "CHECKED IN"
                  : isCheckedOut
                    ? "CHECKED OUT"
                    : "NOT CHECKED IN"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {checkInEvent
                  ? `First check-in ${formatTime(checkInTime)}`
                  : "Awaiting check-in"}
              </p>
            </div>
          </div>

          {todayRecord?.needsReview && (
            <div className="mx-auto mt-4 max-w-xl rounded-lg border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-800">
              <p className="font-semibold">
                Your attendance is awaiting review
              </p>
              <p className="mt-1">
                {todayRecord.reviewReason?.replaceAll("_", " ") ||
                  "Your attendance has been flagged for review."}
                {" "}A Manager or Admin will review this record.
              </p>
            </div>
          )}

          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700">
            <span
              className={`h-2 w-2 rounded-full ${
                isCheckedIn ? "animate-pulse bg-blue-600" : "bg-slate-400"
              }`}
            />
            {isCheckedIn
              ? "Working timer running"
              : isCheckedOut
                ? "Working timer stopped"
                : "Timer not started"}
          </div>

          {/* Next activity reminder */}
          {isCheckedIn && nextReminder && (
            <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
              <AlarmClock className="h-5 w-5 shrink-0 text-blue-600" />

              <div className="text-left">
                <p className="text-xs font-medium text-blue-600">
                  Next activity reminder
                </p>

                <p className="mt-1 text-sm font-bold text-[#102D50]">
                  Scheduled at {formatReminderTime(nextReminder)}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="mx-auto mt-8 grid max-w-4xl grid-cols-2 gap-x-8 gap-y-6 border-t border-blue-50 pt-6 sm:grid-cols-3 lg:grid-cols-5">
          <StatItem
            label="First check-in"
            value={formatTime(checkInTime)}
            icon={LogIn}
          />
          <StatItem
            label="Latest check-out"
            value={formatTime(checkOutTime)}
            icon={LogOut}
          />
          <StatItem
            label="Break time"
            value={formatDuration(breakSeconds)}
            icon={Coffee}
          />
          <StatItem
            label="Net working time"
            value={formatDuration(netSeconds)}
            icon={Timer}
          />
          <StatItem label="Shift timing" value={shiftTiming} icon={Clock3} />
        </div>

        {/* Lunch break control */}
        <div className="mx-auto mt-8 max-w-4xl border-t border-blue-50 pt-6">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-blue-100 bg-[#EAF4FF] p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-white p-3">
                <Coffee className="h-6 w-6 text-blue-600" />
              </div>

              <div>
                <h2 className="font-bold text-[#102D50]">Lunch break</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {lunchActive
                    ? "Your lunch break is currently running."
                    : lunchUsed
                      ? "Your lunch break has already been used today."
                      : "You can start your one break for today while checked in."}
                </p>

                {lunchActive && (
                  <p className="mt-2 text-2xl font-bold tabular-nums text-blue-700">
                    {formatDuration(lunchRemainingSeconds)}
                  </p>
                )}

                {lunchStatus?.expired && (
                  <p className="mt-2 text-sm font-semibold text-amber-700">
                    Your scheduled break time has ended.
                  </p>
                )}
              </div>
            </div>

            {lunchActive ? (
              <button
                type="button"
                onClick={handleEndLunch}
                disabled={endLunchMutation.isPending}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Coffee className="h-4 w-4" />
                {endLunchMutation.isPending ? "Ending..." : "END LUNCH"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartLunch}
                disabled={
                  !isCheckedIn ||
                  lunchUsed ||
                  startLunchMutation.isPending ||
                  lunchStatusQuery.isLoading
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0878F9] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                <Coffee className="h-4 w-4" />
                {startLunchMutation.isPending
                  ? "Starting..."
                  : lunchUsed
                    ? "BREAK ALREADY USED"
                    : "TAKE BREAK"}
              </button>
            )}
          </div>

          {lunchStatusQuery.isError && (
            <p className="mt-2 text-xs text-amber-700">
              Lunch status could not be loaded. Refresh the page or try again.
            </p>
          )}
        </div>

        <div className="mx-auto mt-8 max-w-4xl border-t border-blue-50 pt-6">
          <h2 className="mb-2 text-lg font-bold text-[#102D50]">
            Today's activity
          </h2>

          {logs.length === 0 ? (
            <p className="py-5 text-sm text-slate-500">
              No attendance activity recorded today.
            </p>
          ) : (
            <div>
              {logs.map((event, index) => (
                <ActivityItem
                  key={event.id || `${event.eventType}-${index}`}
                  time={formatTime(event.eventTime)}
                  title={
                    event.eventType === "CHECK_IN"
                      ? "Checked in"
                      : event.eventType === "CHECK_OUT"
                        ? "Checked out"
                        : event.eventType?.replaceAll("_", " ") ||
                          "Attendance activity"
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="mx-auto mt-4 flex max-w-4xl items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            Location permission is required for check-in and check-out.
            Attendance is recorded only after the backend verifies your
            location against your branch office.
          </p>
        </div>
      </section>

      {/* Attendance history */}
      <section
        id="attendance-history"
        className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-[#102D50]">
                Attendance history
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              View your previous attendance records.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="rounded-lg border border-blue-100 px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              aria-label="Start date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              min={startDate || undefined}
              className="rounded-lg border border-blue-100 px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              aria-label="End date"
            />
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
              className="rounded-lg border border-blue-100 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              Clear
            </button>
          </div>
        </div>

        {isLoading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading attendance records...
          </p>
        ) : records.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No attendance records found.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-blue-100 bg-blue-50/70 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Shift</th>
                  <th className="px-4 py-3 font-semibold">Check In</th>
                  <th className="px-4 py-3 font-semibold">Check Out</th>
                  <th className="px-4 py-3 font-semibold">Working Hours</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Review</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => {
                  const rowLogs = sortEvents(record.logs || []);
                  const firstIn = getFirstEvent(rowLogs, "CHECK_IN");
                  const lastOut = getLastEvent(rowLogs, "CHECK_OUT");
                  const status = record.status || "";

                  const statusLabel =
                    statusLabels[status] ||
                    status.replaceAll("_", " ") ||
                    "-";

                  const statusStyle =
                    statusStyles[status] || "bg-slate-100 text-slate-600";

                  return (
                    <tr
                      key={record.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-blue-50/40"
                    >
                      <td className="px-4 py-4 font-medium text-slate-800">
                        {formatDate(record.attendanceDate)}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {record.shift?.name || "-"}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {formatTime(firstIn?.eventTime)}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {formatTime(lastOut?.eventTime)}
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-700">
                        {record.workingHours != null
                          ? `${Number(record.workingHours).toFixed(2)} hrs`
                          : "-"}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyle}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {record.needsReview ? (
                          <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                            {record.reviewReason?.replaceAll("_", " ") || "Pending review"}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {data?.pagination && (
          <p className="mt-4 text-right text-xs text-slate-500">
            Showing {records.length} of {data.pagination.total} records
          </p>
        )}
      </section>
    </div>
  );
}
