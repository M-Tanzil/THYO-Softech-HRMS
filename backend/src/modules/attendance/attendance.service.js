import prisma from "../../config/prisma.js";

import {
  ATTENDANCE_STATUS,
  ATTENDANCE_EVENT,
  OVERTIME_STATUS,
  DEFAULTS,
} from "./attendance.constants.js";
import {
  scheduleFirstAttendanceConfirmation,
} from "./attendance-confirmation.service.js";


/**
 * Get a YYYY-MM-DD date in the specified timezone.
 */
function getLocalDateString(date, timeZone = "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-CA", {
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
const isMissedActivityConfirmationReason = (reason) =>
  typeof reason === "string" &&
  reason.startsWith("MISSED_ACTIVITY_CONFIRMATIONS");
/**
 * Store date-only values consistently as UTC midnight.
 * PostgreSQL DATE columns do not represent a time of day.
 */
function getDateOnly(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`);
}


const getAttendancePeriodBounds = (month, year) => {
  if (!Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(year) || year < 2000 || year > 9999) {
    const error = new Error("Valid month and year are required");
    error.statusCode = 400;
    throw error;
  }
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
};

const assertAttendancePeriodOpen = async ({ branchId, attendanceDate, db = prisma }) => {
  const date = new Date(attendanceDate);
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const closure = await db.attendancePeriodClosure.findUnique({
    where: { branchId_month_year: { branchId, month, year } },
    select: { id: true },
  });
  if (closure) {
    const error = new Error("Attendance for this month has been finalized and is locked");
    error.statusCode = 409;
    throw error;
  }
};

/**
 * Calculate distance between two GPS coordinates in meters.
 */
const calculateDistanceInMeters = (
  latitude1,
  longitude1,
  latitude2,
  longitude2
) => {
  const earthRadius = 6371000;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const lat1 = toRadians(Number(latitude1));
  const lat2 = toRadians(Number(latitude2));
  const deltaLat = toRadians(Number(latitude2) - Number(latitude1));
  const deltaLongitude = toRadians(
    Number(longitude2) - Number(longitude1)
  );

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLongitude / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
};

/**
 * Validate that the employee is physically inside the branch office.
 */
const validateOfficeLocation = ({
  latitude,
  longitude,
  branch,
}) => {
  if (branch.latitude == null || branch.longitude == null) {
    throw new Error(
      "Office location has not been configured for this branch"
    );
  }

  const distance = calculateDistanceInMeters(
    latitude,
    longitude,
    branch.latitude,
    branch.longitude
  );

  const allowedRadius =
    branch.allowedRadiusMeters || DEFAULTS.OFFICE_RADIUS_METERS;

  if (distance > allowedRadius) {
    throw new Error(
      `You are outside the office location. Distance: ${Math.round(
        distance
      )} meters. Allowed radius: ${allowedRadius} meters.`
    );
  }

  return { distance, allowedRadius };
};

/**
 * Get today's attendance using the employee branch's timezone.
 */
const getTodayAttendance = async (employeeId, timeZone) => {
  const dateString = getLocalDateString(new Date(), timeZone);

  return prisma.attendance.findFirst({
    where: {
      employeeId,
      attendanceDate: getDateOnly(dateString),
    },
    include: {
      logs: {
        orderBy: { eventTime: "asc" },
      },
      shift: true,
    },
  });
};

/**
 * Calculate total working hours from completed CHECK_IN/CHECK_OUT pairs.
 * Supports multiple work sessions in one day.
 */
const calculateWorkingHours = (logs) => {
  let totalMilliseconds = 0;
  let openCheckIn = null;

  for (const log of logs) {
    if (log.eventType === ATTENDANCE_EVENT.CHECK_IN) {
      if (!openCheckIn) {
        openCheckIn = new Date(log.eventTime);
      }
      continue;
    }

    if (
      log.eventType === ATTENDANCE_EVENT.CHECK_OUT &&
      openCheckIn
    ) {
      const checkOut = new Date(log.eventTime);
      const duration = checkOut.getTime() - openCheckIn.getTime();

      if (duration > 0) {
        totalMilliseconds += duration;
      }

      openCheckIn = null;
    }
  }

  return totalMilliseconds / (1000 * 60 * 60);
};

/**
 * Subtract the portion of scheduled lunch that overlaps completed work
 * sessions. Lunch duration is fixed; the employee does not manually end it.
 *
 * The lunch break's scheduledEndAt is used even if the reconciliation job
 * has not yet updated its status from ACTIVE to COMPLETED.
 */
const calculateLunchOverlapHours = (logs, lunchBreaks) => {
  let totalLunchMilliseconds = 0;
  let openCheckIn = null;

  for (const log of logs) {
    if (log.eventType === ATTENDANCE_EVENT.CHECK_IN) {
      if (!openCheckIn) {
        openCheckIn = new Date(log.eventTime);
      }
      continue;
    }

    if (
      log.eventType === ATTENDANCE_EVENT.CHECK_OUT &&
      openCheckIn
    ) {
      const sessionStart = openCheckIn.getTime();
      const sessionEnd = new Date(log.eventTime).getTime();

      for (const lunch of lunchBreaks) {
        const lunchStart = new Date(lunch.startedAt).getTime();
        const lunchEnd = new Date(lunch.scheduledEndAt).getTime();

        const overlapStart = Math.max(sessionStart, lunchStart);
        const overlapEnd = Math.min(sessionEnd, lunchEnd);

        if (overlapEnd > overlapStart) {
          totalLunchMilliseconds += overlapEnd - overlapStart;
        }
      }

      openCheckIn = null;
    }
  }

  return totalLunchMilliseconds / (1000 * 60 * 60);
};

/**
 * Find employee with branch and assigned shift.
 */
const getEmployeeForAttendance = async (employeeId) => {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      branch: true,
      shift: true,
      user: true,
    },
  });

  if (!employee) {
    throw new Error("Employee not found");
  }

  if (!employee.shift) {
    throw new Error("No shift has been assigned to this employee");
  }

  if (!employee.branch) {
    throw new Error("No branch has been assigned to this employee");
  }

  return employee;
};

/**
 * Get the active attendance policy for the employee's branch.
 * Falls back to shift values when no policy exists.
 */
const getAttendancePolicy = async ({
  companyId,
  branchId,
  shift,
}) => {
  const policy = await prisma.attendancePolicy.findFirst({
    where: {
      companyId,
      branchId,
      status: "ACTIVE",
    },
    orderBy: { id: "desc" },
  });

  if (!policy) {
    return {
      lateThresholdMinutes:
        shift.graceMinutes ?? DEFAULTS.GRACE_MINUTES,
      halfDayHours: Number(shift.regularHours || 0) / 2,
      fullDayHours: Number(shift.regularHours || 0),
      overtimeEnabled: shift.regularHours !== null,
      overtimeThresholdHours: 0,
    };
  }

  return {
    lateThresholdMinutes: policy.lateThresholdMinutes,
    halfDayHours: Number(policy.halfDayHours),
    fullDayHours: Number(policy.fullDayHours),
    overtimeEnabled: policy.overtimeEnabled,
    overtimeThresholdHours: Number(policy.overtimeThresholdHours),
  };
};

/**
 * Return local date/time parts for a timezone.
 */
const getZonedParts = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );
};

/**
 * Calculate the difference between the local clock time and shift start.
 * Shift startTime is a PostgreSQL TIME value represented by Prisma as Date.
 */
const getShiftClockMinutes = (shiftTime) => {
  const value = new Date(shiftTime);
  return value.getUTCHours() * 60 + value.getUTCMinutes();
};

const getLocalClockMinutes = (date, timeZone) => {
  const parts = getZonedParts(date, timeZone);
  return Number(parts.hour) * 60 + Number(parts.minute);
};

/**
 * Determine whether check-in is later than shift start plus grace.
 * This compares local clock times in the branch timezone.
 */
const isLateBeyondGrace = ({
  checkInTime,
  shift,
  policy,
  timeZone,
}) => {
  const shiftStartMinutes = getShiftClockMinutes(shift.startTime);
  const allowedMinutes =
    shiftStartMinutes + policy.lateThresholdMinutes;
  const checkInMinutes = getLocalClockMinutes(checkInTime, timeZone);

  // Handle shifts that begin late at night and cross midnight.
  const normalizedCheckInMinutes =
    checkInMinutes < shiftStartMinutes - 720
      ? checkInMinutes + 1440
      : checkInMinutes;

  return normalizedCheckInMinutes > allowedMinutes;
};

/**
 * Determine final attendance status:
 * - Beyond grace period: HALF_DAY
 * - Below required hours: HALF_DAY
 * - Within grace and required hours completed: PRESENT
 */
/**
 * Determine checkout attendance status from elapsed scheduled shift time.
 * Boundaries:
 *   <= 25%: HALF_DAY + review
 *   > 25% and <= 50%: HALF_DAY
 *   > 50% and < 75%: HALF_DAY + review
 *   >= 75%: PRESENT
 *
 * Uses local branch clock time and supports overnight shifts.
 */

/**
 * Convert a wall-clock date/time in an IANA timezone into a real Date.
 * Iterative offset correction handles timezone offsets and DST transitions.
 */
const zonedDateTimeToUtc = ({
  year,
  month,
  day,
  hour,
  minute,
  timeZone,
}) => {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let candidate = targetAsUtc;

  for (let i = 0; i < 4; i += 1) {
    const parts = getZonedParts(new Date(candidate), timeZone);
    const representedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      0,
      0
    );
    const difference = targetAsUtc - representedAsUtc;
    if (difference === 0) break;
    candidate += difference;
  }

  return new Date(candidate);
};

const addLocalCalendarDays = (year, month, day, days) => {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
};

/**
 * Resolve the assigned shift's actual UTC boundaries.
 * checkInTime anchors the shift date. This matters for overnight shifts:
 * check-in after midnight belongs to the shift that started the previous day.
 */
const getShiftDateTimeBounds = ({
  attendanceDate,
  checkInTime,
  shift,
  timeZone,
}) => {
  if (!shift?.startTime || !shift?.endTime) {
    const error = new Error("Assigned shift timings are required");
    error.statusCode = 400;
    throw error;
  }

  const shiftStartMinutes = getShiftClockMinutes(shift.startTime);
  const shiftEndMinutes = getShiftClockMinutes(shift.endTime);
  const isOvernightShift = shiftEndMinutes <= shiftStartMinutes;

  const anchor = checkInTime ? new Date(checkInTime) : new Date(attendanceDate);
  if (Number.isNaN(anchor.getTime())) {
    const error = new Error("A valid attendance date or check-in time is required");
    error.statusCode = 400;
    throw error;
  }

  const local = getZonedParts(anchor, timeZone);
  let shiftDate = {
    year: Number(local.year),
    month: Number(local.month),
    day: Number(local.day),
  };

  const checkInMinutes = getLocalClockMinutes(anchor, timeZone);
  if (isOvernightShift && checkInTime && checkInMinutes < shiftEndMinutes) {
    shiftDate = addLocalCalendarDays(
      shiftDate.year,
      shiftDate.month,
      shiftDate.day,
      -1
    );
  }

  const start = zonedDateTimeToUtc({
    ...shiftDate,
    hour: Math.floor(shiftStartMinutes / 60),
    minute: shiftStartMinutes % 60,
    timeZone,
  });

  const durationMinutes = isOvernightShift
    ? shiftEndMinutes + 1440 - shiftStartMinutes
    : shiftEndMinutes - shiftStartMinutes;
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  return { start, end };
};


/**
 * Determine checkout status from elapsed scheduled shift duration.
 * The shift start is anchored to the employee's local check-in date.
 * For an overnight shift, a check-in during the after-midnight portion
 * belongs to the shift that started on the previous local calendar day.
 */

export function determineCheckoutStatusByShiftDuration({
  checkOutTime,
  checkInTime,
  shift,
  timeZone,
}) {
  if (!checkInTime || !shift?.startTime || !shift?.endTime) {
    throw new Error(
      "Check-in time and assigned shift are required to calculate attendance"
    );
  }

  const shiftStartMinutes = getShiftClockMinutes(shift.startTime);
  const shiftEndMinutes = getShiftClockMinutes(shift.endTime);
  const isOvernightShift = shiftEndMinutes <= shiftStartMinutes;

  const shiftDurationMinutes = isOvernightShift
    ? shiftEndMinutes + 1440 - shiftStartMinutes
    : shiftEndMinutes - shiftStartMinutes;

  if (shiftDurationMinutes <= 0) {
    throw new Error("Invalid assigned shift duration");
  }

  const checkIn = new Date(checkInTime);
  const checkOut = new Date(checkOutTime);

  if (
    Number.isNaN(checkIn.getTime()) ||
    Number.isNaN(checkOut.getTime()) ||
    checkOut < checkIn
  ) {
    throw new Error("Valid checkout time after check-in is required");
  }

  const localCheckIn = getZonedParts(checkIn, timeZone);

  let shiftDate = {
    year: Number(localCheckIn.year),
    month: Number(localCheckIn.month),
    day: Number(localCheckIn.day),
  };

  const checkInMinutes = getLocalClockMinutes(checkIn, timeZone);

  // After-midnight check-in belongs to the previous day's overnight shift.
  if (isOvernightShift && checkInMinutes < shiftEndMinutes) {
    shiftDate = addLocalCalendarDays(
      shiftDate.year,
      shiftDate.month,
      shiftDate.day,
      -1
    );
  }

  const shiftStart = zonedDateTimeToUtc({
    ...shiftDate,
    hour: Math.floor(shiftStartMinutes / 60),
    minute: shiftStartMinutes % 60,
    timeZone,
  });

  const shiftEnd = new Date(
    shiftStart.getTime() + shiftDurationMinutes * 60 * 1000
  );

  // Early/on-time: start counting from scheduled shift start.
  // Late: start counting from actual check-in.
  const calculationStart = new Date(
    Math.max(shiftStart.getTime(), checkIn.getTime())
  );

  if (calculationStart >= shiftEnd) {
    throw new Error("Check-in must be before the assigned shift ends");
  }

  // Lunch is included automatically in elapsed clock time.
  // Do not subtract or add lunch separately.
  const elapsedMilliseconds = Math.max(
    0,
    Math.min(checkOut.getTime(), shiftEnd.getTime()) -
      calculationStart.getTime()
  );

  const elapsedMinutes = elapsedMilliseconds / 60000;

  // Always use the FULL scheduled shift duration as denominator.
  const percentage =
    (elapsedMinutes / shiftDurationMinutes) * 100;

  if (percentage <= 25) {
    return {
      status: ATTENDANCE_STATUS.INCOMPLETE,
      needsReview: true,
      reviewReason: "EARLY_CHECKOUT_DURATION",
      completionPercentage: percentage,
    };
  }

  if (percentage <= 50) {
    return {
      status: ATTENDANCE_STATUS.HALF_DAY,
      needsReview: false,
      reviewReason: null,
      completionPercentage: percentage,
    };
  }

  if (percentage < 75) {
    return {
      status: ATTENDANCE_STATUS.HALF_DAY,
      needsReview: true,
      reviewReason: "EARLY_CHECKOUT_DURATION",
      completionPercentage: percentage,
    };
  }

  return {
    status: ATTENDANCE_STATUS.PRESENT,
    needsReview: false,
    reviewReason: null,
    completionPercentage: percentage,
  };
}




/**
 * Calculate overtime after scheduled shift end.
 * Early arrival does not count as overtime.
 *
 * This uses local branch clock times. For overnight shifts, checkout
 * times earlier than the shift-end clock are treated as next-day times.
 */
const calculateOvertimeHours = ({
  logs,
  shift,
  timeZone,
}) => {
  const shiftStartMinutes = getShiftClockMinutes(
    shift.startTime
  );

  const shiftEndMinutes = getShiftClockMinutes(
    shift.endTime
  );

  const isOvernightShift =
    shiftEndMinutes <= shiftStartMinutes;

  const shiftDurationMinutes = isOvernightShift
    ? shiftEndMinutes + 1440 - shiftStartMinutes
    : shiftEndMinutes - shiftStartMinutes;

  let overtimeMilliseconds = 0;
  let openCheckIn = null;

  for (const log of logs) {
    if (log.eventType === ATTENDANCE_EVENT.CHECK_IN) {
      openCheckIn = new Date(log.eventTime);
      continue;
    }

    if (
      log.eventType !== ATTENDANCE_EVENT.CHECK_OUT ||
      !openCheckIn
    ) {
      continue;
    }

    const checkOut = new Date(log.eventTime);

    if (checkOut <= openCheckIn) {
      openCheckIn = null;
      continue;
    }

    const checkInParts = getZonedParts(
      openCheckIn,
      timeZone
    );

    const shiftEndDate = new Date(
      Date.UTC(
        Number(checkInParts.year),
        Number(checkInParts.month) - 1,
        Number(checkInParts.day)
      )
    );

    const shiftStartInstant = new Date(shiftEndDate);

    shiftStartInstant.setUTCHours(
      Math.floor(shiftStartMinutes / 60),
      shiftStartMinutes % 60,
      0,
      0
    );

    const checkInMinutes = getLocalClockMinutes(
      openCheckIn,
      timeZone
    );

    if (checkInMinutes < shiftStartMinutes - 720) {
      shiftStartInstant.setUTCDate(
        shiftStartInstant.getUTCDate() - 1
      );
    }

    const shiftEndInstant = new Date(
      shiftStartInstant.getTime() +
      shiftDurationMinutes * 60 * 1000
    );

    const overtimeStart = Math.max(
      openCheckIn.getTime(),
      shiftEndInstant.getTime()
    );

    if (checkOut.getTime() > overtimeStart) {
      overtimeMilliseconds +=
        checkOut.getTime() - overtimeStart;
    }

    openCheckIn = null;
  }

  return overtimeMilliseconds / (1000 * 60 * 60);
};

/**
 * Check whether the branch-local date is a weekly off.
 */
const isWeeklyOff = (shift, dateString) => {
  const date = getDateOnly(dateString);
  const dayNames = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];

  return (shift.weeklyOffDays || []).includes(
    dayNames[date.getUTCDay()]
  );
};

/**
 * Check whether the date is a branch holiday.
 */
const isHoliday = async ({
  companyId,
  branchId,
  dateString,
}) => {
  const start = getDateOnly(dateString);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  const holiday = await prisma.holiday.findFirst({
    where: {
      companyId,
      holidayDate: {
        gte: start,
        lt: end,
      },
      branches: {
        some: { branchId },
      },
    },
  });

  return Boolean(holiday);
}


/**
 * CHECK IN
 */
export const checkIn = async ({
  employeeId,
  latitude,
  longitude,
  accuracy,
  deviceInfo,
  ipAddress,
}) => {
  const employee = await getEmployeeForAttendance(employeeId);
  const now = new Date();
  const timeZone = employee.branch.timezone || "Asia/Kolkata";
  const dateString = getLocalDateString(now, timeZone);

  await assertAttendancePeriodOpen({
    employeeId,
    branchId: employee.branchId,
    attendanceDate: getDateOnly(dateString),
  });

  const location = validateOfficeLocation({
    latitude,
    longitude,
    branch: employee.branch,
  });

  if (isWeeklyOff(employee.shift, dateString)) {
    throw new Error(
      "Today is a weekly off. Attendance check-in is not available."
    );
  }

  if (
    await isHoliday({
      companyId: employee.companyId,
      branchId: employee.branchId,
      dateString,
    })
  ) {
    throw new Error(
      "Today is a holiday. Attendance check-in is not available."
    );
  }

  const policy = await getAttendancePolicy({
    companyId: employee.companyId,
    branchId: employee.branchId,
    shift: employee.shift,
  });

  // Apply the shift's grace-period rule at the first check-in itself.
  // The comparison uses the branch timezone and treats the grace deadline
  // as inclusive (a check-in exactly at the deadline is still on time).
  const lateBeyondGrace = isLateBeyondGrace({
    checkInTime: now,
    shift: employee.shift,
    policy,
    timeZone,
  });

  let attendance = await getTodayAttendance(employeeId, timeZone);

  if (!attendance) {
    attendance = await prisma.attendance.create({
      data: {
        employeeId,
        shiftId: employee.shift.id,
        attendanceDate: getDateOnly(dateString),
        status: lateBeyondGrace
          ? ATTENDANCE_STATUS.HALF_DAY
          : ATTENDANCE_STATUS.PRESENT,
        needsReview: lateBeyondGrace,
        reviewReason: lateBeyondGrace ? "LATE_CHECK_IN" : null,
        remarks: lateBeyondGrace
          ? "Check-in occurred after the shift grace period"
          : null,
        regularHours: policy.fullDayHours,
      },
      include: {
        logs: true,
        shift: true,
      },
    });
  }

  const latestLog = attendance.logs?.[attendance.logs.length - 1];

  if (latestLog?.eventType === ATTENDANCE_EVENT.CHECK_IN) {
    throw new Error(
      "Employee is already checked in. Please check out first."
    );
  }

  await prisma.attendanceLog.create({
    data: {
      employeeId,
      attendanceId: attendance.id,
      eventType: ATTENDANCE_EVENT.CHECK_IN,
      eventTime: now,
      location: JSON.stringify({
        latitude,
        longitude,
        accuracy: accuracy ?? null,
        distanceFromOffice: Math.round(location.distance),
      }),
      ipAddress: ipAddress ?? null,
      deviceInfo: deviceInfo ?? null,
    },
  });

  // Do not overwrite a review already raised for another reason.
  // Otherwise, a late first check-in immediately becomes HALF_DAY + review.
  const updatedAttendance = await prisma.attendance.update({
    where: { id: attendance.id },
    data: {
      ...(attendance.needsReview
        ? {}
        : lateBeyondGrace
          ? {
              status: ATTENDANCE_STATUS.HALF_DAY,
              needsReview: true,
              reviewReason: "LATE_CHECK_IN",
              remarks: "Check-in occurred after the shift grace period",
            }
          : { status: ATTENDANCE_STATUS.PRESENT }),
      regularHours: policy.fullDayHours,
    },
  });

  // Schedule the first activity confirmation 30 minutes after check-in.
  await scheduleFirstAttendanceConfirmation({
    attendanceId: attendance.id,
    employeeId,
    checkInAt: now,
  });

  return {
    attendanceId: attendance.id,
    employeeId,
    checkInTime: now,
    status: updatedAttendance.status,
    needsReview: updatedAttendance.needsReview,
    reviewReason: updatedAttendance.reviewReason,
    distanceFromOffice: Math.round(location.distance),
    allowedRadius: location.allowedRadius,
  };
};

/**
 * CHECK OUT
 */

export const checkOut = async ({
  employeeId,
  latitude,
  longitude,
  accuracy,
  deviceInfo,
  ipAddress,
}) => {
  const employee = await getEmployeeForAttendance(employeeId);
  const now = new Date();
  const timeZone = employee.branch.timezone || "Asia/Kolkata";

  const location = validateOfficeLocation({
    latitude,
    longitude,
    branch: employee.branch,
  });

  const attendance = await getTodayAttendance(employeeId, timeZone);

  if (!attendance) {
    throw new Error("No attendance record found for today");
  }

  await assertAttendancePeriodOpen({
    employeeId,
    branchId: employee.branchId,
    attendanceDate: attendance.attendanceDate,
  });

  const assignedShift = attendance.shift || employee.shift;

  const policy = await getAttendancePolicy({
    companyId: employee.companyId,
    branchId: employee.branchId,
    shift: assignedShift,
  });

  const regularHours =
    policy.fullDayHours || Number(assignedShift.regularHours || 0);

  const overtimeAllowed =
    policy.overtimeEnabled === true &&
    employee.overtimeEnabled === true;

  const result = await prisma.$transaction(
    async (tx) => {
      // Re-read attendance inside the transaction.
      const currentAttendance = await tx.attendance.findUnique({
        where: { id: attendance.id },
      });

      if (!currentAttendance) {
        throw new Error("Attendance record not found");
      }

      // Prevent duplicate checkout.
      const latestLog = await tx.attendanceLog.findFirst({
        where: { attendanceId: currentAttendance.id },
        orderBy: { eventTime: "desc" },
      });

      if (latestLog?.eventType !== ATTENDANCE_EVENT.CHECK_IN) {
        throw new Error("Employee is not currently checked in");
      }

      const firstCheckIn = await tx.attendanceLog.findFirst({
        where: {
          attendanceId: currentAttendance.id,
          eventType: ATTENDANCE_EVENT.CHECK_IN,
        },
        orderBy: { eventTime: "asc" },
      });

      if (!firstCheckIn) {
        throw new Error("No check-in record found");
      }

      // Record the actual checkout time.
      await tx.attendanceLog.create({
        data: {
          employeeId,
          attendanceId: currentAttendance.id,
          eventType: ATTENDANCE_EVENT.CHECK_OUT,
          eventTime: now,
          location: JSON.stringify({
            latitude,
            longitude,
            accuracy: accuracy ?? null,
            distanceFromOffice: Math.round(location.distance),
          }),
          ipAddress: ipAddress ?? null,
          deviceInfo: deviceInfo ?? null,
        },
      });

      // Cancel pending confirmations after checkout.
      await tx.attendanceConfirmation.updateMany({
        where: {
          attendanceId: currentAttendance.id,
          employeeId,
          status: "PENDING",
        },
        data: {
          status: "CANCELLED",
        },
      });

      const updatedLogs = await tx.attendanceLog.findMany({
        where: { attendanceId: currentAttendance.id },
        orderBy: { eventTime: "asc" },
      });

      const lunchBreaks = await tx.attendanceLunchBreak.findMany({
        where: { attendanceId: currentAttendance.id },
      });

      // Calculate actual working time after lunch deductions.
      const grossWorkingHours = calculateWorkingHours(updatedLogs);

      const lunchHours = calculateLunchOverlapHours(
        updatedLogs,
        lunchBreaks
      );

      const netWorkingHours = Math.max(
        0,
        grossWorkingHours - lunchHours
      );

      const workingHours = Number(netWorkingHours.toFixed(2));

      // Calculate overtime only when both authorizations are enabled.
      const rawOvertimeHours = overtimeAllowed
        ? calculateOvertimeHours({
            logs: updatedLogs,
            shift: assignedShift,
            timeZone,
          })
        : 0;

      const overtimeHours =
        overtimeAllowed &&
        rawOvertimeHours >= policy.overtimeThresholdHours
          ? rawOvertimeHours
          : 0;

      const checkoutResult = determineCheckoutStatusByShiftDuration({
        checkOutTime: now,
        checkInTime: firstCheckIn.eventTime,
        shift: assignedShift,
        timeZone,
      });

      // Preserve existing review outcomes that take precedence over
      // the normal shift-duration checkout calculation.
      let status = checkoutResult.status;
      let needsReview = checkoutResult.needsReview;
      let reviewReason = checkoutResult.reviewReason;

      if (currentAttendance.reviewReason === "MISSED_CHECKOUT") {
        status = ATTENDANCE_STATUS.INCOMPLETE;
        needsReview = true;
        reviewReason = "MISSED_CHECKOUT";
      } else if (
  isMissedActivityConfirmationReason(currentAttendance.reviewReason)
) {
        status = ATTENDANCE_STATUS.HALF_DAY;
        needsReview = true;
        reviewReason = "MISSED_ACTIVITY_CONFIRMATIONS";
      } else if (
  currentAttendance.reviewReason === "LATE_CHECK_IN" &&
  checkoutResult.completionPercentage > 25
) {
  status = ATTENDANCE_STATUS.HALF_DAY;
  needsReview = true;
  reviewReason = "LATE_CHECK_IN";
}

      await tx.attendance.update({
        where: { id: currentAttendance.id },
        data: {
          status,
          needsReview,
          reviewReason,
          workingHours,
          regularHours,
          overtimeHours,
          overtimeStatus:
            overtimeHours > 0 && policy.overtimeEnabled
              ? OVERTIME_STATUS.PENDING
              : null,
        },
      });

      // Avoid creating duplicate overtime records.
      if (overtimeHours > 0 && overtimeAllowed) {
        const existingOvertime = await tx.overtimeRecord.findFirst({
          where: { attendanceId: currentAttendance.id },
        });

        if (!existingOvertime) {
          await tx.overtimeRecord.create({
            data: {
              employeeId,
              attendanceId: currentAttendance.id,
              overtimeDate: currentAttendance.attendanceDate,
              regularHours,
              actualHours: workingHours,
              overtimeHours,
              status: OVERTIME_STATUS.PENDING,
            },
          });
        }
      }

      return {
        attendanceId: currentAttendance.id,
        employeeId,
        checkOutTime: now,
        status,
        needsReview,
        reviewReason,
        workingHours,
        regularHours,
        overtimeHours,
        distanceFromOffice: Math.round(location.distance),
        allowedRadius: location.allowedRadius,
      };
    },
    {
      isolationLevel: "Serializable",
    }
  );

  return {
    ...result,
    workingHours: Number(result.workingHours.toFixed(2)),
    overtimeHours: Number(result.overtimeHours.toFixed(2)),
  };
};


/**
 * Get paginated attendance history.
 *
 * Optional filters:
 * - employeeId
 * - startDate
 * - endDate (inclusive)
 * - status
 *
 * Dates are treated as UTC calendar dates to match PostgreSQL DATE fields.
 */
export const getAttendanceHistory = async ({
  employeeId,
  startDate,
  endDate,
  status,
  page = 1,
  limit = 20,
}) => {
  const where = {};

  if (employeeId) {
    where.employeeId = employeeId;
  }

  if (status) {
    where.status = status;
  }

  if (startDate || endDate) {
    where.attendanceDate = {};

    if (startDate) {
      const start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);

      where.attendanceDate.gte = start;
    }

    if (endDate) {
      const endExclusive = new Date(endDate);
      endExclusive.setUTCHours(0, 0, 0, 0);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

      where.attendanceDate.lt = endExclusive;
    }
  }

  const skip = (page - 1) * limit;

  const [total, records] = await prisma.$transaction([
    prisma.attendance.count({ where }),

    prisma.attendance.findMany({
      where,
      orderBy: [
        { attendanceDate: "desc" },
        { createdAt: "desc" },
      ],
      skip,
      take: limit,
      include: {
        shift: true,
        logs: {
          orderBy: { eventTime: "asc" },
        },
        lunchBreaks: {
          orderBy: { startedAt: "asc" },
        },
        adjustments: true,
        overtimeRecords: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    }),
  ]);

  return {
    records,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Get paginated attendance history within an authorized company/branch.
 *
 * companyId and branchId must come from the authenticated database context,
 * never from client-supplied query parameters.
 */
export const getScopedAttendanceHistory = async ({
  companyId,
  branchId,
  employeeId,
  employeeCode,
  startDate,
  endDate,
  status,
  excludeUserId,
  page = 1,
  limit = 20,
}) => {
  if (!companyId) {
    const error = new Error("Company access scope is missing");
    error.statusCode = 403;
    throw error;
  }

  const where = {
    employee: {
      is: {
        companyId,
        ...(branchId ? { branchId } : {}),
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
    },
  };
    if (employeeCode) {
    where.employee = {
      ...where.employee,
      is: {
        ...where.employee.is,
        employeeCode: {
          equals: employeeCode.trim(),
          mode: "insensitive",
        },
      },
    };
  }

  // Optional employee filter can only narrow the authorized scope.
  if (employeeId) {
    where.employeeId = employeeId;
  }

  if (status) {
    where.status = status;
  }

  if (startDate || endDate) {
    where.attendanceDate = {};

    if (startDate) {
      const start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);
      where.attendanceDate.gte = start;
    }

    if (endDate) {
      const endExclusive = new Date(endDate);
      endExclusive.setUTCHours(0, 0, 0, 0);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      where.attendanceDate.lt = endExclusive;
    }
  }

  const skip = (page - 1) * limit;

  const [total, records] = await prisma.$transaction([
    prisma.attendance.count({ where }),

    prisma.attendance.findMany({
      where,
      orderBy: [
        { attendanceDate: "desc" },
        { createdAt: "desc" },
      ],
      skip,
      take: limit,
      include: {
        shift: true,
        logs: {
          orderBy: { eventTime: "asc" },
        },
        lunchBreaks: {
          orderBy: { startedAt: "asc" },
        },
        adjustments: true,
        overtimeRecords: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    }),
  ]);

  return {
    records,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const getTeamAttendanceAnalytics = async ({
  companyId,
  branchId,
  employeeCode,
  employeeStatus,
}) => {
  if (!companyId) {
    const error = new Error("Company access scope is missing");
    error.statusCode = 403;
    throw error;
  }

  const now = new Date();

  const currentMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );

  const sixMonthStart = new Date(currentMonth);
  sixMonthStart.setUTCMonth(sixMonthStart.getUTCMonth() - 5);

  const endExclusive = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1
    )
  );

  const employeeWhere = {
    companyId,
    ...(branchId ? { branchId } : {}),
    ...(employeeCode?.trim()
      ? {
          employeeCode: {
            equals: employeeCode.trim(),
            mode: "insensitive",
          },
        }
      : {}),
    ...(employeeStatus === "ACTIVE"
      ? { employmentStatus: "ACTIVE" }
      : {}),
  };

  const employees = await prisma.employee.findMany({
    where: employeeWhere,
    select: {
      id: true,
      branchId: true,
    },
  });

  const employeeIds = employees.map((employee) => employee.id);

  const breakdown = {
    present: 0,
    halfDay: 0,
    absent: 0,
    other: 0,
  };

  const reviewAlerts = {
    needsReview: 0,
    incomplete: 0,
    missedConfirmations: 0,
  };

  const monthlyMap = new Map();

  for (let i = 0; i < 6; i++) {
    const month = new Date(sixMonthStart);
    month.setUTCMonth(month.getUTCMonth() + i);

    const key = `${month.getUTCFullYear()}-${String(
      month.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    monthlyMap.set(key, {
      month: key,
      present: 0,
      halfDay: 0,
      absent: 0,
      other: 0,
      attendancePercentage: 0,
    });
  }

  if (!employeeIds.length) {
    return {
      employeeCount: 0,
      recordedAttendanceDays: 0,
      hasAttendanceData: false,
      dataStatus: "NO_DATA",
      breakdown,
      attendancePercentage: null,
      monthlyTrend: Array.from(monthlyMap.values()),
      reviewAlerts,
    };
  }

  const branchIds = [
    ...new Set(employees.map((employee) => employee.branchId)),
  ];

  const [records, holidays] = await prisma.$transaction([
    prisma.attendance.findMany({
      where: {
        employeeId: { in: employeeIds },
        attendanceDate: {
          gte: sixMonthStart,
          lt: endExclusive,
        },
      },
      select: {
        employeeId: true,
        attendanceDate: true,
        status: true,
        needsReview: true,
        reviewReason: true,
        shift: {
          select: {
            weeklyOffDays: true,
          },
        },
        confirmations: {
          select: {
            status: true,
          },
        },
      },
    }),

    prisma.holiday.findMany({
      where: {
        companyId,
        status: "ACTIVE",
        holidayDate: {
          gte: sixMonthStart,
          lt: endExclusive,
        },
        branches: {
          some: {
            branchId: { in: branchIds },
          },
        },
      },
      select: {
        holidayDate: true,
        branches: {
          select: {
            branchId: true,
          },
        },
      },
    }),
  ]);

  const employeeById = new Map(
    employees.map((employee) => [employee.id, employee])
  );

  const holidaySet = new Set();

  for (const holiday of holidays) {
    const date = new Date(holiday.holidayDate)
      .toISOString()
      .slice(0, 10);

    for (const branch of holiday.branches) {
      holidaySet.add(`${branch.branchId}:${date}`);
    }
  }

  const eligibleStatuses = [
    "PRESENT",
    "LATE",
    "WFH",
    "HALF_DAY",
    "ABSENT",
  ];

  let totalCredit = 0;
  let totalEligibleDays = 0;
  let recordedAttendanceDays = 0;

  const monthlyCredits = new Map();
  const monthlyEligibleDays = new Map();

  const addStatus = (target, status) => {
    if (["PRESENT", "LATE", "WFH"].includes(status)) {
      target.present++;
      return 1;
    }

    if (status === "HALF_DAY") {
      target.halfDay++;
      return 0.5;
    }

    if (status === "ABSENT") {
      target.absent++;
      return 0;
    }

    target.other++;
    return null;
  };

  for (const record of records) {
    const employee = employeeById.get(record.employeeId);

    if (!employee) continue;

    const date = new Date(record.attendanceDate);
    const dateKey = date.toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);

    const monthly = monthlyMap.get(monthKey);

    if (!monthly) continue;

    recordedAttendanceDays++;

    // Review alerts use actual attendance records.
    if (record.needsReview) {
      reviewAlerts.needsReview++;
    }

    if (record.status === "INCOMPLETE") {
      reviewAlerts.incomplete++;
    }

    if (
      isMissedActivityConfirmationReason(record.reviewReason) ||
      record.confirmations.some(
        (item) => item.status === "MISSED"
      )
    ) {
      reviewAlerts.missedConfirmations++;
    }

    // Do not invent absences from missing attendance records.
    // Only explicitly recorded eligible statuses are counted.
    if (!eligibleStatuses.includes(record.status)) {
      addStatus(breakdown, record.status);
      addStatus(monthly, record.status);
      continue;
    }

    const weekday = [
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ][date.getUTCDay()];

    const weeklyOffs = record.shift?.weeklyOffDays ?? [];

    const isWeeklyOff = weeklyOffs.includes(weekday);

    const isHoliday = holidaySet.has(
      `${employee.branchId}:${dateKey}`
    );

    // Exclude holidays and weekly offs from attendance calculations.
    if (isWeeklyOff || isHoliday) {
      continue;
    }

    const credit = addStatus(breakdown, record.status);

    addStatus(monthly, record.status);

    if (credit === null) continue;

    totalEligibleDays++;
    totalCredit += credit;

    monthlyCredits.set(
      monthKey,
      (monthlyCredits.get(monthKey) ?? 0) + credit
    );

    monthlyEligibleDays.set(
      monthKey,
      (monthlyEligibleDays.get(monthKey) ?? 0) + 1
    );
  }

  for (const [monthKey, monthly] of monthlyMap) {
    const eligibleDays =
      monthlyEligibleDays.get(monthKey) ?? 0;

    const credit =
      monthlyCredits.get(monthKey) ?? 0;

    monthly.attendancePercentage =
      eligibleDays > 0
        ? Number(((credit / eligibleDays) * 100).toFixed(2))
        : null;
  }

  return {
    employeeCount: employees.length,
    recordedAttendanceDays,
    hasAttendanceData: totalEligibleDays > 0,
    dataStatus:
      totalEligibleDays > 0 ? "AVAILABLE" : "NO_DATA",
    breakdown,
    attendancePercentage:
      totalEligibleDays > 0
        ? Number(
            ((totalCredit / totalEligibleDays) * 100).toFixed(2)
          )
        : null,
    monthlyTrend: Array.from(monthlyMap.values()),
    reviewAlerts,
  };
};

/**
 * Attendance review queue and direct review actions.
 * Access scope must be derived from the authenticated access context.
 */
export const getAttendanceReviewQueue = async ({
  companyId,
  branchId,
  reviewReason,
  excludeUserId,
  page = 1,
  limit = 20,
}) => {
  if (!companyId) {
    const error = new Error("Company access scope is missing");
    error.statusCode = 403;
    throw error;
  }

  const where = {
    needsReview: true,
    employee: {
      is: {
        companyId,
        ...(branchId ? { branchId } : {}),
        // Managers must never review their own attendance.
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
    },
    ...(reviewReason
  ? {
      reviewReason:
        reviewReason === "MISSED_ACTIVITY_CONFIRMATIONS"
          ? { startsWith: "MISSED_ACTIVITY_CONFIRMATIONS" }
          : reviewReason,
    }
  : {}),
  };

  const [total, records] = await prisma.$transaction([
    prisma.attendance.count({ where }),
    prisma.attendance.findMany({
      where,
      orderBy: [
        { attendanceDate: "desc" },
        { updatedAt: "desc" },
      ],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        shift: true,
        logs: { orderBy: { eventTime: "asc" } },
        lunchBreaks: { orderBy: { startedAt: "asc" } },
        adjustments: { orderBy: { createdAt: "desc" } },
        employee: {
          select: {
            id: true,
            userId: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            branchId: true,
            managerId: true,
          },
        },
      },
    }),
  ]);

  return {
    records,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Resolve an automatically generated attendance review.
 * LATE_CHECK_IN: CONFIRM_HALF_DAY or MARK_PRESENT.
 * MISSED_CHECKOUT: ADD_CHECKOUT with a verified checkoutTime.
 */

export const resolveAttendanceReview = async ({
  attendanceId,
  action,
  checkoutTime,
  reason,
  actorUserId,
  companyId,
  branchId,
  isAdmin = false,
}) => {
  if (!actorUserId || !companyId || (!isAdmin && !branchId)) {
    const error = new Error(
      "Authenticated user and authorized company/branch scope are required"
    );
    error.statusCode = 403;
    throw error;
  }

  const cleanReason = typeof reason === "string" ? reason.trim() : "";

  if (cleanReason.length < 5) {
    const error = new Error(
      "A reason of at least 5 characters is required for every attendance review decision"
    );
    error.statusCode = 400;
    throw error;
  }

  return prisma.$transaction(async (tx) => {
    const attendance = await tx.attendance.findFirst({
      where: {
        id: attendanceId,
        employee: {
          is: {
            companyId,
            ...(isAdmin ? {} : { branchId }),
          },
        },
      },
      include: {
        employee: {
          select: {
            id: true,
            userId: true,
            branchId: true,
            overtimeEnabled: true,
            shift: true,
            branch: { select: { timezone: true } },
          },
        },
        shift: true,
        logs: { orderBy: { eventTime: "asc" } },
        lunchBreaks: true,
      },
    });

    if (!attendance) {
      const error = new Error(
        "Attendance record not found in your access scope"
      );
      error.statusCode = 404;
      throw error;
    }

    await assertAttendancePeriodOpen({
      branchId: attendance.employee.branchId,
      attendanceDate: attendance.attendanceDate,
      db: tx,
    });

    // Managers cannot review their own attendance.
    if (!isAdmin && attendance.employee.userId === actorUserId) {
      const error = new Error(
        "Managers cannot review their own attendance"
      );
      error.statusCode = 403;
      throw error;
    }

    if (!attendance.needsReview) {
      const error = new Error(
        "This attendance record is not pending review"
      );
      error.statusCode = 409;
      throw error;
    }

    const previousCheckIn = attendance.logs.find(
      (log) => log.eventType === ATTENDANCE_EVENT.CHECK_IN
    );

    const previousCheckOut = [...attendance.logs]
      .reverse()
      .find(
        (log) => log.eventType === ATTENDANCE_EVENT.CHECK_OUT
      );

    const assignedShift = attendance.shift || attendance.employee.shift;

    let nextStatus;
    let nextWorkingHours = attendance.workingHours;
    let nextRegularHours = attendance.regularHours;
    let nextOvertimeHours = attendance.overtimeHours;
    let nextReviewRemark = `Reviewed: ${cleanReason}`;
    let nextNeedsReview = false;
    let nextReviewReason = null;
    let newCheckOut = null;

    // --------------------------------------------------
    // 1. MISSED ACTIVITY CONFIRMATIONS
    // --------------------------------------------------
    if (
  isMissedActivityConfirmationReason(attendance.reviewReason)
) {
      const allowedActions = [
        "MARK_HALF_DAY",
        "MARK_PRESENT",
        "MARK_ABSENT",
      ];

      if (!allowedActions.includes(action)) {
        const error = new Error(
          "Missed activity confirmation review requires MARK_HALF_DAY, MARK_PRESENT, or MARK_ABSENT"
        );
        error.statusCode = 400;
        throw error;
      }

      nextStatus =
        action === "MARK_PRESENT"
          ? ATTENDANCE_STATUS.PRESENT
          : action === "MARK_ABSENT"
            ? ATTENDANCE_STATUS.ABSENT
            : ATTENDANCE_STATUS.HALF_DAY;

      // Preserve existing working hours and attendance logs.
      nextNeedsReview = false;
      nextReviewReason = null;

    // --------------------------------------------------
    // 2. LATE CHECK-IN / EARLY CHECKOUT
    // --------------------------------------------------
    } else if (
      ["LATE_CHECK_IN", "EARLY_CHECKOUT_DURATION"].includes(
        attendance.reviewReason
      )
    ) {
      const isVeryEarlyIncomplete =
        attendance.reviewReason === "EARLY_CHECKOUT_DURATION" &&
        attendance.status === ATTENDANCE_STATUS.INCOMPLETE;

      const allowedActions = isVeryEarlyIncomplete
        ? ["MARK_HALF_DAY", "MARK_ABSENT"]
        : ["CONFIRM_HALF_DAY", "MARK_PRESENT"];

      if (!allowedActions.includes(action)) {
        const error = new Error(
          isVeryEarlyIncomplete
            ? "Incomplete early-checkout review action must be MARK_HALF_DAY or MARK_ABSENT"
            : "Late check-in review action must be CONFIRM_HALF_DAY or MARK_PRESENT"
        );
        error.statusCode = 400;
        throw error;
      }

      nextStatus =
        action === "MARK_PRESENT"
          ? ATTENDANCE_STATUS.PRESENT
          : action === "MARK_ABSENT"
            ? ATTENDANCE_STATUS.ABSENT
            : ATTENDANCE_STATUS.HALF_DAY;

    // --------------------------------------------------
    // 3. MISSED CHECKOUT
    // --------------------------------------------------
    } else if (attendance.reviewReason === "MISSED_CHECKOUT") {
      if (action !== "ADD_CHECKOUT") {
        const error = new Error(
          "Missed checkout review requires ADD_CHECKOUT"
        );
        error.statusCode = 400;
        throw error;
      }

      if (
        !checkoutTime ||
        Number.isNaN(new Date(checkoutTime).getTime())
      ) {
        const error = new Error("A valid checkoutTime is required");
        error.statusCode = 400;
        throw error;
      }

      newCheckOut = new Date(checkoutTime);

      const latestLog = attendance.logs[attendance.logs.length - 1];

      if (latestLog?.eventType !== ATTENDANCE_EVENT.CHECK_IN) {
        const error = new Error(
          "A checkout is already recorded or there is no open check-in"
        );
        error.statusCode = 409;
        throw error;
      }

      if (
        !previousCheckIn ||
        newCheckOut <= new Date(latestLog.eventTime)
      ) {
        const error = new Error(
          "Checkout time must be after the latest check-in"
        );
        error.statusCode = 400;
        throw error;
      }

      if (newCheckOut > new Date()) {
        const error = new Error(
          "Checkout time cannot be in the future"
        );
        error.statusCode = 400;
        throw error;
      }

      const timeZone =
        attendance.employee.branch?.timezone || "Asia/Kolkata";

      const { start: shiftStart, end: shiftEnd } =
        getShiftDateTimeBounds({
          attendanceDate: attendance.attendanceDate,
          checkInTime: previousCheckIn.eventTime,
          shift: assignedShift,
          timeZone,
        });

      if (newCheckOut < shiftStart || newCheckOut > shiftEnd) {
        const error = new Error(
          "Checkout time must be within the assigned shift timings"
        );
        error.statusCode = 400;
        throw error;
      }

      await tx.attendanceLog.create({
        data: {
          employeeId: attendance.employeeId,
          attendanceId: attendance.id,
          eventType: ATTENDANCE_EVENT.CHECK_OUT,
          eventTime: newCheckOut,
          deviceInfo: "Attendance review correction",
        },
      });

      const updatedLogs = [
        ...attendance.logs,
        {
          eventType: ATTENDANCE_EVENT.CHECK_OUT,
          eventTime: newCheckOut,
        },
      ];

      const grossWorkingHours = calculateWorkingHours(updatedLogs);

      const lunchHours = calculateLunchOverlapHours(
        updatedLogs,
        attendance.lunchBreaks
      );

      const workingHours = Number(
        Math.max(0, grossWorkingHours - lunchHours).toFixed(2)
      );

      const policy = await getAttendancePolicy({
        companyId,
        branchId: attendance.employee.branchId,
        shift: assignedShift,
      });

      const checkoutResult = determineCheckoutStatusByShiftDuration({
        checkOutTime: newCheckOut,
        checkInTime: previousCheckIn.eventTime,
        shift: assignedShift,
        timeZone,
      });

      const lateCheckIn = isLateBeyondGrace({
        checkInTime: previousCheckIn.eventTime,
        shift: assignedShift,
        policy,
        timeZone,
      });

      // Early checkout <=25% takes priority over late check-in.
      const earlyCheckoutTakesPriority =
        checkoutResult.completionPercentage <= 25;

      nextStatus = earlyCheckoutTakesPriority
        ? checkoutResult.status
        : lateCheckIn
          ? ATTENDANCE_STATUS.HALF_DAY
          : checkoutResult.status;

      nextNeedsReview = earlyCheckoutTakesPriority
        ? true
        : lateCheckIn || checkoutResult.needsReview;

      nextReviewReason = earlyCheckoutTakesPriority
        ? "EARLY_CHECKOUT_DURATION"
        : lateCheckIn
          ? "LATE_CHECK_IN"
          : checkoutResult.reviewReason;

      nextWorkingHours = workingHours;
      nextRegularHours = policy.fullDayHours;

      const overtimeAllowed =
        policy.overtimeEnabled === true &&
        attendance.employee.overtimeEnabled === true;

      const rawOvertimeHours = overtimeAllowed
        ? calculateOvertimeHours({
            logs: updatedLogs,
            shift: assignedShift,
            timeZone,
          })
        : 0;

      nextOvertimeHours =
        overtimeAllowed &&
        rawOvertimeHours >= policy.overtimeThresholdHours
          ? rawOvertimeHours
          : 0;

      const existingOvertime = await tx.overtimeRecord.findFirst({
        where: { attendanceId: attendance.id },
        orderBy: { createdAt: "desc" },
      });

      if (nextOvertimeHours > 0) {
        const overtimeData = {
          employeeId: attendance.employeeId,
          attendanceId: attendance.id,
          overtimeDate: attendance.attendanceDate,
          regularHours: nextRegularHours,
          actualHours: workingHours,
          overtimeHours: nextOvertimeHours,
          status: OVERTIME_STATUS.PENDING,
        };

        if (
          existingOvertime &&
          existingOvertime.status === OVERTIME_STATUS.PENDING
        ) {
          await tx.overtimeRecord.update({
            where: { id: existingOvertime.id },
            data: overtimeData,
          });
        } else if (!existingOvertime) {
          await tx.overtimeRecord.create({
            data: overtimeData,
          });
        }
      } else if (
        existingOvertime &&
        existingOvertime.status === OVERTIME_STATUS.PENDING
      ) {
        await tx.overtimeRecord.update({
          where: { id: existingOvertime.id },
          data: {
            regularHours: nextRegularHours,
            actualHours: workingHours,
            overtimeHours: 0,
            status: "CANCELLED",
          },
        });
      }

    } else {
      const error = new Error(
        `Unsupported attendance review reason: ${attendance.reviewReason}`
      );
      error.statusCode = 400;
      throw error;
    }

    // --------------------------------------------------
    // UPDATE ATTENDANCE
    // --------------------------------------------------
    const updatedAttendance = await tx.attendance.update({
      where: { id: attendance.id },
      data: {
        status: nextStatus,
        workingHours: nextWorkingHours,
        regularHours: nextRegularHours,
        overtimeHours: nextOvertimeHours,
        overtimeStatus:
          nextOvertimeHours > 0
            ? OVERTIME_STATUS.PENDING
            : null,
        needsReview: nextNeedsReview,
        reviewReason: nextReviewReason,
        remarks: nextReviewRemark,
      },
    });

    // --------------------------------------------------
    // AUDIT HISTORY
    // --------------------------------------------------
    await tx.attendanceAdjustment.create({
      data: {
        attendanceId: attendance.id,
        employeeId: attendance.employeeId,
        requestedBy: actorUserId,
        approvedBy: actorUserId,
        oldCheckIn: previousCheckIn?.eventTime ?? null,
        oldCheckOut: previousCheckOut?.eventTime ?? null,
        newCheckIn: previousCheckIn?.eventTime ?? null,
        newCheckOut:
          newCheckOut ?? previousCheckOut?.eventTime ?? null,
        reason: `${attendance.reviewReason}: ${cleanReason}`,
        status: "REVIEWED",
      },
    });

    return {
      attendance: updatedAttendance,
      action,
      reviewResolvedBy: actorUserId,
      reviewReason: attendance.reviewReason,
    };
  }, { isolationLevel: "Serializable" });
};
export const manuallyMarkAttendance = async ({
  employeeId,
  attendanceDate,
  status,
  reason,
  actorUserId,
  companyId,
  branchId,
  roles = [],
}) => {
  const cleanReason = typeof reason === "string" ? reason.trim() : "";

  if (!employeeId || !attendanceDate || !actorUserId || !companyId) {
    const error = new Error("Required attendance details are missing");
    error.statusCode = 400;
    throw error;
  }

  if (!["PRESENT", "ABSENT", "HALF_DAY"].includes(status)) {
    const error = new Error("Invalid manual attendance status");
    error.statusCode = 400;
    throw error;
  }

  if (cleanReason.length < 5 || cleanReason.length > 500) {
    const error = new Error("Reason must be between 5 and 500 characters");
    error.statusCode = 400;
    throw error;
  }

  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("MANAGER");

  if (!isAdmin && !isManager) {
    const error = new Error(
      "You are not authorized to mark attendance manually"
    );
    error.statusCode = 403;
    throw error;
  }

  // Managers must have an assigned branch.
  if (!isAdmin && !branchId) {
    const error = new Error("Manager branch access is missing");
    error.statusCode = 403;
    throw error;
  }

  const date = new Date(attendanceDate);

  if (Number.isNaN(date.getTime())) {
    const error = new Error("Invalid attendance date");
    error.statusCode = 400;
    throw error;
  }

  const dateOnly = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    )
  );

  return prisma.$transaction(
    async (tx) => {
      const employee = await tx.employee.findFirst({
        where: {
          id: employeeId,
          companyId,
          ...(isAdmin ? {} : { branchId }),
        },
        select: {
          id: true,
          userId: true,
          companyId: true,
          branchId: true,
          shiftId: true,
          branch: {
            select: {
              timezone: true,
            },
          },
        },
      });

      if (!employee) {
        const error = new Error(
          "Employee not found in your authorized scope"
        );
        error.statusCode = 404;
        throw error;
      }

      if (!employee.shiftId) {
        const error = new Error("Employee must have an assigned shift");
        error.statusCode = 400;
        throw error;
      }

      if (!isAdmin) {
        if (employee.userId === actorUserId) {
          const error = new Error(
            "Managers cannot manually mark their own attendance"
          );
          error.statusCode = 403;
          throw error;
        }

        const company = await tx.company.findUnique({
          where: { id: companyId },
          select: {
            allowManagerManualAttendance: true,
          },
        });

        if (!company?.allowManagerManualAttendance) {
          const error = new Error(
            "Manager manual attendance permission is disabled"
          );
          error.statusCode = 403;
          throw error;
        }
      }

      // Prevent marking attendance for a future date using the branch timezone.
      const timeZone = employee.branch?.timezone || "Asia/Kolkata";

      const todayInBranch = new Date().toLocaleDateString("en-CA", {
        timeZone,
      });

      const todayDateOnly = new Date(`${todayInBranch}T00:00:00.000Z`);

      if (dateOnly > todayDateOnly) {
        const error = new Error(
          "Future attendance cannot be marked manually"
        );
        error.statusCode = 400;
        throw error;
      }

      await assertAttendancePeriodOpen({
        branchId: employee.branchId,
        attendanceDate: dateOnly,
        db: tx,
      });

      const existing = await tx.attendance.findUnique({
        where: {
          employeeId_attendanceDate: {
            employeeId,
            attendanceDate: dateOnly,
          },
        },
      });

      const oldStatus = existing?.status ?? null;

      let attendance;

      if (existing) {
        attendance = await tx.attendance.update({
          where: {
            id: existing.id,
          },
          data: {
            status,
            needsReview: false,
            reviewReason: null,
            remarks: `Manually marked: ${cleanReason}`,
          },
        });

        // Cancel pending confirmation prompts.
        await tx.attendanceConfirmation.updateMany({
          where: {
            attendanceId: existing.id,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
          },
        });
      } else {
        attendance = await tx.attendance.create({
          data: {
            employeeId,
            shiftId: employee.shiftId,
            attendanceDate: dateOnly,
            status,
            needsReview: false,
            reviewReason: null,
            remarks: `Manually marked: ${cleanReason}`,
          },
        });
      }

      // Audit every manual attendance change.
      await tx.attendanceAdjustment.create({
        data: {
          attendanceId: attendance.id,
          employeeId,
          requestedBy: actorUserId,
          approvedBy: actorUserId,
          oldStatus,
          newStatus: status,
          reason: cleanReason,
          status: "MANUAL_MARK",
        },
      });

      return {
        attendance,
        oldStatus,
        newStatus: status,
        markedBy: actorUserId,
      };
    },
    {
      isolationLevel: "Serializable",
    }
  );
};


/**
 * Return monthly attendance closure readiness for an authorized scope.
 * Admin scope is company-wide; Manager scope is their assigned branch.
 */
export const getAttendancePeriodStatus = async ({ companyId, branchId, month, year, isAdmin = false }) => {
  if (!companyId || (!isAdmin && !branchId)) {
    const error = new Error("Authorized company/branch scope is required");
    error.statusCode = 403;
    throw error;
  }
  const { start, end } = getAttendancePeriodBounds(month, year);
  const branches = await prisma.branch.findMany({
    where: { companyId, ...(isAdmin ? {} : { id: branchId }) },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  if (!branches.length) {
    const error = new Error("No branches found in your authorized scope");
    error.statusCode = 404;
    throw error;
  }

  const results = await Promise.all(branches.map(async (branch) => {
    const employeeScope = { companyId, branchId: branch.id };
    const [pendingReviews, totalEmployees, attendanceRows, closure] = await Promise.all([
      prisma.attendance.count({
        where: {
          attendanceDate: { gte: start, lt: end },
          needsReview: true,
          employee: { is: employeeScope },
        },
      }),
      prisma.employee.count({
        where: { ...employeeScope, OR: [{ dateOfJoining: null }, { dateOfJoining: { lt: end } }] },
      }),
      prisma.attendance.findMany({
        where: { attendanceDate: { gte: start, lt: end }, employee: { is: employeeScope } },
        select: { status: true },
      }),
      prisma.attendancePeriodClosure.findUnique({
        where: { branchId_month_year: { branchId: branch.id, month, year } },
      }),
    ]);
    return {
      branchId: branch.id,
      branchName: branch.name,
      finalized: Boolean(closure),
      finalizedAt: closure?.finalizedAt ?? null,
      finalizedBy: closure?.finalizedBy ?? null,
      pendingReviews,
      totalEmployees,
      totalPresent: attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.PRESENT).length,
      totalHalfDays: attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.HALF_DAY).length,
      totalAbsent: attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.ABSENT).length,
    };
  }));

  const finalizedBranches = results.filter((item) => item.finalized).length;
  return {
    month,
    year,
    scope: isAdmin ? "COMPANY" : "BRANCH",
    ready: results.every((item) => item.pendingReviews === 0),
    finalized: finalizedBranches === results.length,
    totalBranches: results.length,
    finalizedBranches,
    pendingReviews: results.reduce((sum, item) => sum + item.pendingReviews, 0),
    branches: results,
  };
};

/** Finalize a branch (Manager) or every company branch (Admin) atomically. */
export const finalizeAttendancePeriod = async ({ companyId, branchId, month, year, actorUserId, isAdmin = false }) => {
  if (!companyId || !actorUserId || (!isAdmin && !branchId)) {
    const error = new Error("Authorized company/branch scope and actor are required");
    error.statusCode = 403;
    throw error;
  }
  const { start, end } = getAttendancePeriodBounds(month, year);
  if (end > new Date()) {
    const error = new Error("A future attendance period cannot be finalized");
    error.statusCode = 400;
    throw error;
  }

  return prisma.$transaction(async (tx) => {
    const branches = await tx.branch.findMany({
      where: { companyId, ...(isAdmin ? {} : { id: branchId }) },
      select: { id: true, name: true },
    });
    if (!branches.length) {
      const error = new Error("No branches found in your authorized scope");
      error.statusCode = 404;
      throw error;
    }

    const readiness = [];
    for (const branch of branches) {
      const pendingReviews = await tx.attendance.count({
        where: {
          attendanceDate: { gte: start, lt: end },
          needsReview: true,
          employee: { is: { companyId, branchId: branch.id } },
        },
      });
      const existing = await tx.attendancePeriodClosure.findUnique({
        where: { branchId_month_year: { branchId: branch.id, month, year } },
      });
      readiness.push({ branchId: branch.id, branchName: branch.name, pendingReviews, alreadyFinalized: Boolean(existing) });
    }

    const blocked = readiness.filter((item) => item.pendingReviews > 0);
    if (blocked.length) {
      const error = new Error("Attendance cannot be finalized while pending reviews remain");
      error.statusCode = 409;
      error.details = { pendingBranches: blocked };
      throw error;
    }

    const existingClosures = readiness.filter((item) => item.alreadyFinalized);

if (existingClosures.length > 0) {
  const error = new Error(
    "Attendance period is already finalized for one or more branches. Company-wide finalization is blocked."
  );
  error.statusCode = 409;
  error.details = {
    finalizedBranches: existingClosures.map((branch) => ({
      branchId: branch.branchId,
      branchName: branch.branchName,
    })),
  };
  throw error;
}

    const created = [];
    for (const branch of branches) {
      const snapshot = await tx.employee.findMany({
        where: { companyId, branchId: branch.id, OR: [{ dateOfJoining: null }, { dateOfJoining: { lt: end } }] },
        select: { id: true },
      });
      const employeeIds = snapshot.map((employee) => employee.id);
      const attendanceRows = employeeIds.length ? await tx.attendance.findMany({
        where: { employeeId: { in: employeeIds }, attendanceDate: { gte: start, lt: end } },
        select: { status: true },
      }) : [];
      const totalPresent = attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.PRESENT).length;
      const totalHalfDays = attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.HALF_DAY).length;
      const totalAbsent = attendanceRows.filter((row) => row.status === ATTENDANCE_STATUS.ABSENT).length;
      if (!readiness.find((item) => item.branchId === branch.id).alreadyFinalized) {
        created.push(await tx.attendancePeriodClosure.create({
          data: {
            companyId,
            branchId: branch.id,
            month,
            year,
            finalizedBy: actorUserId,
            totalEmployees: snapshot.length,
            totalPresent,
            totalHalfDays,
            totalAbsent,
            totalReviews: 0,
          },
        }));
      }
    }
    return { month, year, finalizedBranches: created.length, closures: created };
  }, { isolationLevel: "Serializable" });
};
