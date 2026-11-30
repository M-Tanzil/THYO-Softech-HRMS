
import prisma from "../../config/prisma.js";
import {
  SHIFT_CHANGE_REQUEST_STATUS,
  SHIFT_CHANGE_REQUESTER_ROLE,
} from "./shift-change-request.constants.js";

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const hasRole = (roles = [], role) =>
  roles.includes(role);

const requestInclude = {
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      branchId: true,
      shift: {
        select: {
          id: true,
          name: true,
          startTime: true,
          endTime: true,
          status: true,
        },
      },
    },
  },
  submitter: {
    select: {
      id: true,
      email: true,
      employee: {
        select: {
          firstName: true,
          lastName: true,
          employeeCode: true,
        },
      },
    },
  },
  reviewer: {
    select: {
      id: true,
      email: true,
      employee: {
        select: {
          firstName: true,
          lastName: true,
          employeeCode: true,
        },
      },
    },
  },
  currentShift: {
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
    },
  },
  requestedShift: {
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
    },
  },
};

// --------------------------------------------------
// Create a shift-change request
// --------------------------------------------------

export const createShiftChangeRequest = async ({
  requestedShiftId,
  reason,
  scope,
}) => {
  const roles = scope?.roles || [];

  if (
    !hasRole(roles, "EMPLOYEE") &&
    !hasRole(roles, "MANAGER")
  ) {
    throw createError(
      "Only employees and managers can submit shift-change requests",
      403
    );
  }

  if (!scope.employeeId || !scope.userId || !scope.companyId || !scope.branchId) {
    throw createError("Employee, user, company and branch context are required", 403);
  }

  const requesterRole = hasRole(roles, "MANAGER")
    ? SHIFT_CHANGE_REQUESTER_ROLE.MANAGER
    : SHIFT_CHANGE_REQUESTER_ROLE.EMPLOYEE;

  return prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findFirst({
      where: {
        id: scope.employeeId,
        companyId: scope.companyId,
        branchId: scope.branchId,
      },
      select: {
        id: true,
        companyId: true,
        branchId: true,
        shiftId: true,
      },
    });

    if (!employee) {
      throw createError("Employee not found in your branch", 404);
    }

    const requestedShift = await tx.shift.findFirst({
      where: {
        id: requestedShiftId,
        companyId: employee.companyId,
        branchId: employee.branchId,
        status: "ACTIVE",
      },
    });

    if (!requestedShift) {
      throw createError(
        "Requested shift must be active and belong to your branch"
      );
    }

    if (employee.shiftId === requestedShiftId) {
      throw createError("You are already assigned to this shift");
    }

    const existingRequest = await tx.shiftChangeRequest.findFirst({
      where: {
        employeeId: employee.id,
        status: SHIFT_CHANGE_REQUEST_STATUS.PENDING,
      },
    });

    if (existingRequest) {
      throw createError(
        "You already have a pending shift-change request",
        409
      );
    }

    return tx.shiftChangeRequest.create({
      data: {
        employeeId: employee.id,
        submittedBy: scope.userId,
        requesterRole,
        companyId: employee.companyId,
        branchId: employee.branchId,
        currentShiftId: employee.shiftId,
        requestedShiftId,
        reason: reason.trim(),
        status: SHIFT_CHANGE_REQUEST_STATUS.PENDING,
      },
      include: requestInclude,
    });
  });
};

// --------------------------------------------------
// Get shift-change requests
// --------------------------------------------------

