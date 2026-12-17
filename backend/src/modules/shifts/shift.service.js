import prisma from "../../config/prisma.js";
import { SHIFT_STATUS } from "./shift.constants.js";

const convertTimeStringToDate = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0));
};

const convertDateToTimeString = (date) => {
  if (!date) return null;
  return date.toISOString().substring(11, 16);
};

const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const calculateRegularHours = (startTime, endTime) => {
  const shiftMinutes =
    timeToMinutes(endTime) - timeToMinutes(startTime);

  return Number((shiftMinutes / 60).toFixed(2));
};

const validateTimeRange = (startTime, endTime) => {
  const start = convertTimeStringToDate(startTime);
  const end = convertTimeStringToDate(endTime);

  if (end <= start) {
    throw new Error("End time must be later than start time for this shift");
  }
};

const formatShift = (shift) => ({
  ...shift,
  startTime: convertDateToTimeString(shift.startTime),
  endTime: convertDateToTimeString(shift.endTime),
  lunchStartTime: convertDateToTimeString(shift.lunchStartTime),
  lunchEndTime: convertDateToTimeString(shift.lunchEndTime),
});

// Verify that the requested shift belongs to the user's permitted scope.
const findShiftInScope = async (shiftId, scope) => {
  if (!scope?.companyId) {
    const error = new Error("Company context is required");
    error.statusCode = 403;
    throw error;
  }

  const shift = await prisma.shift.findFirst({
    where: {
      id: shiftId,
      companyId: scope.companyId,
      ...(scope.branchId ? { branchId: scope.branchId } : {}),
    },
  });

  if (!shift) {
    const error = new Error("Shift not found or access denied");
    error.statusCode = 404;
    throw error;
  }

  return shift;
};

// Create a shift. Lunch is configured as a duration, not a time window.
export const createShift = async (data) => {
  const {
    companyId,
    branchId,
    name,
    startTime,
    endTime,
    lunchDurationMinutes = 60,
    graceMinutes,
    weeklyOffDays,
    status,
  } = data;

  if (!companyId || !branchId) {
    const error = new Error("Company and branch are required");
    error.statusCode = 400;
    throw error;
  }

  const branch = await prisma.branch.findFirst({
    where: { id: branchId, companyId },
  });

  if (!branch) {
    const error = new Error("Branch not found in your company");
    error.statusCode = 404;
    throw error;
  }

  validateTimeRange(startTime, endTime);

  const regularHours = calculateRegularHours(startTime, endTime);

  const existingShift = await prisma.shift.findFirst({
    where: { companyId, branchId, name },
  });

  if (existingShift) {
    throw new Error("A shift with this name already exists for this branch");
  }

  const shift = await prisma.shift.create({
    data: {
      companyId,
      branchId,
      name,
      startTime: convertTimeStringToDate(startTime),
      endTime: convertTimeStringToDate(endTime),
      lunchDurationMinutes,
      // Legacy columns are retained for database compatibility.
      // They are no longer used to determine when an employee can take lunch.
      lunchStartTime: null,
      lunchEndTime: null,
      graceMinutes,
      regularHours,
      weeklyOffDays,
      status,
    },
  });

  return formatShift(shift);
};

// Get shifts within the permitted company and branch scope.
export const getShifts = async ({
  companyId,
  branchId,
  status,
  employeeId,
}) => {
  if (!companyId) {
    const error = new Error("Company context is required");
    error.statusCode = 403;
    throw error;
  }

  let employeeShiftId;

  if (employeeId) {
    const employee = await prisma.employee.findFirst({
      where: {
        id: employeeId,
        companyId,
        ...(branchId ? { branchId } : {}),
      },
      select: { shiftId: true },
    });

    employeeShiftId = employee?.shiftId;

    if (!employeeShiftId) return [];
  }

  const shifts = await prisma.shift.findMany({
    where: {
      companyId,
      ...(branchId ? { branchId } : {}),
      ...(status ? { status } : {}),
      ...(employeeId ? { id: employeeShiftId } : {}),
    },
    orderBy: { name: "asc" },
  });

  return shifts.map(formatShift);
};

export const getShiftById = async (shiftId, scope) => {
  const shift = await findShiftInScope(shiftId, scope);
  return formatShift(shift);
};

