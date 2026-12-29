-- One ordered set of allocations per revision. Updating the order and its
-- shared deductions must be atomic so goals cannot compete against stale data.
CREATE TABLE savings_plan (
 workspace_id uuid NOT NULL REFERENCES workspace(id),
 revision bigint NOT NULL CHECK (revision>0),
 as_of date NOT NULL,
 saved_at timestamptz NOT NULL DEFAULT now(),
 saved_by uuid NOT NULL REFERENCES app_user(id),
 formula_version text NOT NULL,
 inputs jsonb NOT NULL,
 evidence jsonb NOT NULL,
 PRIMARY KEY (workspace_id,revision)
);
