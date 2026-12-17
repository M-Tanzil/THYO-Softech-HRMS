
import prisma from "../../config/prisma.js";

import {
  ATTENDANCE_CONFIRMATION,
  ATTENDANCE_STATUS,
} from "./attendance.constants.js";

const {
  INTERVAL_MINUTES,
  RESPONSE_WINDOW_MINUTES,
  MAX_MISSED_CONFIRMATIONS,
  STATUS,
  RESPONSE,
} = ATTENDANCE_CONFIRMATION;

const addMinutes = (date, minutes) =>
  new Date(date.getTime() + minutes * 60 * 1000);

async function getCompanyConfirmationSettings(tx, attendanceId) {
  const attendance = await tx.attendance.findUnique({
    where: { id: attendanceId },
    select: { employee: { select: { companyId: true } } },
  });
  if (!attendance?.employee?.companyId) return { interval: INTERVAL_MINUTES, responseWindow: RESPONSE_WINDOW_MINUTES };
  const company = await tx.company.findUnique({
    where: { id: attendance.employee.companyId },
    select: { attendanceConfirmationIntervalMinutes: true, attendanceConfirmationResponseWindowMinutes: true },
  });
  return {
    interval: company?.attendanceConfirmationIntervalMinutes ?? INTERVAL_MINUTES,
    responseWindow: company?.attendanceConfirmationResponseWindowMinutes ?? RESPONSE_WINDOW_MINUTES,
  };
}

/**
 * Schedule the first confirmation after employee check-in.
 */
export async function scheduleFirstAttendanceConfirmation({
  attendanceId,
  employeeId,
  checkInAt = new Date(),
}) {
  const settings = await getCompanyConfirmationSettings(prisma, attendanceId);
  const scheduledAt = addMinutes(checkInAt, settings.interval);
  const expiresAt = addMinutes(scheduledAt, settings.responseWindow);

  return prisma.attendanceConfirmation.create({
    data: {
      attendanceId,
      employeeId,
      scheduledAt,
      expiresAt,
      status: STATUS.PENDING,
    },
  });
}

/**
 * Complete expired lunch breaks.
 */
async function reconcileExpiredLunchBreaks(employeeId) {
  const now = new Date();

  await prisma.attendanceLunchBreak.updateMany({
    where: {
      employeeId,
      status: "ACTIVE",
      scheduledEndAt: { lte: now },
    },
    data: {
      status: "COMPLETED",
      endedAt: { set: now },
    },
  });
}

/**
 * Get the employee's pending confirmation when it is due.
 */
export async function getPendingAttendanceConfirmation(employeeId) {
  const now = new Date();

  await reconcileExpiredLunchBreaks(employeeId);

  const confirmation = await prisma.attendanceConfirmation.findFirst({
    where: {
      employeeId,
      status: STATUS.PENDING,
      scheduledAt: { lte: now },
    },
    orderBy: {
      scheduledAt: "asc",
    },
  });
  

  if (!confirmation) return null;

  // Verify that the employee is still checked in.
  const latestLog = await prisma.attendanceLog.findFirst({
    where: {
      attendanceId: confirmation.attendanceId,
      employeeId,
    },
    orderBy: {
      eventTime: "desc",
    },
  });

  if (latestLog?.eventType !== "CHECK_IN") {
    await prisma.attendanceConfirmation.updateMany({
      where: {
        id: confirmation.id,
        status: STATUS.PENDING,
      },
      data: {
        status: STATUS.CANCELLED,
      },
    });

    return null;
  }

  // Do not display prompts during active lunch.
  const activeLunch = await prisma.attendanceLunchBreak.findFirst({
    where: {
      attendanceId: confirmation.attendanceId,
      employeeId,
      status: "ACTIVE",
      scheduledEndAt: { gt: now },
    },
  });

  if (activeLunch) return null;

  // Expired prompts are handled by the scheduler.
  if (now > confirmation.expiresAt) return null;

  return confirmation;
}
/**
 * Get the employee's next upcoming activity confirmation.
 * This returns only future reminders, not reminders that are already due.
 */
