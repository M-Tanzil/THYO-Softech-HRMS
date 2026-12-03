ALTER TABLE public.attendance
ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.attendance
ADD COLUMN IF NOT EXISTS review_reason TEXT;