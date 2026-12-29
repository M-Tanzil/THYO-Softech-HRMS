import prisma from "../../config/prisma.js";
import {
  getPendingAttendanceConfirmation,
  getNextAttendanceConfirmation,
  respondToAttendanceConfirmation,
} from "./attendance-confirmation.service.js";
import {
  generateMonthlyAttendanceWorkbook,
  generateEmployeeAttendanceWorkbook,
} from "./attendance-export.service.js";
import {
  checkIn,
  checkOut,
  getAttendanceHistory,
  getScopedAttendanceHistory,
  getTeamAttendanceAnalytics,
  getAttendanceReviewQueue,
  resolveAttendanceReview,
  getAttendancePeriodStatus,
  finalizeAttendancePeriod,
  manuallyMarkAttendance,
} from "./attendance.service.js";

import {
  checkInSchema,
  checkOutSchema,
  attendanceQuerySchema,
  manualAttendanceSchema,
} from "./attendance.validator.js";

import {
  attendanceReviewQueueSchema,
  resolveAttendanceReviewSchema,
} from "./attendance-review.validator.js";

// Always resolve the employee linked to the authenticated user.
const getAuthenticatedEmployeeId = async (req) => {
  if (!req.user?.id) {
    const error = new Error("Authentication required");
    error.statusCode = 401;
    throw error;
  }

  const employee = await prisma.employee.findFirst({
  where: {
    userId: req.user.id,
    companyId: req.user.companyId,
  },
  select: { id: true },
});

  if (!employee) {
    const error = new Error("No employee profile is linked to this user");
    error.statusCode = 403;
    throw error;
  }

  return employee.id;
};

const handleError = (res, error, fallbackMessage) => {
  console.error(fallbackMessage, error);

  const statusCode =
    error.statusCode ||
    (error.name === "ZodError" ? 400 : 500);

  return res.status(statusCode).json({
    success: false,
    message: error.message || fallbackMessage,
    ...(error.name === "ZodError" ? { errors: error.issues } : {}),
  });
};

export const checkInController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    // Server-provided employeeId overrides anything sent by the client.
    const data = checkInSchema.parse({
      ...req.body,
      employeeId,
    });

    const result = await checkIn({
      ...data,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance check-in successful",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Check-in failed");
  }
};

export const checkOutController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const data = checkOutSchema.parse({
      ...req.body,
      employeeId,
    });

    const result = await checkOut({
      ...data,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance check-out successful",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Check-out failed");
  }
};

export const attendanceHistoryController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const filters = attendanceQuerySchema.parse(req.query);

    // Ignore any employeeId supplied in the query string.
    const result = await getAttendanceHistory({
      ...filters,
      employeeId,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance history retrieved successfully",
      data: result.records,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve attendance history"
    );
  }
};

/**
 * ADMIN: company attendance
 * MANAGER: own branch attendance
 */
export const teamAttendanceHistoryController = async (req, res) => {
  try {
    const isAdmin = req.user.roles.includes("ADMIN");
    const isManager = req.user.roles.includes("MANAGER");

    if (!isAdmin && !isManager) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view team attendance",
      });
    }

    if (!req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: "Your account has no company access scope",
      });
    }

    if (isManager && !req.user.branchId) {
      return res.status(403).json({
        success: false,
        message: "Your account has no assigned branch",
      });
    }

    const filters = attendanceQuerySchema.parse(req.query);

    const result = await getScopedAttendanceHistory({
      ...filters,
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      // Managers review employee records only, never their own attendance.
      excludeUserId: isManager ? req.user.id : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Team attendance retrieved successfully",
      data: result.records,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve team attendance"
    );
  }
};
export const teamAttendanceAnalyticsController = async (req, res) => {
  try {
    const isAdmin = req.user.roles.includes("ADMIN");
    const isManager = req.user.roles.includes("MANAGER");

    if (!isAdmin && !isManager) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view team attendance analytics",
      });
    }

    if (!req.user.companyId) {
      return res.status(403).json({
        success: false,
        message: "Your account has no company access scope",
      });
    }

    if (isManager && !req.user.branchId) {
      return res.status(403).json({
        success: false,
        message: "Your account has no assigned branch",
      });
    }

    const employeeCode =
      typeof req.query.employeeCode === "string"
        ? req.query.employeeCode.trim()
        : undefined;

    const employeeStatus =
      req.query.employeeStatus === "ACTIVE" ? "ACTIVE" : "ALL";

    const result = await getTeamAttendanceAnalytics({
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      employeeCode,
      employeeStatus,
    });

    return res.status(200).json({
      success: true,
      message: "Team attendance analytics retrieved successfully",
      data: result,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve team attendance analytics"
    );
  }
};

