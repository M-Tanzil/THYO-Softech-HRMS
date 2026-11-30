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

// ADMIN and MANAGER can create shifts
router.post(
  "/",
  authorizeRoles("ADMIN", "MANAGER"),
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

// Assign, change, or remove an employee's shift
router.patch(
  "/employees/:employeeId/assignment",
  authorizeRoles("ADMIN", "MANAGER"),
  assignEmployeeShiftController
);

// All authenticated roles can list permitted shifts
router.get("/", getShiftsController);
// Get all active shifts available within the user's permitted scope
router.get("/available", getAvailableShiftsController);

router.get("/my-shift", getMyShiftController);


// All authenticated roles can view a permitted shift
router.get("/:id", getShiftByIdController);

// ADMIN and MANAGER can update shifts
router.patch(
  "/:id",
  authorizeRoles("ADMIN", "MANAGER"),
  updateShiftController
);

// ADMIN and MANAGER can delete shifts
router.delete(
  "/:id",
  authorizeRoles("ADMIN", "MANAGER"),
  deleteShiftController
);

export default router;
