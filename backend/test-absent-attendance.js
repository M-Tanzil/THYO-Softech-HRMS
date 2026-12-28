
import "dotenv/config";
import { generateAbsentAttendance } from "./src/modules/attendance/attendance-daily.service.js";

const date = process.argv[2];

if (!date) {
  console.error(
    "Usage: node test-absent-attendance.js YYYY-MM-DD"
  );
  process.exitCode = 1;
} else {
  try {
    const result = await generateAbsentAttendance(
      date,
      { dryRun: true }
    );

    console.log("Absent attendance dry-run result:");
    console.dir(result, { depth: null });
  } catch (error) {
    console.error("Generation failed:", error.message);
    process.exitCode = 1;
  }
}
