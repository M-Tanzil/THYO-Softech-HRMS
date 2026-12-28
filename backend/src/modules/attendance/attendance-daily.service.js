import prisma from "../../config/prisma.js";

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

function getLocalTimeMinutes(date, timeZone = "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return Number(values.hour) * 60 + Number(values.minute);
}

function addCalendarDays(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function getShiftDateFromCheckIn(checkInAt, shift, timeZone) {
  const localDate = getLocalDateString(checkInAt, timeZone);
  const checkInMinutes = getLocalTimeMinutes(checkInAt, timeZone);
  const startMinutes = getShiftTimeMinutes(shift.startTime);
  const endMinutes = getShiftTimeMinutes(shift.endTime);
  const isOvernight = endMinutes <= startMinutes;

  // An after-midnight check-in before the overnight shift's end belongs
  // to the shift that started on the previous local calendar date.
  if (isOvernight && checkInMinutes < endMinutes) {
    return addCalendarDays(localDate, -1);
  }

  return localDate;
}

function validateDateString(dateString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new Error("Date must use YYYY-MM-DD format");
  }

  const date = new Date(`${dateString}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateString
  ) {
    throw new Error("Invalid calendar date");
  }

  return date;
}

function isWeeklyOff(shift, dateString) {
  const date = validateDateString(dateString);

  const days = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];

  const configuredDays = (shift.weeklyOffDays || []).map(
    (day) => day.toUpperCase()
  );

  return configuredDays.includes(days[date.getUTCDay()]);
}

async function isHoliday({ companyId, branchId, date }) {
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);

  const holiday = await prisma.holiday.findFirst({
    where: {
      companyId,
      status: "ACTIVE",
      holidayDate: {
        gte: date,
        lt: nextDate,
      },
      branches: {
        some: { branchId },
      },
    },
    select: { id: true },
  });

  return Boolean(holiday);
}

function getShiftTimeMinutes(dateTime) {
  if (typeof dateTime === "string") {
    const match = dateTime.match(
      /^(\d{2}):(\d{2})(?::(\d{2}))?$/
    );

    if (!match) {
      throw new Error(`Invalid shift time: ${dateTime}`);
    }

    return Number(match[1]) * 60 + Number(match[2]);
  }

  const date = new Date(dateTime);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid shift time value");
  }

  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

function hasApprovedLeave({ employeeId, date }) {
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);

  return prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: "APPROVED",
      startDate: { lt: nextDate },
      endDate: { gte: date },
    },
    select: { id: true },
  });
}

function isShiftFinished(shift, dateString, timeZone, now) {
  const [year, month, day] = dateString.split("-").map(Number);

  const endMinutes = getShiftTimeMinutes(shift.endTime);
  const endHour = Math.floor(endMinutes / 60);
  const endMinute = endMinutes % 60;

  const targetLocal = new Date(
    Date.UTC(year, month - 1, day, endHour, endMinute)
  );

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  let shiftEndUtc = targetLocal.getTime();

  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(shiftEndUtc)).map(
        ({ type, value }) => [type, value]
      )
    );

    const displayedUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute)
    );

    shiftEndUtc += targetLocal.getTime() - displayedUtc;
  }

  const startMinutes = getShiftTimeMinutes(shift.startTime);

  if (endMinutes <= startMinutes) {
    shiftEndUtc += 24 * 60 * 60 * 1000;
  }

  return now.getTime() >= shiftEndUtc;
}

/**
 * Generate WEEK_OFF and HOLIDAY attendance records.
 */
export async function generateNonWorkingAttendance(
  dateString,
  { dryRun = false } = {}
) {
  if (dateString !== undefined) {
    validateDateString(dateString);
  }

  const runAt = new Date();

  const employees = await prisma.employee.findMany({
    where: {
      shiftId: { not: null },
    },
    include: {
      branch: true,
      shift: true,
    },
  });

  const results = {
    dryRun,
    created: 0,
    wouldCreate: 0,
    skippedExisting: 0,
    skippedWorkingDay: 0,
    skippedMissingAssignment: 0,
    skippedInactiveShift: 0,
    errors: [],
  };

  for (const employee of employees) {
    try {
      if (!employee.branch || !employee.shift) {
        results.skippedMissingAssignment++;
        continue;
      }

      if (employee.shift.status !== "ACTIVE") {
        results.skippedInactiveShift++;
        continue;
      }

      const timeZone =
        employee.branch.timezone || "Asia/Kolkata";

      const localDate =
        dateString ?? getLocalDateString(runAt, timeZone);

      const attendanceDate = validateDateString(localDate);

      const existing = await prisma.attendance.findUnique({
        where: {
          employeeId_attendanceDate: {
            employeeId: employee.id,
            attendanceDate,
          },
        },
        select: { id: true },
      });

      if (existing) {
        results.skippedExisting++;
        continue;
      }

      let status = null;

      if (
        await isHoliday({
          companyId: employee.companyId,
          branchId: employee.branchId,
          date: attendanceDate,
        })
      ) {
        status = "HOLIDAY";
      } else if (isWeeklyOff(employee.shift, localDate)) {
        status = "WEEK_OFF";
      }

      if (!status) {
        results.skippedWorkingDay++;
        continue;
      }

      if (dryRun) {
        results.wouldCreate++;
        continue;
      }

      try {
        await prisma.attendance.create({
          data: {
            employeeId: employee.id,
            shiftId: employee.shift.id,
            attendanceDate,
            status,
            workingHours: 0,
            regularHours: Number(
              employee.shift.regularHours ?? 0
            ),
            remarks: "Generated automatically",
          },
        });

        results.created++;
      } catch (error) {
        if (error.code === "P2002") {
          results.skippedExisting++;
          continue;
        }

        throw error;
      }
    } catch (error) {
      results.errors.push({
        employeeId: employee.id,
        message: error.message,
      });
    }
  }

  return results;
}

export async function generateAbsentAttendance(
  dateString,
  { dryRun = true } = {}
) {
  if (dateString !== undefined) {
    validateDateString(dateString);
  }

  const now = new Date();

  const employees = await prisma.employee.findMany({
    where: { shiftId: { not: null } },
    include: {
      branch: true,
      shift: true,
    },
  });

  const results = {
    dryRun,
    created: 0,
    wouldCreate: 0,
    skippedExisting: 0,
    skippedNonWorkingDay: 0,
    skippedShiftNotFinished: 0,
    skippedApprovedLeave: 0,
    skippedMissingAssignment: 0,
    skippedInactiveShift: 0,
    errors: [],
  };

  for (const employee of employees) {
    try {
      if (!employee.branch || !employee.shift) {
        results.skippedMissingAssignment++;
        continue;
      }

      if (employee.shift.status !== "ACTIVE") {
        results.skippedInactiveShift++;
        continue;
      }

      const timeZone =
        employee.branch.timezone || "Asia/Kolkata";

      const localDate =
        dateString ?? getLocalDateString(now, timeZone);

      const attendanceDate = validateDateString(localDate);

      const existing = await prisma.attendance.findUnique({
        where: {
          employeeId_attendanceDate: {
            employeeId: employee.id,
            attendanceDate,
          },
        },
        select: { id: true },
      });

      if (existing) {
        results.skippedExisting++;
        continue;
      }

      if (
        await isHoliday({
          companyId: employee.companyId,
          branchId: employee.branchId,
          date: attendanceDate,
        }) ||
        isWeeklyOff(employee.shift, localDate)
      ) {
        results.skippedNonWorkingDay++;
        continue;
      }

      if (
        !isShiftFinished(
          employee.shift,
          localDate,
          timeZone,
          now
        )
      ) {
        results.skippedShiftNotFinished++;
        continue;
      }

      const approvedLeave = await hasApprovedLeave({
        employeeId: employee.id,
        date: attendanceDate,
      });

      if (approvedLeave) {
        results.skippedApprovedLeave++;
        continue;
      }

      if (dryRun) {
        results.wouldCreate++;
        continue;
      }

      try {
        await prisma.attendance.create({
          data: {
            employeeId: employee.id,
            shiftId: employee.shift.id,
            attendanceDate,
            status: "ABSENT",
            workingHours: 0,
            regularHours: Number(
              employee.shift.regularHours ?? 0
            ),
            remarks: "Marked absent automatically",
          },
        });

        results.created++;
      } catch (error) {
        if (error.code === "P2002") {
          results.skippedExisting++;
          continue;
        }

        throw error;
      }
    } catch (error) {
      results.errors.push({
        employeeId: employee.id,
        message: error.message,
      });
    }
  }

  return results;
}

/**
 * Flag attendance records where an employee has not checked out
 * even though their assigned shift has finished.
 *
 * Checks the last 30 days, including historical attendance.
 * Does not create a checkout event or calculate working hours.
 */
export async function flagMissedCheckoutAttendance({
  dryRun = true,
} = {}) {
  const now = new Date();

  const lookbackStart = new Date(now);
  lookbackStart.setUTCDate(lookbackStart.getUTCDate() - 30);
  lookbackStart.setUTCHours(0, 0, 0, 0);

  const lookaheadEnd = new Date(now);
  lookaheadEnd.setUTCDate(lookaheadEnd.getUTCDate() + 1);
  lookaheadEnd.setUTCHours(0, 0, 0, 0);

  const attendanceRecords = await prisma.attendance.findMany({
    where: {
      attendanceDate: {
        gte: lookbackStart,
        lte: lookaheadEnd,
      },
    },
    include: {
      employee: {
        include: {
          branch: true,
        },
      },
      shift: true,
      logs: {
        orderBy: {
          eventTime: "desc",
        },
        take: 1,
      },
    },
    orderBy: {
      attendanceDate: "desc",
    },
  });

  const results = {
    dryRun,
    checked: 0,
    flagged: 0,
    wouldFlag: 0,
    skipped: 0,
    errors: [],
  };

  for (const attendance of attendanceRecords) {
    try {
      results.checked++;

      const employee = attendance.employee;
      const shift = attendance.shift;
      const latestLog = attendance.logs[0];

      if (!employee?.branch || !shift || !latestLog) {
        results.skipped++;
        continue;
      }

      const timeZone =
        employee.branch.timezone || "Asia/Kolkata";

      const localToday = getLocalDateString(now, timeZone);

      const attendanceDateString =
        attendance.attendanceDate.toISOString().slice(0, 10);

      if (attendanceDateString > localToday) {
        results.skipped++;
        continue;
      }

      if (latestLog.eventType !== "CHECK_IN") {
        results.skipped++;
        continue;
      }

      if (
        attendance.status === "INCOMPLETE" ||
        attendance.needsReview
      ) {
        results.skipped++;
        continue;
      }

      // Anchor the shift to the check-in's local date. For an overnight
      // shift, an after-midnight check-in belongs to the previous date.
      const shiftDateString = getShiftDateFromCheckIn(
        latestLog.eventTime,
        shift,
        timeZone
      );

      const shiftFinished = isShiftFinished(
        shift,
        shiftDateString,
        timeZone,
        now
      );

      if (!shiftFinished) {
        results.skipped++;
        continue;
      }

      console.log("[Missed Checkout Debug]", {
        employeeCode: employee.employeeCode,
        attendanceDate: attendanceDateString,
        shiftDate: shiftDateString,
        checkInAt: latestLog.eventTime,
        latestEvent: latestLog.eventType,
        shiftFinished,
        timeZone,
      });

      if (dryRun) {
        results.wouldFlag++;
        continue;
      }

      const updateResult = await prisma.$transaction(
        async (tx) => {
          const latestLogInTransaction =
            await tx.attendanceLog.findFirst({
              where: {
                attendanceId: attendance.id,
              },
              orderBy: {
                eventTime: "desc",
              },
              select: {
                eventType: true,
              },
            });

          if (latestLogInTransaction?.eventType !== "CHECK_IN") {
            return false;
          }

          const update = await tx.attendance.updateMany({
            where: {
              id: attendance.id,
              status: {
                not: "INCOMPLETE",
              },
              needsReview: false,
            },
            data: {
              status: "INCOMPLETE",
              needsReview: true,
              reviewReason: "MISSED_CHECKOUT",
              remarks:
                "Checkout missing after scheduled shift end",
            },
          });

          return update.count === 1;
        },
        {
          isolationLevel: "Serializable",
        }
      );

      if (updateResult) {
        results.flagged++;

        console.log("[Missed Checkout Flagged]", {
          employeeCode: employee.employeeCode,
          attendanceDate: attendanceDateString,
          shiftDate: shiftDateString,
          attendanceId: attendance.id,
        });
      } else {
        results.skipped++;
      }
    } catch (error) {
      results.errors.push({
        attendanceId: attendance.id,
        employeeId: attendance.employeeId,
        message: error.message,
      });

      console.error(
        "[Missed Checkout Error]",
        attendance.id,
        error
      );
    }
  }

  return results;
}
