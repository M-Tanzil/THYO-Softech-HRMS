
import { useEffect, useState } from "react";
import { Clock, AlarmClock } from "lucide-react";
import { attendanceApi } from "../../features/attendance/api/attendanceApi";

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

/**
 * Global personal attendance alerts shared by EmployeeLayout and ManagerLayout.
 * This component intentionally handles only the logged-in user's own alerts.
 */
export default function GlobalAttendanceAlerts() {
  const [showLunchAlert, setShowLunchAlert] = useState(false);
  const [dismissingLunchAlert, setDismissingLunchAlert] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [respondingConfirmation, setRespondingConfirmation] = useState(false);
  const [nextReminder, setNextReminder] = useState(null);

  // Lunch alert polling.
  useEffect(() => {
    let mounted = true;

    const checkLunchStatus = async () => {
      try {
        const response = await attendanceApi.getLunchStatus();

        if (!mounted) return;

        setShowLunchAlert(Boolean(response?.data?.showAutoEndAlert));
      } catch (error) {
        if (mounted) {
          console.error("Could not check lunch status:", error);
        }
      }
    };

    checkLunchStatus();

    const intervalId = window.setInterval(checkLunchStatus, 10000);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  // Due confirmation popup polling.
  useEffect(() => {
    let mounted = true;

    const checkAttendanceConfirmation = async () => {
      try {
        const response = await attendanceApi.getPendingConfirmation();

        if (!mounted) return;

        setPendingConfirmation(response?.data || null);
      } catch (error) {
        if (mounted) {
          console.error("Could not check attendance confirmation:", error);
        }
      }
    };

    checkAttendanceConfirmation();

    const intervalId = window.setInterval(
      checkAttendanceConfirmation,
      5000
    );

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  // Upcoming reminder polling.
  useEffect(() => {
    let mounted = true;

    const checkNextReminder = async () => {
      try {
        const response = await attendanceApi.getNextConfirmation();

        if (!mounted) return;

        setNextReminder(response?.data?.scheduledAt || null);
      } catch (error) {
        if (mounted) {
          console.error("Could not load next activity reminder:", error);
        }
      }
    };

    checkNextReminder();

    const intervalId = window.setInterval(checkNextReminder, 10000);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const handleDismissLunchAlert = async () => {
    if (dismissingLunchAlert) return;

    try {
      setDismissingLunchAlert(true);

      await attendanceApi.dismissLunchAlert();

      setShowLunchAlert(false);
    } catch (error) {
      console.error("Could not dismiss lunch alert:", error);

      window.alert(
        error?.response?.data?.message ||
          "Could not dismiss the lunch alert. Please try again."
      );
    } finally {
      setDismissingLunchAlert(false);
    }
  };

  const handleAttendanceConfirmation = async () => {
    if (!pendingConfirmation?.id || respondingConfirmation) return;

    try {
      setRespondingConfirmation(true);

      await attendanceApi.respondToConfirmation(
        pendingConfirmation.id,
        "WORKING"
      );

      setPendingConfirmation(null);

      // Fetch the newly scheduled reminder immediately.
      const response = await attendanceApi.getNextConfirmation();

      setNextReminder(response?.data?.scheduledAt || null);
    } catch (error) {
      console.error("Could not submit attendance confirmation:", error);

      window.alert(
        error?.response?.data?.message ||
          "Could not submit your confirmation. Please try again."
      );
    } finally {
      setRespondingConfirmation(false);
    }
  };

  return (
    <>
      {/* Lunch alert */}
      {showLunchAlert && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="lunch-alert-title"
            aria-describedby="lunch-alert-description"
            className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
              <Clock size={32} className="text-amber-600" />
            </div>

            <h2
              id="lunch-alert-title"
              className="text-center text-xl font-bold text-gray-900"
            >
              Lunch Break Ended
            </h2>

            <p
              id="lunch-alert-description"
              className="mt-3 text-center text-sm leading-6 text-gray-600"
            >
              Lunch break ended. Please go back to work and continue your
              activities.
            </p>

            <button
              type="button"
              onClick={handleDismissLunchAlert}
              disabled={dismissingLunchAlert}
              className="mt-7 w-full rounded-xl bg-[#0878F9] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {dismissingLunchAlert ? "Please wait..." : "Continue Work"}
            </button>
          </div>
        </div>
      )}

      {/* Due activity confirmation popup */}
      {pendingConfirmation && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="attendance-confirmation-title"
            className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
              <Clock size={32} className="text-[#0878F9]" />
            </div>

            <h2
              id="attendance-confirmation-title"
              className="text-center text-xl font-bold text-gray-900"
            >
              Attendance Confirmation
            </h2>

            <p className="mt-3 text-center text-sm leading-6 text-gray-600">
              Are you currently working?
            </p>

            <button
              type="button"
              onClick={handleAttendanceConfirmation}
              disabled={respondingConfirmation}
              className="mt-7 w-full rounded-xl bg-[#0878F9] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {respondingConfirmation
                ? "Please wait..."
                : "Yes, I'm Working"}
            </button>
          </div>
        </div>
      )}

      {/* Upcoming activity reminder banner */}
      {nextReminder && !pendingConfirmation && (
        <div className="fixed bottom-5 right-5 z-[90] flex max-w-sm items-center gap-3 rounded-xl border border-blue-200 bg-white p-4 shadow-xl">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50">
            <AlarmClock className="h-5 w-5 text-blue-600" />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Next activity reminder
            </p>

            <p className="mt-1 text-sm font-bold text-[#102D50]">
              Scheduled at {formatReminderTime(nextReminder)}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
