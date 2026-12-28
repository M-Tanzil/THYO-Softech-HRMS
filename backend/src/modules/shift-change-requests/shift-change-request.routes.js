
import { Router } from "express";

import {
  createShiftChangeRequestController,
  getShiftChangeRequestsController,
  getShiftChangeRequestByIdController,
  approveShiftChangeRequestController,
  rejectShiftChangeRequestController,
} from "./shift-change-request.controller.js";

import {
  authenticate,
  authorizeRoles,
} from "../../middlewares/auth.middleware.js";

import {
  loadAccessContext,
  requireEmployeeContext,
} from "../../middlewares/access.middleware.js";

const router = Router();

// All shift-change routes require authentication and employee context.
router.use(authenticate, loadAccessContext, requireEmployeeContext);

// --------------------------------------------------
// SHIFT-CHANGE REQUESTS
// --------------------------------------------------

// Employees and managers can submit their own requests.
router.post(
  "/",
  authorizeRoles("EMPLOYEE", "MANAGER"),
  createShiftChangeRequestController
);

// Admin, manager and employee can view requests.
// Data scope is enforced in the controller/service.
router.get(
  "/",
  authorizeRoles("ADMIN", "MANAGER", "EMPLOYEE"),
  getShiftChangeRequestsController
);

// Get one request by ID.
router.get(
  "/:id",
  authorizeRoles("ADMIN", "MANAGER", "EMPLOYEE"),
  getShiftChangeRequestByIdController
);

// Admin and managers can approve/reject requests.
router.patch(
  "/:id/approve",
  authorizeRoles("ADMIN", "MANAGER"),
  approveShiftChangeRequestController
);

router.patch(
  "/:id/reject",
  authorizeRoles("ADMIN", "MANAGER"),
  rejectShiftChangeRequestController
);

export default router;
