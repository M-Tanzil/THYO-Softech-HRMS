
import { Router } from "express";

import {
  checkInController,
  checkOutController,
  attendanceHistoryController,
  teamAttendanceHistoryController,
  pendingAttendanceConfirmationController,
  nextAttendanceConfirmationController,
  respondToAttendanceConfirmationController,
  teamAttendanceAnalyticsController,
  attendanceReviewQueueController,
  resolveAttendanceReviewController,
  getAttendanceConfirmationSettingsController,
  updateAttendanceConfirmationSettingsController,
  exportMonthlyAttendanceController,
  exportEmployeeAttendanceController,
  attendancePeriodStatusController,
  finalizeAttendancePeriodController,
  manuallyMarkAttendanceController,
 getManagerManualAttendancePermissionController,
 updateManagerManualAttendancePermissionController,
} from "./attendance.controller.js";

import {
  startLunchController,
  endLunchController,
  getLunchStatusController,
  dismissLunchEndAlertController,
} from "./attendance-lunch.controller.js";

import { authenticate,authorizeRoles } from "../../middlewares/auth.middleware.js";

import {
  loadAccessContext,
  requireEmployeeContext,
} from "../../middlewares/access.middleware.js";

const router = Router();

// Load authentication and company/branch access for every attendance route.
// Employee-only endpoints additionally require an active employee profile.
router.use(authenticate, loadAccessContext);

// Company-wide settings (Admin only)
router.get("/settings/confirmation", authorizeRoles("ADMIN", "HR ADMIN", "HR EXECUTIVE", "SUPER ADMIN"), getAttendanceConfirmationSettingsController);
router.patch("/settings/confirmation", authorizeRoles("ADMIN", "HR ADMIN", "HR EXECUTIVE", "SUPER ADMIN"), updateAttendanceConfirmationSettingsController);

// Employee attendance
router.post("/check-in", requireEmployeeContext, checkInController);
router.post("/check-out", requireEmployeeContext, checkOutController);
router.get("/history", requireEmployeeContext, attendanceHistoryController);

router.get(
  "/team-history",
  authorizeRoles("ADMIN", "MANAGER"),
  teamAttendanceHistoryController
);
router.get(
  "/team-analytics",
  authorizeRoles("ADMIN", "MANAGER"),
  teamAttendanceAnalyticsController
);
// Automatic attendance review (Admin: company-wide, Manager: own branch)
router.get(
  "/review-queue",
  authorizeRoles("ADMIN", "MANAGER"),
  attendanceReviewQueueController
);
router.patch(
  "/:attendanceId/review",
  authorizeRoles("ADMIN", "MANAGER"),
  resolveAttendanceReviewController
);

// Activity confirmation
router.get(
  "/confirmation/pending",
  requireEmployeeContext,
  pendingAttendanceConfirmationController
);
router.get(
  "/confirmation/next",
  requireEmployeeContext,
  nextAttendanceConfirmationController
);

router.post(
  "/confirmation/:confirmationId/respond",
  requireEmployeeContext,
  respondToAttendanceConfirmationController
);
router.get(
  "/period/status",
  authorizeRoles("ADMIN", "MANAGER"),
  attendancePeriodStatusController
);
router.post(
  "/period/finalize",
  authorizeRoles("ADMIN", "MANAGER"),
  finalizeAttendancePeriodController
);

router.get(
  "/export/monthly",
  authorizeRoles("ADMIN", "MANAGER"),
  exportMonthlyAttendanceController
);

router.get(
  "/export/employee/:employeeId",
  authorizeRoles("ADMIN", "MANAGER"),
  exportEmployeeAttendanceController
);
// Manual attendance permission (Admin only)
router.get(
  "/settings/manual-attendance",
  authorizeRoles("ADMIN"),
  getManagerManualAttendancePermissionController
);

router.patch(
  "/settings/manual-attendance",
  authorizeRoles("ADMIN"),
  updateManagerManualAttendancePermissionController
);

// Manually mark attendance (Admin; Manager only when enabled by Admin)
router.post(
  "/manual-mark",
  authorizeRoles("ADMIN", "MANAGER"),
  manuallyMarkAttendanceController
);

// Lunch management
router.post("/lunch/start", requireEmployeeContext, startLunchController);
router.post("/lunch/end", requireEmployeeContext, endLunchController);
router.get("/lunch/status", requireEmployeeContext, getLunchStatusController);
router.post("/lunch/alert/dismiss", requireEmployeeContext, dismissLunchEndAlertController);

export default router;
