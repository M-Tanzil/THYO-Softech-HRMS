import { z } from "zod";

import { DAYS_OF_WEEK, SHIFT_STATUS } from "./shift.constants.js";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const createShiftSchema = z.object({
  branchId: z.string().uuid(),

  name: z
    .string()
    .trim()
    .min(1)
    .max(100),

  startTime: z
    .string()
    .regex(timeRegex, "Start time must be in HH:mm format"),

  endTime: z
    .string()
    .regex(timeRegex, "End time must be in HH:mm format"),
  lunchStartTime: z
  .string()
  .regex(timeRegex, "Lunch start time must be in HH:mm format")
  .nullable()
  .optional(),

  lunchEndTime: z
  .string()
  .regex(timeRegex, "Lunch end time must be in HH:mm format")
  .nullable()
  .optional(),

  graceMinutes: z.coerce
    .number()
    .int()
    .min(0)
    .default(15),

  regularHours: z.coerce
    .number()
    .positive()
    .max(24),

  weeklyOffDays: z
    .array(z.enum(DAYS_OF_WEEK))
    .default(["SUNDAY"]),

  status: z
    .enum([
      SHIFT_STATUS.ACTIVE,
      SHIFT_STATUS.INACTIVE,
    ])
    .default(SHIFT_STATUS.ACTIVE),
});

export const updateShiftSchema = createShiftSchema.partial();

export const shiftQuerySchema = z.object({
  companyId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  status: z
    .enum([
      SHIFT_STATUS.ACTIVE,
      SHIFT_STATUS.INACTIVE,
    ])
    .optional(),
});
export const shiftAssignmentSchema = z.object({
  shiftId: z.string().uuid().nullable(),
});