export async function getNextAttendanceConfirmation(employeeId) {
  const now = new Date();

  await reconcileExpiredLunchBreaks(employeeId);

  // Find the earliest pending confirmation.
  const confirmation = await prisma.attendanceConfirmation.findFirst({
    where: {
      employeeId,
      status: STATUS.PENDING,
    },
    orderBy: {
      scheduledAt: "asc",
    },
    select: {
      id: true,
      attendanceId: true,
      scheduledAt: true,
    },
  });

  if (!confirmation || confirmation.scheduledAt <= now) {
    return null;
  }

  // Only show reminders while the employee is still checked in.
  const latestLog = await prisma.attendanceLog.findFirst({
    where: {
      attendanceId: confirmation.attendanceId,
      employeeId,
    },
    orderBy: {
      eventTime: "desc",
    },
    select: {
      eventType: true,
    },
  });

  if (latestLog?.eventType !== "CHECK_IN") {
    return null;
  }

  return {
    scheduledAt: confirmation.scheduledAt,
  };
}

/**
 * Record employee response.
 *
 * WORKING schedules the next confirmation.
 * NOT_WORKING only records the response.
 * Checkout is handled separately.
 */
export async function respondToAttendanceConfirmation({
  employeeId,
  confirmationId,
  response,
}) {
  if (![RESPONSE.WORKING, RESPONSE.NOT_WORKING].includes(response)) {
    const error = new Error(
      "Invalid attendance confirmation response"
    );
    error.statusCode = 400;
    throw error;
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const confirmation = await tx.attendanceConfirmation.findFirst({
      where: {
        id: confirmationId,
        employeeId,
        status: STATUS.PENDING,
      },
    });

    if (!confirmation) {
      const error = new Error(
        "This confirmation is no longer available"
      );
      error.statusCode = 404;
      throw error;
    }

    if (now < confirmation.scheduledAt) {
      const error = new Error(
        "This confirmation is not available yet"
      );
      error.statusCode = 400;
      throw error;
    }

    if (now > confirmation.expiresAt) {
      const error = new Error(
        "The confirmation response deadline has passed"
      );
      error.statusCode = 410;
      throw error;
    }

    // Verify active attendance.
    const latestLog = await tx.attendanceLog.findFirst({
      where: {
        attendanceId: confirmation.attendanceId,
        employeeId,
      },
      orderBy: {
        eventTime: "desc",
      },
    });

    if (latestLog?.eventType !== "CHECK_IN") {
      const error = new Error(
        "There is no active attendance session"
      );
      error.statusCode = 409;
      throw error;
    }

    // Prevent duplicate responses.
    const claimed = await tx.attendanceConfirmation.updateMany({
      where: {
        id: confirmation.id,
        employeeId,
        status: STATUS.PENDING,
      },
      data: {
        response,
        respondedAt: now,
        status: STATUS.CONFIRMED,
      },
    });

    if (claimed.count !== 1) {
      const error = new Error(
        "This confirmation has already been answered"
      );
      error.statusCode = 409;
      throw error;
    }

    const updatedConfirmation =
      await tx.attendanceConfirmation.findUnique({
        where: {
          id: confirmation.id,
        },
      });

    if (response === RESPONSE.WORKING) {
      const settings = await getCompanyConfirmationSettings(tx, confirmation.attendanceId);
      const scheduledAt = addMinutes(now, settings.interval);

      await tx.attendanceConfirmation.create({
        data: {
          attendanceId: confirmation.attendanceId,
          employeeId,
          scheduledAt,
          expiresAt: addMinutes(
            scheduledAt,
            settings.responseWindow
          ),
          status: STATUS.PENDING,
        },
      });
    }

    return updatedConfirmation;
  });
}

/**
 * Process expired confirmations.
 *
 * Two missed confirmations during the same attendance
 * mark attendance HALF_DAY and flag it for review.
 */