/**
 * ADMIN: review queue across the company.
 * MANAGER: review queue limited to their assigned branch.
 */
export const attendanceReviewQueueController = async (req, res) => {
  try {
    const roles = req.user?.roles || [];
    const isAdmin = roles.includes("ADMIN");
    const isManager = roles.includes("MANAGER");

    if (!isAdmin && !isManager) {
      return res.status(403).json({
        success: false,
        message: "Only Admins and Managers can access attendance reviews",
      });
    }

    if (!req.user?.companyId || (!isAdmin && !req.user?.branchId)) {
      return res.status(403).json({
        success: false,
        message: "Your account has no authorized company/branch scope",
      });
    }

    const filters = attendanceReviewQueueSchema.parse(req.query);
    const result = await getAttendanceReviewQueue({
      ...filters,
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      // Apply self-exclusion at the database query level for Managers.
      excludeUserId: isManager && !isAdmin ? req.user.id : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance review queue retrieved successfully",
      data: result.records,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleError(res, error, "Failed to retrieve attendance review queue");
  }
};

/**
 * Resolve an automatic review. Managers are restricted to their branch and
 * cannot review their own attendance. Admins can review any branch.
 */
export const resolveAttendanceReviewController = async (req, res) => {
  try {
    const roles = req.user?.roles || [];
    const isAdmin = roles.includes("ADMIN");
    const isManager = roles.includes("MANAGER");

    if (!isAdmin && !isManager) {
      return res.status(403).json({
        success: false,
        message: "Only Admins and Managers can resolve attendance reviews",
      });
    }

    if (!req.user?.companyId || (!isAdmin && !req.user?.branchId)) {
      return res.status(403).json({
        success: false,
        message: "Your account has no authorized company/branch scope",
      });
    }

    const data = resolveAttendanceReviewSchema.parse(req.body);
    const result = await resolveAttendanceReview({
      ...data,
      attendanceId: req.params.attendanceId,
      actorUserId: req.user.id,
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      isAdmin,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance review resolved successfully",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Failed to resolve attendance review");
  }
};

// Get the authenticated employee's pending activity confirmation.
export const pendingAttendanceConfirmationController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const result = await getPendingAttendanceConfirmation(employeeId);

    return res.status(200).json({
      success: true,
      message: "Pending attendance confirmation retrieved successfully",
      data: result,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve pending attendance confirmation"
    );
  }
};
// Get the authenticated employee's next upcoming activity confirmation.
export const nextAttendanceConfirmationController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const result = await getNextAttendanceConfirmation(employeeId);

    return res.status(200).json({
      success: true,
      message: "Next attendance confirmation retrieved successfully",
      data: result,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve next attendance confirmation"
    );
  }
};

// Respond to an activity confirmation.
export const respondToAttendanceConfirmationController = async (req, res) => {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);
    const { confirmationId } = req.params;
    const { response } = req.body;

    const allowedResponses = ["WORKING", "NOT_WORKING"];

    if (!allowedResponses.includes(response)) {
      return res.status(400).json({
        success: false,
        message: "Response must be WORKING or NOT_WORKING",
      });
    }

    const result = await respondToAttendanceConfirmation({
      confirmationId,
      employeeId,
      response,
    });

    return res.status(200).json({
      success: true,
      message: "Attendance confirmation response recorded successfully",
      data: result,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to submit attendance confirmation response"
    );
  }
};

