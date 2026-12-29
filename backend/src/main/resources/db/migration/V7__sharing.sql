ALTER TABLE workspace ADD COLUMN household boolean NOT NULL DEFAULT false;
ALTER TABLE app_user ADD COLUMN auth_version bigint NOT NULL DEFAULT 0;
CREATE TABLE household_invite (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspace(id),
 email varchar(254) NOT NULL, role text NOT NULL CHECK(role IN ('EDITOR','VIEWER')),
 digest text NOT NULL UNIQUE, expires_at timestamptz NOT NULL,
 UNIQUE(workspace_id,email)
);
CREATE TABLE access_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, occurred timestamptz NOT NULL DEFAULT now(),
 workspace_id uuid NOT NULL REFERENCES workspace(id), actor uuid NOT NULL, action text NOT NULL, subject uuid NOT NULL
);
CREATE INDEX access_log ON access_event(workspace_id,id DESC);
CREATE TABLE site_admin (user_id uuid PRIMARY KEY REFERENCES app_user(id));
CREATE TABLE admin_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, occurred timestamptz NOT NULL DEFAULT now(),
 actor uuid NOT NULL, action text NOT NULL, detail text NOT NULL
);
CREATE TABLE notice (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 message varchar(220) NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE recovery (
 user_id uuid PRIMARY KEY REFERENCES app_user(id), digest text NOT NULL UNIQUE, expires_at timestamptz NOT NULL
);
