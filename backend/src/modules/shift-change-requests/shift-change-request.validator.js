
import { z } from "zod";

import { SHIFT_CHANGE_REQUEST_STATUS } from "./shift-change-request.constants.js";

// Employee or manager submits a shift-change request.
export const createShiftChangeRequestSchema = z.object({
  requestedShiftId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});

// Filter shift-change requests.
export const shiftChangeRequestQuerySchema = z.object({
  employeeId: z.string().uuid().optional(),
  status: z.enum([
    SHIFT_CHANGE_REQUEST_STATUS.PENDING,
    SHIFT_CHANGE_REQUEST_STATUS.APPROVED,
    SHIFT_CHANGE_REQUEST_STATUS.REJECTED,
  ]).optional(),
  mine: z.preprocess(
    (value) => value === "true" || value === true,
    z.boolean()
  ).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Manager or Admin reviews a request.
export const reviewShiftChangeRequestSchema = z.object({
  reviewerComments: z.string().trim().max(500).optional(),
  rejectionReason: z.string().trim().min(3).max(500).optional(),
});