// Update a shift. Existing lunch duration is preserved unless explicitly changed.
export const updateShift = async (shiftId, data, scope) => {
  const existingShift = await findShiftInScope(shiftId, scope);

  if (
    data.status === SHIFT_STATUS.INACTIVE &&
    existingShift.status === SHIFT_STATUS.ACTIVE
  ) {
    const assignedEmployees = await prisma.employee.count({
      where: { shiftId: existingShift.id },
    });

    if (assignedEmployees > 0) {
      const error = new Error(
        "Cannot deactivate this shift while employees are assigned. Reassign or unassign them first."
      );
      error.statusCode = 409;
      throw error;
    }
  }

  if (data.name !== undefined) {
    const duplicateShift = await prisma.shift.findFirst({
      where: {
        companyId: existingShift.companyId,
        branchId: existingShift.branchId,
        name: data.name,
        NOT: { id: existingShift.id },
      },
    });

    if (duplicateShift) {
      const error = new Error(
        "A shift with this name already exists for this branch"
      );
      error.statusCode = 409;
      throw error;
    }
  }

  const startTime =
    data.startTime ?? convertDateToTimeString(existingShift.startTime);

  const endTime =
    data.endTime ?? convertDateToTimeString(existingShift.endTime);

  validateTimeRange(startTime, endTime);

  const regularHours = calculateRegularHours(startTime, endTime);

  const shift = await prisma.shift.update({
    where: { id: existingShift.id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.startTime !== undefined && {
        startTime: convertTimeStringToDate(data.startTime),
      }),
      ...(data.endTime !== undefined && {
        endTime: convertTimeStringToDate(data.endTime),
      }),
      ...(data.lunchDurationMinutes !== undefined && {
        lunchDurationMinutes: data.lunchDurationMinutes,
      }),
      ...(data.graceMinutes !== undefined && {
        graceMinutes: data.graceMinutes,
      }),
      regularHours,
      ...(data.weeklyOffDays !== undefined && {
        weeklyOffDays: data.weeklyOffDays,
      }),
      ...(data.status !== undefined && { status: data.status }),
    },
  });

  return formatShift(shift);
};

// Delete a shift.
export const deleteShift = async (shiftId, scope) => {
  const existingShift = await findShiftInScope(shiftId, scope);

  const employeeCount = await prisma.employee.count({
    where: { shiftId: existingShift.id },
  });

  if (employeeCount > 0) {
    throw new Error(
      "Cannot delete a shift assigned to employees. Set it inactive instead."
    );
  }

  const attendanceCount = await prisma.attendance.count({
    where: { shiftId: existingShift.id },
  });

  if (attendanceCount > 0) {
    throw new Error(
      "Cannot delete a shift already used in attendance records. Set it inactive instead."
    );
  }

  await prisma.shift.delete({
    where: { id: existingShift.id },
  });

  return { id: existingShift.id };
};

// Get employees available for shift assignment within the permitted scope.
export const getEmployeesForShiftAssignment = async (scope) => {
  if (!scope?.companyId) {
    const error = new Error("Company context is required");
    error.statusCode = 403;
    throw error;
  }

  if (!scope.branchId && !scope.isAdmin) {
    const error = new Error("Branch context is required");
    error.statusCode = 403;
    throw error;
  }

  const employees = await prisma.employee.findMany({
    where: {
      companyId: scope.companyId,
      ...(scope.branchId ? { branchId: scope.branchId } : {}),
    },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      branchId: true,
      shiftId: true,
      shift: true,
    },
    orderBy: { firstName: "asc" },
  });

  return employees.map((employee) => ({
    ...employee,
    shift: employee.shift ? formatShift(employee.shift) : null,
  }));
};

// Assign, change, or remove an employee's shift.
export const assignEmployeeShift = async (employeeId, shiftId, scope) => {
  if (!scope?.companyId) {
    const error = new Error("Company context is required");
    error.statusCode = 403;
    throw error;
  }

  if (!scope.branchId && !scope.isAdmin) {
    const error = new Error("Branch context is required");
    error.statusCode = 403;
    throw error;
  }

  const employee = await prisma.employee.findFirst({
    where: {
      id: employeeId,
      companyId: scope.companyId,
      ...(scope.branchId ? { branchId: scope.branchId } : {}),
    },
    select: {
      id: true,
      branchId: true,
    },
  });

  if (!employee) {
    const error = new Error("Employee not found or access denied");
    error.statusCode = 404;
    throw error;
  }

  if (shiftId !== null) {
    const shift = await prisma.shift.findFirst({
      where: {
        id: shiftId,
        companyId: scope.companyId,
        branchId: employee.branchId,
      },
    });

    if (!shift) {
      const error = new Error(
        "Shift must belong to the employee's branch and company"
      );
      error.statusCode = 400;
      throw error;
    }

    if (shift.status !== SHIFT_STATUS.ACTIVE) {
      const error = new Error("Cannot assign an inactive shift");
      error.statusCode = 400;
      throw error;
    }
  }

  return prisma.employee.update({
    where: { id: employee.id },
    data: { shiftId },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      branchId: true,
      shiftId: true,
      shift: true,
    },
  });
};
