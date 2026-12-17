CREATE TABLE "attendance_period_closures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'FINALIZED',
    "finalized_by" UUID NOT NULL,
    "finalized_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_employees" INTEGER NOT NULL DEFAULT 0,
    "total_present" INTEGER NOT NULL DEFAULT 0,
    "total_half_days" INTEGER NOT NULL DEFAULT 0,
    "total_absent" INTEGER NOT NULL DEFAULT 0,
    "total_reviews" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_period_closures_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "attendance_period_closures_month_check"
        CHECK ("month" BETWEEN 1 AND 12),

    CONSTRAINT "attendance_period_closures_year_check"
        CHECK ("year" BETWEEN 2000 AND 9999),

    CONSTRAINT "attendance_period_closures_branch_month_year_key"
        UNIQUE ("branch_id", "month", "year"),

    CONSTRAINT "attendance_period_closures_company_id_fkey"
        FOREIGN KEY ("company_id")
        REFERENCES "Company"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT "attendance_period_closures_branch_id_fkey"
        FOREIGN KEY ("branch_id")
        REFERENCES "Branch"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "attendance_period_closures_company_id_year_month_idx"
ON "attendance_period_closures" ("company_id", "year", "month");