
import cron from "node-cron";

import {
  processExpiredAttendanceConfirmations,
} from "./attendance-confirmation.service.js";

import {
  flagMissedCheckoutAttendance,
} from "./attendance-daily.service.js";

let attendanceJobsStarted = false;
let confirmationJobRunning = false;
let missedCheckoutJobRunning = false;

export function startAttendanceScheduler() {
  if (attendanceJobsStarted) {
    console.log("[Attendance Scheduler] Already started.");
    return;
  }

  attendanceJobsStarted = true;

  // Process expired attendance confirmations every minute.
  cron.schedule("* * * * *", async () => {
    if (confirmationJobRunning) return;

    confirmationJobRunning = true;

    try {
      const result = await processExpiredAttendanceConfirmations();
      console.log(
        "[Attendance Scheduler] Confirmation processing:",
        result
      );
    } catch (error) {
      console.error(
        "[Attendance Scheduler] Confirmation processing failed:",
        error
      );
    } finally {
      confirmationJobRunning = false;
    }
  });

  // Check missed checkouts every five minutes.
  cron.schedule("*/5 * * * *", async () => {
    if (missedCheckoutJobRunning) return;

    missedCheckoutJobRunning = true;

    try {
      const result = await flagMissedCheckoutAttendance({
        dryRun: false,
      });

      console.log(
        "[Attendance Scheduler] Missed checkout check:",
        result
      );
    } catch (error) {
      console.error(
        "[Attendance Scheduler] Missed checkout check failed:",
        error
      );
    } finally {
      missedCheckoutJobRunning = false;
    }
  });

  console.log("[Attendance Scheduler] Started.");
}