// Admin-only company-wide attendance confirmation settings.
export const getAttendanceConfirmationSettingsController = async (req, res) => {
  try {
    if (!req.user?.companyId) {
      const error = new Error("Company access scope is missing");
      error.statusCode = 403;
      throw error;
    }
    const company = await prisma.company.findUnique({
      where: { id: req.user.companyId },
      select: { attendanceConfirmationIntervalMinutes: true, attendanceConfirmationResponseWindowMinutes: true },
    });
    if (!company) {
      const error = new Error("Company not found");
      error.statusCode = 404;
      throw error;
    }
    return res.json({ success: true, data: { ...company, maxMissedConfirmations: 2 } });
  } catch (error) {
    return handleError(res, error, "Failed to load attendance settings");
  }
};

export const updateAttendanceConfirmationSettingsController = async (req, res) => {
  try {
    if (!req.user?.companyId) {
      const error = new Error("Company access scope is missing");
      error.statusCode = 403;
      throw error;
    }
    const interval = Number(req.body.intervalMinutes);
    const responseWindow = Number(req.body.responseWindowMinutes);
    if (!Number.isInteger(interval) || interval < 5 || interval > 240 || !Number.isInteger(responseWindow) || responseWindow < 1 || responseWindow > 30 || responseWindow >= interval) {
      const error = new Error("Interval must be 5-240 minutes; response window must be 1-30 minutes and shorter than the interval");
      error.statusCode = 400;
      throw error;
    }
    const data = await prisma.company.update({
      where: { id: req.user.companyId },
      data: { attendanceConfirmationIntervalMinutes: interval, attendanceConfirmationResponseWindowMinutes: responseWindow },
      select: { attendanceConfirmationIntervalMinutes: true, attendanceConfirmationResponseWindowMinutes: true },
    });
    return res.json({ success: true, message: "Attendance confirmation settings updated", data: { ...data, maxMissedConfirmations: 2 } });
  } catch (error) {
    return handleError(res, error, "Failed to update attendance settings");
  }
};

const sendAttendanceExcel = (res, buffer, filename) => {
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${filename}"`
  );

  return res.status(200).send(buffer);
};

const getAttendanceExportScope = (req) => {
  const roles = req.user?.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("MANAGER");

  if (!isAdmin && !isManager) {
    const error = new Error("Only Admins and Managers can export attendance");
    error.statusCode = 403;
    throw error;
  }

  if (!req.user?.companyId || (isManager && !req.user?.branchId)) {
    const error = new Error("Your company or branch access scope is missing");
    error.statusCode = 403;
    throw error;
  }

  return {
    companyId: req.user.companyId,
    branchId: isAdmin ? undefined : req.user.branchId,
  };
};

const getExportPeriod = (query) => ({
  month: Number(query.month),
  year: Number(query.year),
});

export const exportMonthlyAttendanceController = async (req, res) => {
  try {
    const scope = getAttendanceExportScope(req);
    const { month, year } = getExportPeriod(req.query);

    const buffer = await generateMonthlyAttendanceWorkbook({
      ...scope,
      month,
      year,
    });

    const filename = `attendance-${year}-${String(month).padStart(2, "0")}.xlsx`;

    return sendAttendanceExcel(res, buffer, filename);
  } catch (error) {
    return handleError(res, error, "Failed to export monthly attendance");
  }
};

export const exportEmployeeAttendanceController = async (req, res) => {
  try {
    const scope = getAttendanceExportScope(req);
    const { month, year } = getExportPeriod(req.query);

    const buffer = await generateEmployeeAttendanceWorkbook({
      ...scope,
      employeeId: req.params.employeeId,
      month,
      year,
    });

    const filename =
      `employee-attendance-${year}-${String(month).padStart(2, "0")}.xlsx`;

    return sendAttendanceExcel(res, buffer, filename);
  } catch (error) {
    return handleError(res, error, "Failed to export employee attendance");
  }
};


