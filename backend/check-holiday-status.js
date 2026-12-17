import prisma from "./src/config/prisma.js";

try {
  const holidays = await prisma.holiday.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  console.table(
    holidays.map((item) => ({
      status: item.status,
      count: item._count._all,
    }))
  );
} finally {
  await prisma.$disconnect();
}
