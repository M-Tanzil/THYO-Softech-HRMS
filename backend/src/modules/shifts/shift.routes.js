import { Router } from "express";

import {
  createShiftController,
  getShiftsController,
  getAvailableShiftsController,
  getMyShiftController,
  getShiftByIdController,
  updateShiftController,
  deleteShiftController,
  getEmployeesForShiftAssignmentController,
  assignEmployeeShiftController,
} from "./shift.controller.js";

import {
  authenticate,
  authorizeRoles,
} from "../../middlewares/auth.middleware.js";

import {
  loadAccessContext,
  requireEmployeeContext,
} from "../../middlewares/access.middleware.js";

const router = Router();

// Authenticate and load company/branch context
router.use(
  authenticate,
  loadAccessContext,
  requireEmployeeContext
);

// Only ADMIN can create shift definitions
router.post(
  "/",
  authorizeRoles("ADMIN"),
  createShiftController
);

// Get employees available for shift assignment
// ADMIN: all company employees
// MANAGER: employees in own branch
router.get(
  "/employees",
  authorizeRoles("ADMIN", "MANAGER"),
  getEmployeesForShiftAssignmentController
);

// ADMIN and MANAGER can assign, change, or remove employee shifts
router.patch(
  "/employees/:employeeId/assignment",
  authorizeRoles("ADMIN", "MANAGER"),
  assignEmployeeShiftController
);

// All authenticated roles can list permitted shifts
router.get("/", getShiftsController);

// Get active shifts available within the user's permitted scope
router.get("/available", getAvailableShiftsController);

router.get("/my-shift", getMyShiftController);

// All authenticated roles can view a permitted shift
router.get("/:id", getShiftByIdController);

// Only ADMIN can update shift definitions
router.patch(
  "/:id",
  authorizeRoles("ADMIN"),
  updateShiftController
);

// Only ADMIN can delete shift definitions
router.delete(
  "/:id",
  authorizeRoles("ADMIN"),
  deleteShiftController
);

export default router;
