import "dotenv/config";

import { flagMissedCheckoutAttendance } from "./src/modules/attendance/attendance-daily.service.js";

try {
  const result = await flagMissedCheckoutAttendance({
    dryRun: true,
  });

  console.log("Missed checkout dry-run result:");
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error("Dry-run failed:", error);
}