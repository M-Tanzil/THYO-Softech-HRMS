import { z } from "zod";

export const lunchEmployeeSchema = z.object({
  employeeId: z.string().uuid(),
});