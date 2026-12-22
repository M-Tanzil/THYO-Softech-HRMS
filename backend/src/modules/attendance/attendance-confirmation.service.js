import prisma from "../../config/prisma.js";
import { ATTENDANCE_CONFIRMATION, ATTENDANCE_STATUS } from "./attendance.constants.js";

const {
  INTERVAL_MINUTES,
  RESPONSE_WINDOW_MINUTES,
  MAX_MISSED_CONFIRMATIONS,
  STATUS,
  RESPONSE,
} = ATTENDANCE_CONFIRMATION;

const addMinutes = (date, minutes) =>
  new Date(date.getTime() + minutes * 60 * 1000);

function getZonedDateTime(parts, timezone) {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  let result = target;

  for (let i = 0; i < 4; i += 1) {
    const values = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date(result)).map(({ type, value }) => [type, Number(value)])
    );

    const actual = Date.UTC(
      values.year, values.month - 1, values.day,
      values.hour, values.minute, values.second
    );
    const difference = target - actual;
    result += difference;
    if (difference === 0) break;
  }
  return new Date(result);
}

function getShiftEndDateTime(attendance) {
  const { shift } = attendance;
  const timezone = shift.branch?.timezone || "Asia/Kolkata";
  const date = {
    year: attendance.attendanceDate.getUTCFullYear(),
    month: attendance.attendanceDate.getUTCMonth() + 1,
    day: attendance.attendanceDate.getUTCDate(),
  };

  const startMinutes = shift.startTime.getUTCHours() * 60 + shift.startTime.getUTCMinutes();
  const endMinutes = shift.endTime.getUTCHours() * 60 + shift.endTime.getUTCMinutes();

  if (endMinutes <= startMinutes) {
    const nextDay = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
    date.year = nextDay.getUTCFullYear();
    date.month = nextDay.getUTCMonth() + 1;
    date.day = nextDay.getUTCDate();
  }

  return getZonedDateTime({
    ...date,
    hour: shift.endTime.getUTCHours(),
    minute: shift.endTime.getUTCMinutes(),
    second: shift.endTime.getUTCSeconds(),
  }, timezone);
}

async function getAttendanceShiftEnd(tx, attendanceId) {
  const attendance = await tx.attendance.findUnique({
    where: { id: attendanceId },
    select: {
      attendanceDate: true,
      shift: {
        select: {
          startTime: true,
          endTime: true,
          branch: { select: { timezone: true } },
        },
      },
    },
  });
  return attendance ? getShiftEndDateTime(attendance) : null;
}

async function isConfirmationAllowed(tx, attendanceId, now = new Date()) {
  const attendance = await tx.attendance.findUnique({
    where: { id: attendanceId },
    select: {
      needsReview: true,
      attendanceDate: true,
      shift: {
        select: {
          startTime: true,
          endTime: true,
          branch: { select: { timezone: true } },
        },
      },
    },
  });

  if (!attendance || attendance.needsReview || !attendance.shift) return false;
  return now < getShiftEndDateTime(attendance);
}

async function cancelAttendancePendingConfirmations(tx, attendanceId, employeeId) {
  return tx.attendanceConfirmation.updateMany({
    where: { attendanceId, employeeId, status: STATUS.PENDING },
    data: { status: STATUS.CANCELLED },
  });
}

async function getCompanyConfirmationSettings(tx, attendanceId) {
  const attendance = await tx.attendance.findUnique({
    where: { id: attendanceId },
    select: { employee: { select: { companyId: true } } },
  });

  if (!attendance?.employee?.companyId) {
    return { interval: INTERVAL_MINUTES, responseWindow: RESPONSE_WINDOW_MINUTES };
  }

  const company = await tx.company.findUnique({
    where: { id: attendance.employee.companyId },
    select: {
      attendanceConfirmationIntervalMinutes: true,
      attendanceConfirmationResponseWindowMinutes: true,
    },
  });

  return {
    interval: company?.attendanceConfirmationIntervalMinutes ?? INTERVAL_MINUTES,
    responseWindow: company?.attendanceConfirmationResponseWindowMinutes ?? RESPONSE_WINDOW_MINUTES,
  };
}

export async function scheduleFirstAttendanceConfirmation({ attendanceId, employeeId, checkInAt = new Date() }) {
  if (!(await isConfirmationAllowed(prisma, attendanceId, checkInAt))) return null;

  const settings = await getCompanyConfirmationSettings(prisma, attendanceId);
  const scheduledAt = addMinutes(checkInAt, settings.interval);
  const shiftEndAt = await getAttendanceShiftEnd(prisma, attendanceId);
  if (shiftEndAt && scheduledAt >= shiftEndAt) return null;

  return prisma.attendanceConfirmation.create({
    data: {
      attendanceId,
      employeeId,
      scheduledAt,
      expiresAt: addMinutes(scheduledAt, settings.responseWindow),
      status: STATUS.PENDING,
    },
  });
}

async function reconcileExpiredLunchBreaks(employeeId) {
  const now = new Date();
  await prisma.attendanceLunchBreak.updateMany({
    where: { employeeId, status: "ACTIVE", scheduledEndAt: { lte: now } },
    data: { status: "COMPLETED", endedAt: { set: now } },
  });
}

