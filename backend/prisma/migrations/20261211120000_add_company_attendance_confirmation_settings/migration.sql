ALTER TABLE "Company"
ADD COLUMN "attendance_confirmation_interval_minutes" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN "attendance_confirmation_response_window_minutes" INTEGER NOT NULL DEFAULT 5;
