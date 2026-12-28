
import {
  createShiftChangeRequest,
  getShiftChangeRequests,
  getShiftChangeRequestById,
  approveShiftChangeRequest,
  rejectShiftChangeRequest,
} from "./shift-change-request.service.js";

import {
  createShiftChangeRequestSchema,
  shiftChangeRequestQuerySchema,
  reviewShiftChangeRequestSchema,
} from "./shift-change-request.validator.js";

// --------------------------------------------------
// USER ROLE AND SCOPE HELPERS
// --------------------------------------------------

const getUserRoles = (req) => req.user?.roles || [];

const isAdmin = (req) => getUserRoles(req).includes("ADMIN");

const isManager = (req) => getUserRoles(req).includes("MANAGER");

const isEmployee = (req) =>
  getUserRoles(req).includes("EMPLOYEE") &&
  !isAdmin(req) &&
  !isManager(req);

const getUserScope = (req) => ({
  userId: req.user?.id,
  employeeId: req.user?.employeeId,
  companyId: req.user?.companyId,
  branchId: isAdmin(req) ? undefined : req.user?.branchId,
  roles: getUserRoles(req),
});

const handleError = (res, error, defaultMessage) => {
  console.error(defaultMessage, error);

  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || defaultMessage,
  });
};

// --------------------------------------------------
// CREATE SHIFT-CHANGE REQUEST
// --------------------------------------------------

export const createShiftChangeRequestController = async (req, res) => {
  try {
    if (!isManager(req) && !isEmployee(req)) {
      return res.status(403).json({
        success: false,
        message: "Only employees and managers can submit shift-change requests",
      });
    }

    const validation = createShiftChangeRequestSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid shift-change request data",
        errors: validation.error.flatten(),
      });
    }

    if (
      !req.user?.id ||
      !req.user?.employeeId ||
      !req.user?.companyId ||
      !req.user?.branchId
    ) {
      return res.status(401).json({
        success: false,
        message: "Authenticated employee information is missing",
      });
    }

    const request = await createShiftChangeRequest({
      ...validation.data,
      scope: getUserScope(req),
    });

    return res.status(201).json({
      success: true,
      message: "Shift-change request submitted successfully",
      data: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to submit shift-change request"
    );
  }
};

// --------------------------------------------------
// GET SHIFT-CHANGE REQUESTS
// --------------------------------------------------

export const getShiftChangeRequestsController = async (req, res) => {
  try {
    if (!isAdmin(req) && !isManager(req) && !isEmployee(req)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view shift-change requests",
      });
    }

    const validation = shiftChangeRequestQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid shift-change request query parameters",
        errors: validation.error.flatten(),
      });
    }

    const result = await getShiftChangeRequests({
      scope: getUserScope(req),
      filters: {
        ...validation.data,
        employeeId: isAdmin(req)
          ? validation.data.employeeId
          : undefined,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Shift-change requests retrieved successfully",
      data: result.requests,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve shift-change requests"
    );
  }
};

// --------------------------------------------------
// GET SHIFT-CHANGE REQUEST BY ID
// --------------------------------------------------

export const getShiftChangeRequestByIdController = async (req, res) => {
  try {
    if (!isAdmin(req) && !isManager(req) && !isEmployee(req)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this shift-change request",
      });
    }

    const request = await getShiftChangeRequestById({
      requestId: req.params.id,
      scope: getUserScope(req),
    });

    return res.status(200).json({
      success: true,
      message: "Shift-change request retrieved successfully",
      data: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to retrieve shift-change request"
    );
  }
};

// --------------------------------------------------
// APPROVE SHIFT-CHANGE REQUEST
// --------------------------------------------------

export const approveShiftChangeRequestController = async (req, res) => {
  try {
    if (!isAdmin(req) && !isManager(req)) {
      return res.status(403).json({
        success: false,
        message: "Only admins and managers can approve shift-change requests",
      });
    }

    const validation = reviewShiftChangeRequestSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid shift-change approval data",
        errors: validation.error.flatten(),
      });
    }

    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authenticated reviewer information is missing",
      });
    }

    const request = await approveShiftChangeRequest({
      requestId: req.params.id,
      reviewedBy: req.user.id,
      reviewerRole: isAdmin(req) ? "ADMIN" : "MANAGER",
      reviewerComments: validation.data.reviewerComments,
      scope: getUserScope(req),
    });

    return res.status(200).json({
      success: true,
      message: "Shift-change request approved successfully",
      data: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to approve shift-change request"
    );
  }
};

// --------------------------------------------------
// REJECT SHIFT-CHANGE REQUEST
// --------------------------------------------------

export const rejectShiftChangeRequestController = async (req, res) => {
  try {
    if (!isAdmin(req) && !isManager(req)) {
      return res.status(403).json({
        success: false,
        message: "Only admins and managers can reject shift-change requests",
      });
    }

    const validation = reviewShiftChangeRequestSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid shift-change rejection data",
        errors: validation.error.flatten(),
      });
    }

    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authenticated reviewer information is missing",
      });
    }

    const request = await rejectShiftChangeRequest({
      requestId: req.params.id,
      reviewedBy: req.user.id,
      reviewerRole: isAdmin(req) ? "ADMIN" : "MANAGER",
      rejectionReason: validation.data.rejectionReason,
      reviewerComments: validation.data.reviewerComments,
      scope: getUserScope(req),
    });

    return res.status(200).json({
      success: true,
      message: "Shift-change request rejected successfully",
      data: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Failed to reject shift-change request"
    );
  }
};
