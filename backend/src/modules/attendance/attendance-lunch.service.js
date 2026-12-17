
import prisma from "../../config/prisma.js";
import { ATTENDANCE_CONFIRMATION } from "./attendance.constants.js";

const RESPONSE_WINDOW_MINUTES =
  ATTENDANCE_CONFIRMATION.RESPONSE_WINDOW_MINUTES;

function getLocalDateString(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function getDateOnly(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`);
}

async function getCurrentAttendance(employeeId) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { branch: true, shift: true },
  });

  if (!employee) throw new Error("Employee not found");

  const timeZone = employee.branch?.timezone || "Asia/Kolkata";
  const dateString = getLocalDateString(new Date(), timeZone);

  const attendance = await prisma.attendance.findFirst({
    where: {
      employeeId,
      attendanceDate: getDateOnly(dateString),
    },
    include: {
      logs: {
        where: {
          eventType: { in: ["CHECK_IN", "CHECK_OUT"] },
        },
        orderBy: { eventTime: "desc" },
        take: 1,
      },
    },
  });

  if (!attendance) {
    throw new Error(
      `Today's attendance record was not found for branch date ${dateString}`
    );
  }

  if (
    !attendance.logs[0] ||
    attendance.logs[0].eventType !== "CHECK_IN"
  ) {
    throw new Error("You must be checked in to use your lunch break");
  }

  return { employee, attendance };
}

/**
 * Complete expired breaks and record their scheduled end time.
 * AUTO_COMPLETED distinguishes automatic completion from manual completion.
 */
export async function reconcileExpiredLunchBreaks(employeeId) {
  const expiredBreaks = await prisma.attendanceLunchBreak.findMany({
    where: {
      ...(employeeId ? { employeeId } : {}),
      status: "ACTIVE",
      scheduledEndAt: { lte: new Date() },
    },
  });

  let completed = 0;

  for (const lunchBreak of expiredBreaks) {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceLunchBreak.updateMany({
        where: {
          id: lunchBreak.id,
          status: "ACTIVE",
        },
        data: {
          status: "AUTO_COMPLETED",
          endedAt: lunchBreak.scheduledEndAt,
        },
      });

      return updated.count;
    });

    completed += result;
  }

  return { count: completed };
}

/**
 * Start the employee's one fixed-duration lunch break.
 */
export async function startLunchBreak(employeeId) {
  await reconcileExpiredLunchBreaks(employeeId);

  const { employee, attendance } =
    await getCurrentAttendance(employeeId);

  const durationMinutes = employee.shift?.lunchDurationMinutes;

  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new Error(
      "Your assigned shift does not have a valid lunch duration configured"
    );
  }

  const startedAt = new Date();
  const scheduledEndAt = new Date(
    startedAt.getTime() + durationMinutes * 60 * 1000
  );

  return prisma.$transaction(async (tx) => {
    const existingBreak = await tx.attendanceLunchBreak.findUnique({
      where: {
        employeeId_attendanceId: {
          employeeId,
          attendanceId: attendance.id,
        },
      },
    });

    if (existingBreak) {
      throw new Error("Your lunch break has already been used today");
    }

    const lunchBreak = await tx.attendanceLunchBreak.create({
      data: {
        employeeId,
        attendanceId: attendance.id,
        startedAt,
        scheduledEndAt,
        durationMinutes,
        overrunMinutes: 0,
        status: "ACTIVE",
      },
    });

    const pendingConfirmation =
      await tx.attendanceConfirmation.findFirst({
        where: {
          attendanceId: attendance.id,
          employeeId,
          status: "PENDING",
        },
        orderBy: { scheduledAt: "asc" },
      });

    if (pendingConfirmation) {
      const remainingMilliseconds = Math.max(
        0,
        new Date(pendingConfirmation.scheduledAt).getTime() -
          startedAt.getTime()
      );

      const resumedScheduledAt = new Date(
        scheduledEndAt.getTime() + remainingMilliseconds
      );

      await tx.attendanceConfirmation.update({
        where: { id: pendingConfirmation.id },
        data: {
          scheduledAt: resumedScheduledAt,
          expiresAt: new Date(
            resumedScheduledAt.getTime() +
              RESPONSE_WINDOW_MINUTES * 60 * 1000
          ),
        },
      });
    }

    return lunchBreak;
  });
}

/**
 * End lunch early. Manual completion must not trigger the automatic-end alert.
 */
