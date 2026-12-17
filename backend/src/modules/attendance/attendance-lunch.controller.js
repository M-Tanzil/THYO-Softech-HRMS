
import prisma from "../../config/prisma.js";

import {
  startLunchBreak,
  endLunchBreak,
  getLunchStatus,
  dismissLunchEndAlert,
} from "./attendance-lunch.service.js";

import { lunchEmployeeSchema } from "./attendance-lunch.validator.js";

async function getAuthenticatedEmployeeId(req) {
  if (!req.user?.id) {
    const error = new Error("Authentication required");
    error.statusCode = 401;
    throw error;
  }

  const employee = await prisma.employee.findUnique({
    where: { userId: req.user.id },
    select: { id: true },
  });

  if (!employee) {
    const error = new Error("No employee profile is linked to this user");
    error.statusCode = 403;
    throw error;
  }

  return employee.id;
}

function handleError(res, error) {
  console.error("Lunch-break error:", error);

  const statusCode =
    error.statusCode ||
    (error.name === "ZodError"
      ? 400
      : /not found/i.test(error.message)
        ? 404
        : /already been used|must be checked in|no longer active|no lunch break|already ended/i.test(
              error.message
            )
          ? 409
          : 400);

  return res.status(statusCode).json({
    success: false,
    message: error.message || "Lunch-break request failed",
  });
}

export async function startLunchController(req, res) {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    lunchEmployeeSchema.parse({
      ...req.body,
      employeeId,
    });

    const result = await startLunchBreak(employeeId);

    return res.status(201).json({
      success: true,
      message: "Lunch break started",
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function endLunchController(req, res) {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const result = await endLunchBreak(employeeId);

    return res.status(200).json({
      success: true,
      message: "Lunch break ended",
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getLunchStatusController(req, res) {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const result = await getLunchStatus(employeeId);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function dismissLunchEndAlertController(req, res) {
  try {
    const employeeId = await getAuthenticatedEmployeeId(req);

    const result = await dismissLunchEndAlert(employeeId);

    return res.status(200).json({
      success: true,
      message: "Lunch-end alert dismissed",
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
