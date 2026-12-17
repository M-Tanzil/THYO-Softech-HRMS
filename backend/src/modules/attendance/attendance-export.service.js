
import ExcelJS from "exceljs";
import prisma from "../../config/prisma.js";
import { Buffer } from "node:buffer";

const pad = (value) => String(value).padStart(2, "0");

const getMonthRange = (month, year) => {
  if (
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(year) || year < 2000 || year > 2100
  ) {
    const error = new Error("Valid month and year are required");
    error.statusCode = 400;
    throw error;
  }

  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
    days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
  };
};

const dateKey = (date) => {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

const decimalNumber = (value) => Number(value ?? 0);

const getLogTime = (logs, eventType) => {
  const log = logs.find((item) => item.eventType === eventType);
  return log
    ? new Date(log.eventTime).toISOString().slice(11, 16)
    : "";
};

const getDailyRows = (attendanceMap, days, year, month) => {
  const rows = [];

  for (let day = 1; day <= days; day += 1) {
    const date = `${year}-${pad(month)}-${pad(day)}`;
    const record = attendanceMap.get(date);
    const logs = record?.logs ?? [];

    const checkOutLog = [...logs]
      .reverse()
      .find((log) => log.eventType === "CHECK_OUT");

    rows.push({
      date,
      status: record?.status ?? "NO RECORD",
      checkIn: getLogTime(logs, "CHECK_IN"),
      checkOut: checkOutLog
        ? new Date(checkOutLog.eventTime).toISOString().slice(11, 16)
        : "",
      workingHours: decimalNumber(record?.workingHours),
      regularHours: decimalNumber(record?.regularHours),
      overtimeHours: decimalNumber(record?.overtimeHours),
      needsReview: record?.needsReview ? "YES" : "NO",
      reviewReason: record?.reviewReason ?? "",
      remarks: record?.remarks ?? "",
    });
  }

  return rows;
};

const addEmployeeSheet = (workbook, employee, rows) => {
  const sheetName = `${employee.employeeCode}-${employee.firstName}`
    .replace(/[\\/*?:[\]]/g, "")
    .slice(0, 31);

  const sheet = workbook.addWorksheet(sheetName || "Employee");

  sheet.addRows([
    ["Employee Code", employee.employeeCode],
    ["Employee Name", `${employee.firstName} ${employee.lastName ?? ""}`.trim()],
    ["Branch", employee.branch?.name ?? ""],
    ["Department", employee.department?.name ?? ""],
    ["Designation", employee.designation?.name ?? ""],
    [],
  ]);

  sheet.addRow([
    "Date",
    "Status",
    "Check In",
    "Check Out",
    "Working Hours",
    "Regular Hours",
    "Overtime Hours",
    "Needs Review",
    "Review Reason",
    "Remarks",
  ]);

  rows.forEach((row) => {
    sheet.addRow([
      row.date,
      row.status,
      row.checkIn,
      row.checkOut,
      row.workingHours,
      row.regularHours,
      row.overtimeHours,
      row.needsReview,
      row.reviewReason,
      row.remarks,
    ]);
  });

  sheet.getRow(7).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 7 }];

  sheet.columns.forEach((column) => {
    column.width = 18;
  });

  sheet.getColumn(1).width = 15;
  sheet.getColumn(9).width = 30;
  sheet.getColumn(10).width = 30;
};

const getEmployeeAttendance = async ({
  companyId,
  branchId,
  employeeId,
  start,
  end,
}) => {
  return prisma.attendance.findMany({
    where: {
      attendanceDate: { gte: start, lt: end },
      employee: {
        companyId,
        ...(branchId ? { branchId } : {}),
        ...(employeeId ? { id: employeeId } : {}),
      },
    },
    include: {
      logs: {
        orderBy: { eventTime: "asc" },
      },
    },
    orderBy: { attendanceDate: "asc" },
  });
};

const getEmployees = async ({ companyId, branchId, employeeId, end }) => {
  return prisma.employee.findMany({
    where: {
      companyId,
      ...(branchId ? { branchId } : {}),
      ...(employeeId ? { id: employeeId } : {}),
      OR: [
        { dateOfJoining: null },
        { dateOfJoining: { lt: end } },
      ],
    },
    include: {
      branch: { select: { name: true } },
      department: { select: { name: true } },
      designation: { select: { name: true } },
    },
    orderBy: { employeeCode: "asc" },
  });
};

const buildAttendanceMap = (records) => {
  const map = new Map();

  for (const record of records) {
    map.set(dateKey(record.attendanceDate), record);
  }

  return map;
};

const getTotals = (rows) => ({
  present: rows.filter((r) => r.status === "PRESENT").length,
  halfDay: rows.filter((r) => r.status === "HALF_DAY").length,
  absent: rows.filter((r) => r.status === "ABSENT").length,
  pendingReviews: rows.filter((r) => r.needsReview === "YES").length,
  workingHours: Number(
    rows.reduce((sum, r) => sum + r.workingHours, 0).toFixed(2)
  ),
  overtimeHours: Number(
    rows.reduce((sum, r) => sum + r.overtimeHours, 0).toFixed(2)
  ),
});

export const generateMonthlyAttendanceWorkbook = async ({
  companyId,
  branchId,
  month,
  year,
}) => {
  const range = getMonthRange(month, year);

  const employees = await getEmployees({
    companyId,
    branchId,
    end: range.end,
  });

  const records = await getEmployeeAttendance({
    companyId,
    branchId,
    start: range.start,
    end: range.end,
  });

  const attendanceByEmployee = new Map();

  for (const record of records) {
    if (!attendanceByEmployee.has(record.employeeId)) {
      attendanceByEmployee.set(record.employeeId, new Map());
    }

    attendanceByEmployee
      .get(record.employeeId)
      .set(dateKey(record.attendanceDate), record);
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HRMS";
  workbook.created = new Date();

  const summary = workbook.addWorksheet("Monthly Summary");

  summary.columns = [
    { header: "Employee Code", key: "code", width: 18 },
    { header: "Employee Name", key: "name", width: 25 },
    { header: "Branch", key: "branch", width: 20 },
    { header: "Department", key: "department", width: 20 },
    { header: "Present", key: "present", width: 12 },
    { header: "Half Day", key: "halfDay", width: 12 },
    { header: "Absent", key: "absent", width: 12 },
    { header: "Working Hours", key: "workingHours", width: 16 },
    { header: "Overtime Hours", key: "overtimeHours", width: 16 },
    { header: "Pending Reviews", key: "pendingReviews", width: 17 },
  ];

  summary.getRow(1).font = { bold: true };

  for (const employee of employees) {
    const map = attendanceByEmployee.get(employee.id) ?? new Map();

    const rows = getDailyRows(
      map,
      range.days,
      year,
      month
    );

    const totals = getTotals(rows);

    summary.addRow({
      code: employee.employeeCode,
      name: `${employee.firstName} ${employee.lastName ?? ""}`.trim(),
      branch: employee.branch?.name ?? "",
      department: employee.department?.name ?? "",
      ...totals,
    });

    addEmployeeSheet(workbook, employee, rows);
  }

  summary.views = [{ state: "frozen", ySplit: 1 }];

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

export const generateEmployeeAttendanceWorkbook = async ({
  companyId,
  branchId,
  employeeId,
  month,
  year,
}) => {
  const range = getMonthRange(month, year);

  const employees = await getEmployees({
    companyId,
    branchId,
    employeeId,
    end: range.end,
  });

  const employee = employees[0];

  if (!employee) {
    const error = new Error("Employee not found in your authorized scope");
    error.statusCode = 404;
    throw error;
  }

  const records = await getEmployeeAttendance({
    companyId,
    branchId,
    employeeId,
    start: range.start,
    end: range.end,
  });

  const map = buildAttendanceMap(records);
  const rows = getDailyRows(map, range.days, year, month);

  const workbook = new ExcelJS.Workbook();

  addEmployeeSheet(workbook, employee, rows);

  return Buffer.from(await workbook.xlsx.writeBuffer());
};
