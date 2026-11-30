CREATE TABLE "shift_change_requests" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "submitted_by" UUID NOT NULL,
    "requester_role" TEXT NOT NULL,
    "company_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "current_shift_id" UUID,
    "requested_shift_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),
    "reviewer_comments" TEXT,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shift_change_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "shift_change_requests_employee_id_status_idx"
ON "shift_change_requests"("employee_id", "status");

CREATE INDEX "shift_change_requests_submitted_by_idx"
ON "shift_change_requests"("submitted_by");

CREATE INDEX "shift_change_requests_reviewed_by_idx"
ON "shift_change_requests"("reviewed_by");

CREATE INDEX "shift_change_requests_branch_id_status_idx"
ON "shift_change_requests"("branch_id", "status");

CREATE INDEX "shift_change_requests_company_id_status_idx"
ON "shift_change_requests"("company_id", "status");

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_employee_id_fkey"
FOREIGN KEY ("employee_id") REFERENCES "Employee"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_submitted_by_fkey"
FOREIGN KEY ("submitted_by") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_reviewer_id_fkey"
FOREIGN KEY ("reviewed_by") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_company_id_fkey"
FOREIGN KEY ("company_id") REFERENCES "Company"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_branch_id_fkey"
FOREIGN KEY ("branch_id") REFERENCES "Branch"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_current_shift_id_fkey"
FOREIGN KEY ("current_shift_id") REFERENCES "Shift"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "shift_change_requests"
ADD CONSTRAINT "shift_change_requests_requested_shift_id_fkey"
FOREIGN KEY ("requested_shift_id") REFERENCES "Shift"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;