export async function getPendingAttendanceConfirmation(employeeId) {
  const now = new Date();
  await reconcileExpiredLunchBreaks(employeeId);

  const confirmation = await prisma.attendanceConfirmation.findFirst({
    where: { employeeId, status: STATUS.PENDING, scheduledAt: { lte: now } },
    orderBy: { scheduledAt: "asc" },
  });
  if (!confirmation) return null;

  if (!(await isConfirmationAllowed(prisma, confirmation.attendanceId, now))) {
    await cancelAttendancePendingConfirmations(prisma, confirmation.attendanceId, employeeId);
    return null;
  }

  const latestLog = await prisma.attendanceLog.findFirst({
    where: { attendanceId: confirmation.attendanceId, employeeId },
    orderBy: { eventTime: "desc" },
  });
  if (latestLog?.eventType !== "CHECK_IN") {
    await cancelAttendancePendingConfirmations(prisma, confirmation.attendanceId, employeeId);
    return null;
  }

  const activeLunch = await prisma.attendanceLunchBreak.findFirst({
    where: {
      attendanceId: confirmation.attendanceId,
      employeeId,
      status: "ACTIVE",
      scheduledEndAt: { gt: now },
    },
  });
  if (activeLunch || now > confirmation.expiresAt) return null;
  return confirmation;
}

export async function getNextAttendanceConfirmation(employeeId) {
  const now = new Date();
  await reconcileExpiredLunchBreaks(employeeId);

  const confirmation = await prisma.attendanceConfirmation.findFirst({
    where: { employeeId, status: STATUS.PENDING },
    orderBy: { scheduledAt: "asc" },
    select: { id: true, attendanceId: true, scheduledAt: true },
  });

  if (!confirmation || confirmation.scheduledAt <= now) return null;

  if (!(await isConfirmationAllowed(prisma, confirmation.attendanceId, now))) {
    await cancelAttendancePendingConfirmations(prisma, confirmation.attendanceId, employeeId);
    return null;
  }

  const latestLog = await prisma.attendanceLog.findFirst({
    where: { attendanceId: confirmation.attendanceId, employeeId },
    orderBy: { eventTime: "desc" },
    select: { eventType: true },
  });
  if (latestLog?.eventType !== "CHECK_IN") {
    await cancelAttendancePendingConfirmations(prisma, confirmation.attendanceId, employeeId);
    return null;
  }

  return { scheduledAt: confirmation.scheduledAt };
}

export async function respondToAttendanceConfirmation({ employeeId, confirmationId, response }) {
  if (![RESPONSE.WORKING, RESPONSE.NOT_WORKING].includes(response)) {
    const error = new Error("Invalid attendance confirmation response");
    error.statusCode = 400;
    throw error;
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const confirmation = await tx.attendanceConfirmation.findFirst({
      where: { id: confirmationId, employeeId, status: STATUS.PENDING },
    });

    if (!confirmation) {
      const error = new Error("This confirmation is no longer available");
      error.statusCode = 404;
      throw error;
    }

    if (!(await isConfirmationAllowed(tx, confirmation.attendanceId, now))) {
      await cancelAttendancePendingConfirmations(tx, confirmation.attendanceId, employeeId);
      // Return normally so the cancellation commits before the caller receives the error.
      return { __attendanceConfirmationUnavailable: true };
    }

    if (now < confirmation.scheduledAt) {
      const error = new Error("This confirmation is not available yet");
      error.statusCode = 400;
      throw error;
    }
    if (now > confirmation.expiresAt) {
      const error = new Error("The confirmation response deadline has passed");
      error.statusCode = 410;
      throw error;
    }

    const latestLog = await tx.attendanceLog.findFirst({
      where: { attendanceId: confirmation.attendanceId, employeeId },
      orderBy: { eventTime: "desc" },
    });
    if (latestLog?.eventType !== "CHECK_IN") {
      const error = new Error("There is no active attendance session");
      error.statusCode = 409;
      throw error;
    }

    const claimed = await tx.attendanceConfirmation.updateMany({
      where: { id: confirmation.id, employeeId, status: STATUS.PENDING },
      data: { response, respondedAt: now, status: STATUS.CONFIRMED },
    });
    if (claimed.count !== 1) {
      const error = new Error("This confirmation has already been answered");
      error.statusCode = 409;
      throw error;
    }

    const updatedConfirmation = await tx.attendanceConfirmation.findUnique({
      where: { id: confirmation.id },
    });

    if (response === RESPONSE.WORKING) {
      const settings = await getCompanyConfirmationSettings(tx, confirmation.attendanceId);
      const scheduledAt = addMinutes(now, settings.interval);
      const shiftEndAt = await getAttendanceShiftEnd(tx, confirmation.attendanceId);

      if (shiftEndAt && scheduledAt < shiftEndAt) {
        await tx.attendanceConfirmation.create({
          data: {
            attendanceId: confirmation.attendanceId,
            employeeId,
            scheduledAt,
            expiresAt: addMinutes(scheduledAt, settings.responseWindow),
            status: STATUS.PENDING,
          },
        });
      }
    }

    return updatedConfirmation;
  });

  if (result?.__attendanceConfirmationUnavailable) {
    const error = new Error("Attendance confirmation is no longer available");
    error.statusCode = 409;
    throw error;
  }

  return result;
}

