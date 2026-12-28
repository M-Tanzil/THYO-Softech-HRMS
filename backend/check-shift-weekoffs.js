import prisma from "./src/config/prisma.js";

try {
  const shifts = await prisma.shift.findMany({
    select: {
      name: true,
      weeklyOffDays: true,
      status: true,
    },
  });

  console.table(shifts);
} finally {
  await prisma.$disconnect();
}
