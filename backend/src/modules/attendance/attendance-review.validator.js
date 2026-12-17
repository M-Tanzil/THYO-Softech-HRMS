
import { z } from "zod";

export const attendanceReviewQueueSchema = z.object({
  reviewReason: z.enum([
    "LATE_CHECK_IN",
    "MISSED_CHECKOUT",
    "EARLY_CHECKOUT_DURATION",
    "MISSED_ACTIVITY_CONFIRMATIONS",
  ]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const resolveAttendanceReviewSchema = z.object({
  action: z.enum([
    "CONFIRM_HALF_DAY",
    "MARK_PRESENT",
    "MARK_HALF_DAY",
    "MARK_ABSENT",
    "ADD_CHECKOUT",
  ]),
  checkoutTime: z.coerce.date().optional(),
  reason: z.string().trim().min(5).max(1000),
}).superRefine((data, ctx) => {
  if (data.action === "ADD_CHECKOUT" && !data.checkoutTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["checkoutTime"],
      message: "checkoutTime is required for ADD_CHECKOUT",
    });
  }

  if (data.action !== "ADD_CHECKOUT" && data.checkoutTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["checkoutTime"],
      message: "checkoutTime is only valid for ADD_CHECKOUT",
    });
  }
});
