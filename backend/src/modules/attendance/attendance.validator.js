
import { z } from "zod";

export const checkInSchema = z.object({
  employeeId: z.string().uuid(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracy: z.coerce.number().min(0).optional(),
  deviceInfo: z.string().trim().max(500).optional(),
});

export const checkOutSchema = z.object({
  employeeId: z.string().uuid(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracy: z.coerce.number().min(0).optional(),
  deviceInfo: z.string().trim().max(500).optional(),
});

export const createAttendanceSchema = z.object({
  employeeId: z.string().uuid(),
  attendanceDate: z.coerce.date(),
  status: z.enum([
    "PRESENT",
    "ABSENT",
    "HALF_DAY",
    "LATE",
    "ON_LEAVE",
    "HOLIDAY",
    "WEEK_OFF",
    "WFH",
  ]),
  remarks: z.string().trim().max(500).optional(),
});

export const attendanceQuerySchema = z
  .object({
    employeeId: z.string().uuid().optional(),

    // Employee code filter for Manager Team Attendance
    employeeCode: z.string().trim().min(1).max(30).optional(),

    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),

    status: z
      .enum([
        "PRESENT",
        "ABSENT",
        "HALF_DAY",
        "LATE",
        "ON_LEAVE",
        "HOLIDAY",
        "WEEK_OFF",
        "WFH",
        "INCOMPLETE",
      ])
      .optional(),

    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (data) =>
      !data.startDate ||
      !data.endDate ||
      data.startDate <= data.endDate,
    {
      message: "startDate must be before or equal to endDate",
      path: ["endDate"],
    }
  );
// Manual attendance marking
export const manualAttendanceSchema = z.object({
  employeeId: z.string().uuid("Invalid employee ID"),

  attendanceDate: z.coerce.date({
    required_error: "Attendance date is required",
    invalid_type_error: "Invalid attendance date",
  }),

  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY"], {
    required_error: "Attendance status is required",
    invalid_type_error: "Invalid attendance status",
  }),

  reason: z
    .string()
    .trim()
    .min(5, "Reason must be at least 5 characters")
    .max(500, "Reason cannot exceed 500 characters"),
});