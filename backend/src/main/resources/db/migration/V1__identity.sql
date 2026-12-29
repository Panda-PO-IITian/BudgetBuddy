CREATE TABLE app_user (
    id uuid PRIMARY KEY,
    email varchar(254) NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
    display_name varchar(60) NOT NULL CHECK (btrim(display_name) <> ''),
    password_hash varchar(255) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspace (
    id uuid PRIMARY KEY,
    name varchar(80) NOT NULL CHECK (btrim(name) <> ''),
    currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
    timezone text NOT NULL DEFAULT 'Asia/Kolkata',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE membership (
    workspace_id uuid NOT NULL REFERENCES workspace(id),
    user_id uuid NOT NULL REFERENCES app_user(id),
    role varchar(10) NOT NULL CHECK (role IN ('OWNER','EDITOR','VIEWER')),
    PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX membership_by_user ON membership(user_id);
CREATE UNIQUE INDEX workspace_single_owner ON membership(workspace_id) WHERE role='OWNER';

CREATE TABLE account (
    workspace_id uuid NOT NULL REFERENCES workspace(id),
    id uuid NOT NULL,
    name varchar(60) NOT NULL,
    kind varchar(12) NOT NULL CHECK (kind IN ('CASH','BANK')),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,name)
);
