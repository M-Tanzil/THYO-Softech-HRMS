import prisma from "./src/config/prisma.js";

try {
  const result = await prisma.attendance.groupBy({
    by: ["status"],
    _count: { _all: true },
    _min: { attendanceDate: true },
    _max: { attendanceDate: true },
  });

  console.table(
    result.map((row) => ({
      status: row.status,
      count: row._count._all,
      firstDate: row._min.attendanceDate,
      lastDate: row._max.attendanceDate,
    }))
  );
} finally {
  await prisma.$disconnect();
}