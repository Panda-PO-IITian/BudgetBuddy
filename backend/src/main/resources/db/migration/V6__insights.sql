CREATE TABLE import_marker (
 workspace_id uuid NOT NULL, account_id uuid NOT NULL, entry_id uuid NOT NULL,
 bank_ref varchar(100), merchant varchar(120) NOT NULL, posted_on date NOT NULL, delta numeric(19,2) NOT NULL,
 PRIMARY KEY(workspace_id,entry_id),
 FOREIGN KEY(workspace_id,account_id) REFERENCES account(workspace_id,id),
 FOREIGN KEY(workspace_id,entry_id) REFERENCES ledger_entry(workspace_id,id),
 UNIQUE(workspace_id,account_id,bank_ref)
);
CREATE INDEX import_match ON import_marker(workspace_id,account_id,posted_on,delta);
CREATE TABLE label_rule (
 workspace_id uuid REFERENCES workspace(id), kind varchar(12), merchant varchar(120),
 category varchar(40) NOT NULL, PRIMARY KEY(workspace_id,kind,merchant)
);
CREATE TABLE recurring_item (
 workspace_id uuid NOT NULL, id uuid NOT NULL, account_id uuid NOT NULL,
 kind varchar(12) NOT NULL CHECK(kind IN ('INCOME','EXPENSE')), amount numeric(19,2) NOT NULL CHECK(amount>0),
 category varchar(40) NOT NULL, note varchar(120) NOT NULL, anchor date NOT NULL,
 due date NOT NULL, interval_months int NOT NULL CHECK(interval_months IN (1,12)),
 active boolean NOT NULL DEFAULT true, PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,account_id) REFERENCES account(workspace_id,id)
);
CREATE TABLE recurring_resolution (
 workspace_id uuid NOT NULL, item_id uuid NOT NULL, due date NOT NULL,
 action varchar(10) NOT NULL, entry_id uuid, actor uuid NOT NULL REFERENCES app_user(id),
 PRIMARY KEY(workspace_id,item_id,due),
 FOREIGN KEY(workspace_id,item_id) REFERENCES recurring_item(workspace_id,id),
 FOREIGN KEY(workspace_id,entry_id) REFERENCES ledger_entry(workspace_id,id)
);
CREATE TABLE trend_review (
 workspace_id uuid REFERENCES workspace(id), period date, category varchar(40),
 PRIMARY KEY(workspace_id,period,category)
);