export async function endLunchBreak(employeeId) {
  await reconcileExpiredLunchBreaks(employeeId);

  const { attendance } = await getCurrentAttendance(employeeId);
  const endedAt = new Date();

  return prisma.$transaction(async (tx) => {
    const lunchBreak = await tx.attendanceLunchBreak.findUnique({
      where: {
        employeeId_attendanceId: {
          employeeId,
          attendanceId: attendance.id,
        },
      },
    });

    if (!lunchBreak || lunchBreak.status !== "ACTIVE") {
      throw new Error("There is no active lunch break to end");
    }

    const updated = await tx.attendanceLunchBreak.updateMany({
      where: {
        id: lunchBreak.id,
        status: "ACTIVE",
      },
      data: {
        status: "COMPLETED",
        endedAt,
        overrunMinutes: Math.max(
          0,
          Math.ceil(
            (endedAt.getTime() -
              new Date(lunchBreak.scheduledEndAt).getTime()) /
              60000
          )
        ),
      },
    });

    if (updated.count !== 1) {
      throw new Error("Lunch break has already ended");
    }

    // Resume the confirmation timer using the remaining time saved
    // when lunch started.
    const pendingConfirmation =
      await tx.attendanceConfirmation.findFirst({
        where: {
          attendanceId: attendance.id,
          employeeId,
          status: "PENDING",
        },
        orderBy: { scheduledAt: "asc" },
      });

    if (pendingConfirmation) {
      const remainingMilliseconds = Math.max(
        0,
        new Date(pendingConfirmation.scheduledAt).getTime() -
          new Date(lunchBreak.scheduledEndAt).getTime()
      );

      const resumedScheduledAt = new Date(
        endedAt.getTime() + remainingMilliseconds
      );

      await tx.attendanceConfirmation.update({
        where: { id: pendingConfirmation.id },
        data: {
          scheduledAt: resumedScheduledAt,
          expiresAt: new Date(
            resumedScheduledAt.getTime() +
              RESPONSE_WINDOW_MINUTES * 60 * 1000
          ),
        },
      });
    }

    return tx.attendanceLunchBreak.findUnique({
      where: { id: lunchBreak.id },
    });
  });
}

/**
 * Return lunch status and remaining time.
 */
export async function getLunchStatus(employeeId) {
  await reconcileExpiredLunchBreaks(employeeId);

  const { attendance } = await getCurrentAttendance(employeeId);

  const lunchBreak = await prisma.attendanceLunchBreak.findUnique({
    where: {
      employeeId_attendanceId: {
        employeeId,
        attendanceId: attendance.id,
      },
    },
  });

  if (!lunchBreak) {
    return {
      used: false,
      active: false,
      expired: false,
      autoEnded: false,
      alertDismissed: false,
      showAutoEndAlert: false,
      remainingSeconds: 0,
      message: "Lunch break has not been used today",
    };
  }

  const now = new Date();
  const active = lunchBreak.status === "ACTIVE";

  const remainingSeconds = active
    ? Math.max(
        0,
        Math.ceil(
          (new Date(lunchBreak.scheduledEndAt).getTime() - now.getTime()) /
            1000
        )
      )
    : 0;

  return {
    used: true,
    active,
    expired: !active,
    autoEnded: lunchBreak.status === "AUTO_COMPLETED",
    alertDismissed: Boolean(lunchBreak.alertDismissedAt),
    showAutoEndAlert:
      lunchBreak.status === "AUTO_COMPLETED" &&
      !lunchBreak.alertDismissedAt,
    lunchBreak,
    remainingSeconds,
  };
}
export async function dismissLunchEndAlert(employeeId) {
  await reconcileExpiredLunchBreaks(employeeId);

  const { attendance } = await getCurrentAttendance(employeeId);

  const lunchBreak = await prisma.attendanceLunchBreak.findUnique({
    where: {
      employeeId_attendanceId: {
        employeeId,
        attendanceId: attendance.id,
      },
    },
  });

  if (!lunchBreak || lunchBreak.status !== "AUTO_COMPLETED") {
    throw new Error("There is no automatic lunch-end alert to dismiss");
  }

  if (lunchBreak.alertDismissedAt) {
    return {
      dismissed: true,
      alreadyDismissed: true,
    };
  }

  await prisma.attendanceLunchBreak.updateMany({
    where: {
      id: lunchBreak.id,
      status: "AUTO_COMPLETED",
      alertDismissedAt: null,
    },
    data: {
      alertDismissedAt: new Date(),
    },
  });

  return {
    dismissed: true,
    alreadyDismissed: false,
  };
}