const parseAttendancePeriodQuery = (source) => {
  const month = Number(source.month);
  const year = Number(source.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(year) || year < 2000 || year > 9999) {
    const error = new Error("Valid month and year are required");
    error.statusCode = 400;
    throw error;
  }
  return { month, year };
};

export const attendancePeriodStatusController = async (req, res) => {
  try {
    const roles = req.user?.roles || [];
    const isAdmin = roles.includes("ADMIN");
    const isManager = roles.includes("MANAGER");
    if (!isAdmin && !isManager) return res.status(403).json({ success: false, message: "Only Admins and Managers can view attendance period status" });
    if (!req.user?.companyId || (!isAdmin && !req.user?.branchId)) return res.status(403).json({ success: false, message: "Your account has no authorized company/branch scope" });
    const period = parseAttendancePeriodQuery(req.query);
    const data = await getAttendancePeriodStatus({
      ...period,
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      isAdmin,
    });
    return res.status(200).json({ success: true, message: "Attendance period status retrieved", data });
  } catch (error) {
    return handleError(res, error, "Failed to retrieve attendance period status");
  }
};

export const finalizeAttendancePeriodController = async (req, res) => {
  try {
    const roles = req.user?.roles || [];
    const isAdmin = roles.includes("ADMIN");
    const isManager = roles.includes("MANAGER");
    if (!isAdmin && !isManager) return res.status(403).json({ success: false, message: "Only Admins and Managers can finalize attendance" });
    if (!req.user?.companyId || (!isAdmin && !req.user?.branchId)) return res.status(403).json({ success: false, message: "Your account has no authorized company/branch scope" });
    const period = parseAttendancePeriodQuery(req.body || {});
    const data = await finalizeAttendancePeriod({
      ...period,
      companyId: req.user.companyId,
      branchId: isAdmin ? undefined : req.user.branchId,
      actorUserId: req.user.id,
      isAdmin,
    });
    return res.status(200).json({ success: true, message: "Attendance period finalized successfully", data });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ success: false, message: error.message || "Failed to finalize attendance period", ...(error.details ? { details: error.details } : {}) });
  }
};
// Admin and optionally Manager: manually mark employee attendance.
export const manuallyMarkAttendanceController = async (req, res) => {
  try {
    const data = manualAttendanceSchema.parse(req.body);

    const result = await manuallyMarkAttendance({
      ...data,
      actorUserId: req.user.id,
      companyId: req.user.companyId,
      branchId: req.user.branchId,
      roles: req.user.roles || [],
    });

    return res.status(200).json({
      success: true,
      message: "Attendance marked successfully",
      data: result,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to mark attendance manually"
    );
  }
};

// Admin: enable or disable Manager manual attendance access.

export const getManagerManualAttendancePermissionController = async (
  req,
  res
) => {
  try {
    if (!req.user?.companyId) {
      const error = new Error("Company access scope is missing");
      error.statusCode = 403;
      throw error;
    }

    const company = await prisma.company.findUnique({
      where: {
        id: req.user.companyId,
      },
      select: {
        allowManagerManualAttendance: true,
      },
    });

    if (!company) {
      const error = new Error("Company not found");
      error.statusCode = 404;
      throw error;
    }

    return res.status(200).json({
      success: true,
      data: company,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve Manager permission"
    );
  }
};
export const updateManagerManualAttendancePermissionController = async (
  req,
  res
) => {
  try {
    if (!req.user?.companyId) {
      const error = new Error("Company access scope is missing");
      error.statusCode = 403;
      throw error;
    }

    const { allowManagerManualAttendance } = req.body;

    if (typeof allowManagerManualAttendance !== "boolean") {
      const error = new Error(
        "allowManagerManualAttendance must be a boolean"
      );
      error.statusCode = 400;
      throw error;
    }

    const company = await prisma.company.update({
      where: {
        id: req.user.companyId,
      },
      data: {
        allowManagerManualAttendance,
      },
      select: {
        allowManagerManualAttendance: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Manager manual attendance permission updated",
      data: company,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to update Manager permission"
    );
  }
};