
import prisma from "../../config/prisma.js";

import {
  createShift,
  getShifts,
  getShiftById,
  updateShift,
  deleteShift,
  getEmployeesForShiftAssignment,
  assignEmployeeShift,
} from "./shift.service.js";

import {
  createShiftSchema,
  updateShiftSchema,
  shiftQuerySchema,
  shiftAssignmentSchema,
} from "./shift.validator.js";

const getUserScope = (req) => {
  const isAdmin = req.user.roles.includes("ADMIN");
  const isManager = req.user.roles.includes("MANAGER");

  return {
    companyId: req.user.companyId,
    branchId: isAdmin ? undefined : req.user.branchId,
    isAdmin,
    isManager,
  };
};

const handleError = (res, error, defaultMessage) => {
  console.error(defaultMessage, error);

  return res.status(error.statusCode || 400).json({
    success: false,
    message: error.message || defaultMessage,
  });
};

export const createShiftController = async (req, res) => {
  try {
    const data = createShiftSchema.parse(req.body);
    const isAdmin = req.user.roles.includes("ADMIN");

    const companyId = req.user.companyId;
    const branchId = isAdmin ? data.branchId : req.user.branchId;

    if (!companyId || !branchId) {
      return res.status(403).json({
        success: false,
        message: "Valid company and branch context is required",
      });
    }

    const shift = await createShift({
      ...data,
      companyId,
      branchId,
    });

    return res.status(201).json({
      success: true,
      message: "Shift created successfully",
      data: shift,
    });
  } catch (error) {
    return handleError(res, error, "Failed to create shift");
  }
};

export const getShiftsController = async (req, res) => {
  try {
    const query = shiftQuerySchema.parse(req.query);
    const scope = getUserScope(req);

    if (query.companyId && query.companyId !== scope.companyId) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another company's shifts",
      });
    }

    if (
      query.branchId &&
      scope.branchId &&
      query.branchId !== scope.branchId
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another branch's shifts",
      });
    }

    const isEmployee =
      !req.user.roles.includes("ADMIN") &&
      !req.user.roles.includes("MANAGER");

    const shifts = await getShifts({
      ...query,
      companyId: scope.companyId,
      branchId: scope.branchId ?? query.branchId,
      employeeId: isEmployee ? req.user.employeeId : undefined,
    });

    return res.status(200).json({
      success: true,
      data: shifts,
    });
  } catch (error) {
    return handleError(res, error, "Failed to fetch shifts");
  }
};

export const getAvailableShiftsController = async (req, res) => {
  try {
    const scope = getUserScope(req);

    if (!scope.companyId || (!scope.isAdmin && !scope.branchId)) {
      return res.status(403).json({
        success: false,
        message: "Valid company and branch context is required",
      });
    }

    const shifts = await getShifts({
      companyId: scope.companyId,
      branchId: scope.branchId,
      status: "ACTIVE",
    });

    return res.status(200).json({
      success: true,
      data: shifts,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to fetch available shifts"
    );
  }
};


export const getMyShiftController = async (req, res) => {
  try {
    const employeeId = req.user.employeeId;

    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: "Employee context is required",
      });
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        shift: true,
      },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee record not found",
      });
    }

    if (!employee.shift) {
      return res.status(404).json({
        success: false,
        message: "No shift is currently assigned to you",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      data: employee.shift,
    });
  } catch (error) {
    return handleError(res, error, "Failed to fetch your assigned shift");
  }
};

export const getShiftByIdController = async (req, res) => {
  try {
    const scope = getUserScope(req);
    const shift = await getShiftById(req.params.id, scope);

    if (
      !req.user.roles.includes("ADMIN") &&
      !req.user.roles.includes("MANAGER")
    ) {
      const employee = await prisma.employee.findUnique({
        where: { userId: req.user.id },
        select: { shiftId: true },
      });

      if (!employee || employee.shiftId !== shift.id) {
        return res.status(403).json({
          success: false,
          message: "You can only view your assigned shift",
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: shift,
    });
  } catch (error) {
    return handleError(res, error, "Shift not found");
  }
};

export const updateShiftController = async (req, res) => {
  try {
    const data = updateShiftSchema.parse(req.body);
    const scope = getUserScope(req);

    const shift = await updateShift(req.params.id, data, scope);

    return res.status(200).json({
      success: true,
      message: "Shift updated successfully",
      data: shift,
    });
  } catch (error) {
    return handleError(res, error, "Failed to update shift");
  }
};

export const deleteShiftController = async (req, res) => {
  try {
    const scope = getUserScope(req);
    const result = await deleteShift(req.params.id, scope);

    return res.status(200).json({
      success: true,
      message: "Shift deleted successfully",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Failed to delete shift");
  }
};

// Get employees available for shift assignment.
export const getEmployeesForShiftAssignmentController = async (req, res) => {
  try {
    const scope = getUserScope(req);

    const employees = await getEmployeesForShiftAssignment(scope);

    return res.status(200).json({
      success: true,
      data: employees,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to fetch employees for shift assignment"
    );
  }
};

// Assign, change, or remove an employee's shift.
export const assignEmployeeShiftController = async (req, res) => {
  try {
    const { shiftId } = shiftAssignmentSchema.parse(req.body);
    const scope = getUserScope(req);

    const employee = await assignEmployeeShift(
      req.params.employeeId,
      shiftId,
      scope
    );

    return res.status(200).json({
      success: true,
      message:
        shiftId === null
          ? "Employee shift assignment removed successfully"
          : "Employee shift assigned successfully",
      data: employee,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to update employee shift assignment"
    );
  }
};