export async function processExpiredAttendanceConfirmations() {
  const now = new Date();

  await prisma.attendanceLunchBreak.updateMany({
    where: { status: "ACTIVE", scheduledEndAt: { lte: now } },
    data: { status: "COMPLETED", endedAt: { set: now } },
  });

  const expiredConfirmations = await prisma.attendanceConfirmation.findMany({
    where: { status: STATUS.PENDING, scheduledAt: { lte: now }, expiresAt: { lt: now } },
    select: { id: true, attendanceId: true, employeeId: true, scheduledAt: true, expiresAt: true },
  });

  let processed = 0;
  let skipped = 0;

  for (const confirmation of expiredConfirmations) {
    const result = await prisma.$transaction(async (tx) => {
      if (!(await isConfirmationAllowed(tx, confirmation.attendanceId, now))) {
        await cancelAttendancePendingConfirmations(tx, confirmation.attendanceId, confirmation.employeeId);
        return "SKIPPED";
      }

      const latestLog = await tx.attendanceLog.findFirst({
        where: { attendanceId: confirmation.attendanceId, employeeId: confirmation.employeeId },
        orderBy: { eventTime: "desc" },
      });
      if (latestLog?.eventType !== "CHECK_IN") {
        await cancelAttendancePendingConfirmations(tx, confirmation.attendanceId, confirmation.employeeId);
        return "SKIPPED";
      }

      const activeLunch = await tx.attendanceLunchBreak.findFirst({
        where: {
          attendanceId: confirmation.attendanceId,
          employeeId: confirmation.employeeId,
          status: "ACTIVE",
          scheduledEndAt: { gt: now },
        },
      });

      if (activeLunch) {
        const remainingMinutes = Math.max(
          0,
          Math.ceil((confirmation.scheduledAt.getTime() - activeLunch.startedAt.getTime()) / 60000)
        );
        const settings = await getCompanyConfirmationSettings(tx, confirmation.attendanceId);
        const resumedScheduledAt = addMinutes(activeLunch.scheduledEndAt, remainingMinutes);
        const shiftEndAt = await getAttendanceShiftEnd(tx, confirmation.attendanceId);

        if (shiftEndAt && resumedScheduledAt >= shiftEndAt) {
          await cancelAttendancePendingConfirmations(tx, confirmation.attendanceId, confirmation.employeeId);
          return "SKIPPED";
        }

        await tx.attendanceConfirmation.updateMany({
          where: { id: confirmation.id, status: STATUS.PENDING },
          data: {
            scheduledAt: resumedScheduledAt,
            expiresAt: addMinutes(resumedScheduledAt, settings.responseWindow),
          },
        });
        return "SKIPPED";
      }

      const missedAt = confirmation.expiresAt;
      const updated = await tx.attendanceConfirmation.updateMany({
        where: { id: confirmation.id, status: STATUS.PENDING, expiresAt: { lt: now } },
        data: { status: STATUS.MISSED, missedAt },
      });
      if (updated.count !== 1) return "SKIPPED";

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
          ...(latestSuccessfulConfirmation?.respondedAt
            ? { missedAt: { gt: latestSuccessfulConfirmation.respondedAt } }
            : {}),
        },
      });

      if (missedCount >= MAX_MISSED_CONFIRMATIONS) {
        await cancelAttendancePendingConfirmations(tx, confirmation.attendanceId, confirmation.employeeId);
        await tx.attendance.update({
          where: { id: confirmation.attendanceId },
          data: {
            status: ATTENDANCE_STATUS.HALF_DAY,
            needsReview: true,
            reviewReason: `MISSED_ACTIVITY_CONFIRMATIONS at ${missedAt.toISOString()}`,
          },
        });
      } else {
        const settings = await getCompanyConfirmationSettings(tx, confirmation.attendanceId);
        const scheduledAt = addMinutes(now, settings.interval);
        const shiftEndAt = await getAttendanceShiftEnd(tx, confirmation.attendanceId);

        if (shiftEndAt && scheduledAt < shiftEndAt) {
          await tx.attendanceConfirmation.create({
            data: {
              attendanceId: confirmation.attendanceId,
              employeeId: confirmation.employeeId,
              scheduledAt,
              expiresAt: addMinutes(scheduledAt, settings.responseWindow),
              status: STATUS.PENDING,
            },
          });
        }
      }

      return "PROCESSED";
    });

    if (result === "PROCESSED") processed += 1;
    else skipped += 1;
  }

  return { processed, skipped };
}

export async function cancelPendingAttendanceConfirmations({ attendanceId, employeeId }) {
  return prisma.attendanceConfirmation.updateMany({
    where: { attendanceId, employeeId, status: STATUS.PENDING },
    data: { status: STATUS.CANCELLED },
  });
}