export const getShiftChangeRequests = async ({
  scope,
  filters = {},
}) => {
  const roles = scope?.roles || [];
  const isAdmin = hasRole(roles, "ADMIN");
  const isManager = hasRole(roles, "MANAGER");

  if (!scope?.companyId) {
    throw createError("Company context is required", 403);
  }

  if (!isAdmin && !scope.branchId) {
    throw createError("Branch context is required", 403);
  }

  if (!isAdmin && !isManager && !scope.employeeId) {
    throw createError("Employee context is required", 403);
  }

  
  const where = {
    companyId: scope.companyId,

    ...(isAdmin
      ? {}
     : isManager
  ? filters.mine
    ? { submittedBy: scope.userId }
    : {
        branchId: scope.branchId,
        OR: [
          { requesterRole: SHIFT_CHANGE_REQUESTER_ROLE.EMPLOYEE },
          { submittedBy: scope.userId },
        ],
      }
        : {
            employeeId: scope.employeeId,
          }),

    ...(filters.status ? { status: filters.status } : {}),

    ...(isAdmin && filters.employeeId
      ? { employeeId: filters.employeeId }
      : {}),
  };


  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const skip = (page - 1) * limit;

  const [requests, total] = await Promise.all([
    prisma.shiftChangeRequest.findMany({
      where,
      include: requestInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
    }),
    prisma.shiftChangeRequest.count({ where }),
  ]);

  return {
    requests,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// --------------------------------------------------
// Get one shift-change request
// --------------------------------------------------

export const getShiftChangeRequestById = async ({
  requestId,
  scope,
}) => {
  if (!scope?.companyId) {
    throw createError("Company context is required", 403);
  }

  const isAdmin = hasRole(scope.roles, "ADMIN");
  const isManager = hasRole(scope.roles, "MANAGER");

  if (!isAdmin && isManager && !scope.branchId) {
    throw createError("Branch context is required", 403);
  }

  if (!isAdmin && !isManager && !scope.employeeId) {
    throw createError("Employee context is required", 403);
  }

  const request = await prisma.shiftChangeRequest.findFirst({
    where: {
      id: requestId,
      companyId: scope.companyId,
      ...(!isAdmin
        ? isManager
          ? {
              branchId: scope.branchId,
              OR: [
                {
                  requesterRole:
                    SHIFT_CHANGE_REQUESTER_ROLE.EMPLOYEE,
                },
                {
                  submittedBy: scope.userId,
                },
              ],
            }
          : {
              employeeId: scope.employeeId,
            }
        : {}),
    },
    include: requestInclude,
  });

  if (!request) {
    throw createError("Shift-change request not found", 404);
  }

  return request;
};

// --------------------------------------------------
// Common review authorization
// --------------------------------------------------

const validateReviewer = ({
  request,
  reviewedBy,
  reviewerRole,
  scope,
}) => {
  if (!["ADMIN", "MANAGER"].includes(reviewerRole)) {
    throw createError("You are not allowed to review requests", 403);
  }

  if (request.submittedBy === reviewedBy) {
    throw createError(
      "You cannot review your own shift-change request",
      403
    );
  }

  if (request.status !== SHIFT_CHANGE_REQUEST_STATUS.PENDING) {
    throw createError(
      `Only pending requests can be reviewed. Current status: ${request.status}`
    );
  }

  if (request.companyId !== scope.companyId) {
    throw createError("Request not found", 404);
  }

  if (reviewerRole === "MANAGER") {
    if (request.requesterRole !== SHIFT_CHANGE_REQUESTER_ROLE.EMPLOYEE) {
      throw createError(
        "Managers can review employee requests only",
        403
      );
    }

    if (request.branchId !== scope.branchId) {
      throw createError(
        "You can only review requests from your own branch",
        403
      );
    }
  }
};

// --------------------------------------------------
// Approve a shift-change request
// --------------------------------------------------

export const approveShiftChangeRequest = async ({
  requestId,
  reviewedBy,
  reviewerRole,
  reviewerComments,
  scope,
}) => {
  return prisma.$transaction(async (tx) => {
    const request = await tx.shiftChangeRequest.findFirst({
      where: {
        id: requestId,
        companyId: scope.companyId,
        ...(reviewerRole === "MANAGER"
          ? { branchId: scope.branchId }
          : {}),
      },
    });

    if (!request) {
      throw createError("Shift-change request not found", 404);
    }

    validateReviewer({
      request,
      reviewedBy,
      reviewerRole,
      scope,
    });

    const requestedShift = await tx.shift.findFirst({
      where: {
        id: request.requestedShiftId,
        companyId: request.companyId,
        branchId: request.branchId,
        status: "ACTIVE",
      },
    });

    if (!requestedShift) {
      throw createError(
        "The requested shift is no longer active or available"
      );
    }

    // Ensure the employee's current shift has not changed
    // since the request was submitted.
    const employee = await tx.employee.findFirst({
      where: {
        id: request.employeeId,
        companyId: request.companyId,
        branchId: request.branchId,
      },
      select: {
        id: true,
        shiftId: true,
      },
    });

    if (!employee) {
      throw createError("Employee not found", 404);
    }

    if (employee.shiftId !== request.currentShiftId) {
      throw createError(
        "Employee's current shift has changed since this request was submitted. Please submit a new request.",
        409
      );
    }

    const updateResult = await tx.shiftChangeRequest.updateMany({
      where: {
        id: requestId,
        status: SHIFT_CHANGE_REQUEST_STATUS.PENDING,
      },
      data: {
        status: SHIFT_CHANGE_REQUEST_STATUS.APPROVED,
        reviewedBy,
        reviewedAt: new Date(),
        reviewerComments: reviewerComments || null,
        rejectionReason: null,
      },
    });

    if (updateResult.count !== 1) {
      throw createError(
        "This request has already been reviewed by someone else",
        409
      );
    }

    const employeeUpdate = await tx.employee.updateMany({
  where: {
    id: request.employeeId,
    companyId: request.companyId,
    branchId: request.branchId,
    shiftId: request.currentShiftId,
  },
  data: {
    shiftId: request.requestedShiftId,
  },
});

if (employeeUpdate.count !== 1) {
  throw createError(
    "Employee's shift assignment changed during approval. Please review the request again.",
    409
  );
}

    return tx.shiftChangeRequest.findUnique({
      where: {
        id: requestId,
      },
      include: requestInclude,
    });
  });
};

// --------------------------------------------------
// Reject a shift-change request
// --------------------------------------------------

export const rejectShiftChangeRequest = async ({
  requestId,
  reviewedBy,
  reviewerRole,
  rejectionReason,
  reviewerComments,
  scope,
}) => {
  return prisma.$transaction(async (tx) => {
    const request = await tx.shiftChangeRequest.findFirst({
      where: {
        id: requestId,
        companyId: scope.companyId,
        ...(reviewerRole === "MANAGER"
          ? { branchId: scope.branchId }
          : {}),
      },
    });

    if (!request) {
      throw createError("Shift-change request not found", 404);
    }

    validateReviewer({
      request,
      reviewedBy,
      reviewerRole,
      scope,
    });

    if (!rejectionReason?.trim()) {
      throw createError("A rejection reason is required");
    }

    const updateResult = await tx.shiftChangeRequest.updateMany({
      where: {
        id: requestId,
        status: SHIFT_CHANGE_REQUEST_STATUS.PENDING,
      },
      data: {
        status: SHIFT_CHANGE_REQUEST_STATUS.REJECTED,
        reviewedBy,
        reviewedAt: new Date(),
        reviewerComments: reviewerComments || null,
        rejectionReason: rejectionReason.trim(),
      },
    });

    if (updateResult.count !== 1) {
      throw createError(
        "This request has already been reviewed by someone else",
        409
      );
    }

    return tx.shiftChangeRequest.findUnique({
      where: {
        id: requestId,
      },
      include: requestInclude,
    });
  });
};
