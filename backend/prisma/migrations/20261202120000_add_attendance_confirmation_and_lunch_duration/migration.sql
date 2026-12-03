-- Add configurable lunch duration to each shift.
ALTER TABLE public."Shift"
ADD COLUMN IF NOT EXISTS lunch_duration_minutes INTEGER NOT NULL DEFAULT 60;

-- Store employee attendance confirmations.
CREATE TABLE IF NOT EXISTS public.attendance_confirmations (
    id UUID NOT NULL,
    attendance_id UUID NOT NULL,
    employee_id UUID NOT NULL,
    scheduled_at TIMESTAMP(3) NOT NULL,
    expires_at TIMESTAMP(3) NOT NULL,
    responded_at TIMESTAMP(3),
    response TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT attendance_confirmations_pkey PRIMARY KEY (id),

    CONSTRAINT attendance_confirmations_attendance_id_fkey
        FOREIGN KEY (attendance_id)
        REFERENCES public.attendance(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT attendance_confirmations_employee_id_fkey
        FOREIGN KEY (employee_id)
        REFERENCES public."Employee"(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS attendance_confirmations_attendance_id_scheduled_at_idx
ON public.attendance_confirmations(attendance_id, scheduled_at);

CREATE INDEX IF NOT EXISTS attendance_confirmations_employee_id_status_idx
ON public.attendance_confirmations(employee_id, status);