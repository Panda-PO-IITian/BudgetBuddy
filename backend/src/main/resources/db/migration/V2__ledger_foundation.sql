-- Every foreign key to an account or entry includes its workspace.
CREATE TABLE ledger_entry (
    workspace_id uuid NOT NULL REFERENCES workspace(id),
    id uuid NOT NULL,
    created_by uuid NOT NULL REFERENCES app_user(id),
    request_key uuid NOT NULL,
    kind varchar(12) NOT NULL CHECK (kind IN ('INCOME','EXPENSE')),
    category varchar(40) NOT NULL CHECK (btrim(category) <> ''),
    note varchar(120) NOT NULL DEFAULT '',
    posted_on date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,created_by,request_key)
);
CREATE INDEX ledger_month ON ledger_entry(workspace_id,posted_on DESC,created_at DESC);

CREATE TABLE posting (
    workspace_id uuid NOT NULL,
    entry_id uuid NOT NULL,
    account_id uuid NOT NULL,
    amount numeric(19,2) NOT NULL CHECK (amount <> 0),
    PRIMARY KEY (workspace_id,entry_id,account_id),
    FOREIGN KEY (workspace_id,entry_id) REFERENCES ledger_entry(workspace_id,id),
    FOREIGN KEY (workspace_id,account_id) REFERENCES account(workspace_id,id)
);
CREATE INDEX posting_by_account ON posting(workspace_id,account_id);
