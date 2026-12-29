-- One optional contribution per personal account for a completed month.
CREATE TABLE community_sample (
 user_id uuid REFERENCES app_user(id) ON DELETE CASCADE,
 workspace_id uuid NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
 period date NOT NULL, cohort integer NOT NULL, category text NOT NULL,
 amount numeric NOT NULL, share numeric NOT NULL,
 PRIMARY KEY(user_id,period,category)
);
CREATE INDEX community_month ON community_sample(period,cohort);
-- Publish at most once per group and month. No rolling queries against individual records.
CREATE TABLE community_release (
 period date NOT NULL, cohort integer NOT NULL, category text NOT NULL,
 average numeric NOT NULL, median numeric NOT NULL, average_share numeric NOT NULL, median_share numeric NOT NULL,
 PRIMARY KEY(period,cohort,category)
);