export async function processExpiredAttendanceConfirmations() {
  const now = new Date();

  // Reconcile expired lunches before processing confirmations.
  await prisma.attendanceLunchBreak.updateMany({
    where: {
      status: "ACTIVE",
      scheduledEndAt: { lte: now },
    },
    data: {
      status: "COMPLETED",
      endedAt: { set: now },
    },
  });

  const expiredConfirmations =
    await prisma.attendanceConfirmation.findMany({
      where: {
        status: STATUS.PENDING,
        scheduledAt: { lte: now },
        expiresAt: { lt: now },
      },
      select: {
        id: true,
        attendanceId: true,
        employeeId: true,
        scheduledAt: true,
      },
    });

  let processed = 0;
  let skipped = 0;

  for (const confirmation of expiredConfirmations) {
    const result = await prisma.$transaction(async (tx) => {
      // Check whether the employee is still checked in.
      const latestLog = await tx.attendanceLog.findFirst({
        where: {
          attendanceId: confirmation.attendanceId,
          employeeId: confirmation.employeeId,
        },
        orderBy: {
          eventTime: "desc",
        },
      });

      if (latestLog?.eventType !== "CHECK_IN") {
        await tx.attendanceConfirmation.updateMany({
          where: {
            id: confirmation.id,
            status: STATUS.PENDING,
          },
          data: {
            status: STATUS.CANCELLED,
          },
        });

        return "SKIPPED";
      }

      // Check active lunch.
      const activeLunch = await tx.attendanceLunchBreak.findFirst({
        where: {
          attendanceId: confirmation.attendanceId,
          employeeId: confirmation.employeeId,
          status: "ACTIVE",
          scheduledEndAt: { gt: now },
        },
      });

      if (activeLunch) {
        const lunchStart = new Date(activeLunch.startedAt);
        const lunchEnd = new Date(activeLunch.scheduledEndAt);

        // Preserve remaining time before the prompt was due.
        const remainingMinutes = Math.max(
          0,
          Math.ceil(
            (confirmation.scheduledAt.getTime() -
              lunchStart.getTime()) /
              (60 * 1000)
          )
        );

        const settings = await getCompanyConfirmationSettings(tx, confirmation.attendanceId);
        const resumedScheduledAt = addMinutes(lunchEnd, remainingMinutes);

        await tx.attendanceConfirmation.updateMany({
          where: {
            id: confirmation.id,
            status: STATUS.PENDING,
          },
          data: {
            scheduledAt: resumedScheduledAt,
            expiresAt: addMinutes(
              resumedScheduledAt,
              settings.responseWindow
            ),
          },
        });

        return "SKIPPED";
      }

      // Atomically mark this confirmation as missed.
      const updated = await tx.attendanceConfirmation.updateMany({
        where: {
          id: confirmation.id,
          status: STATUS.PENDING,
          expiresAt: { lt: now },
        },
        data: {
          status: STATUS.MISSED,
        },
      });

      if (updated.count === 0) {
        return "SKIPPED";
      }

      const latestSuccessfulConfirmation = await tx.attendanceConfirmation.findFirst({
        where: {
          attendanceId: confirmation.attendanceId,
          employeeId: confirmation.employeeId,
          status: STATUS.CONFIRMED,
          response: RESPONSE.WORKING,
        },
        orderBy: { respondedAt: "desc" },
        select: { respondedAt: true },
      });
      const missedCount = await tx.attendanceConfirmation.count({
        where: {
          attendanceId: confirmation.attendanceId,
          employeeId: confirmation.employeeId,
          status: STATUS.MISSED,
          ...(latestSuccessfulConfirmation?.respondedAt ? { createdAt: { gt: latestSuccessfulConfirmation.respondedAt } } : {}),
        },
      });

      
if (missedCount >= MAX_MISSED_CONFIRMATIONS) {
  await tx.attendance.update({
    where: {
      id: confirmation.attendanceId,
    },
    data: {
      status: ATTENDANCE_STATUS.HALF_DAY,
      needsReview: true,
      reviewReason: "MISSED_ACTIVITY_CONFIRMATIONS",
    },
  });
} else {
  // First consecutive miss: schedule another confirmation.
  const settings = await getCompanyConfirmationSettings(
    tx,
    confirmation.attendanceId
  );

  const scheduledAt = addMinutes(now, settings.interval);

  await tx.attendanceConfirmation.create({
    data: {
      attendanceId: confirmation.attendanceId,
      employeeId: confirmation.employeeId,
      scheduledAt,
      expiresAt: addMinutes(
        scheduledAt,
        settings.responseWindow
      ),
      status: STATUS.PENDING,
    },
  });
}

return "PROCESSED";

    });

    if (result === "PROCESSED") {
      processed++;
    } else {
      skipped++;
    }
  }

  return {
    processed,
    skipped,
  };
}

/**
 * Cancel pending confirmations when employee checks out.
 */
export async function cancelPendingAttendanceConfirmations({
  attendanceId,
  employeeId,
}) {
  return prisma.attendanceConfirmation.updateMany({
    where: {
      attendanceId,
      employeeId,
      status: STATUS.PENDING,
    },
    data: {
      status: STATUS.CANCELLED,
    },
  });
}
