ALTER TABLE "Company"
ADD COLUMN "allow_manager_manual_attendance" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "attendance_adjustments"
ADD COLUMN "old_status" TEXT;

ALTER TABLE "attendance_adjustments"
ADD COLUMN "new_status" TEXT;