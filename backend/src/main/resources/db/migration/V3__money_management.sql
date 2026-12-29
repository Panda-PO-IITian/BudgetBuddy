ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry
 ADD CHECK (kind IN ('INCOME','EXPENSE','TRANSFER','ADJUSTMENT','REFUND')),
 ADD reversed_at timestamptz, ADD reversed_by uuid REFERENCES app_user(id),
 ADD reversal_reason varchar(120), ADD replaces uuid, ADD refund_of uuid, ADD request_data jsonb,
 ADD FOREIGN KEY (workspace_id,replaces) REFERENCES ledger_entry(workspace_id,id),
 ADD FOREIGN KEY (workspace_id,refund_of) REFERENCES ledger_entry(workspace_id,id),
 ADD UNIQUE (workspace_id,replaces),
 ADD CHECK ((kind='REFUND')=(refund_of IS NOT NULL)),
 ADD CHECK ((reversed_at IS NULL)=(reversed_by IS NULL));
CREATE INDEX ledger_refunds ON ledger_entry(workspace_id,refund_of) WHERE refund_of IS NOT NULL;

CREATE TABLE custom_label (
 workspace_id uuid NOT NULL REFERENCES workspace(id),
 kind text NOT NULL CHECK(kind IN ('INCOME','EXPENSE')),
 name varchar(40) NOT NULL CHECK(btrim(name)<>''),
 PRIMARY KEY(workspace_id,kind,name)
);
CREATE UNIQUE INDEX label_ignore_case ON custom_label(workspace_id,kind,lower(name));

-- An empty category represents a limit across all expenses.
CREATE TABLE monthly_budget (
 workspace_id uuid NOT NULL REFERENCES workspace(id),
 month_start date NOT NULL CHECK(extract(day FROM month_start)=1),
 category varchar(40) NOT NULL,
 cap numeric(19,2) NOT NULL CHECK(cap>=0),
 warn_at int NOT NULL CHECK(warn_at BETWEEN 1 AND 100),
 PRIMARY KEY(workspace_id,month_start,category)
);

-- Only one row per logical event, even when it has two postings.
CREATE VIEW ledger_history AS
SELECT e.workspace_id,e.id,e.kind,e.category,e.note,e.posted_on,e.created_at,
 e.replaces,e.refund_of,e.reversal_reason,e.reversed_at IS NOT NULL AS reversed,
 p.account_id,a.name AS account_name,p.amount::text AS delta,abs(p.amount)::text AS amount,
 dest.account_id AS destination_id,b.name AS destination_name,
 CASE WHEN e.kind='EXPENSE' THEN (abs(p.amount)-COALESCE((
   SELECT sum(rp.amount) FROM ledger_entry r JOIN posting rp
    ON rp.workspace_id=r.workspace_id AND rp.entry_id=r.id
    WHERE r.workspace_id=e.workspace_id AND r.refund_of=e.id AND r.reversed_at IS NULL
 ),0))::text END AS refundable
FROM ledger_entry e
JOIN posting p ON p.workspace_id=e.workspace_id AND p.entry_id=e.id AND (e.kind<>'TRANSFER' OR p.amount<0)
JOIN account a ON a.workspace_id=p.workspace_id AND a.id=p.account_id
LEFT JOIN posting dest ON dest.workspace_id=e.workspace_id AND dest.entry_id=e.id AND dest.amount>0 AND e.kind='TRANSFER'
LEFT JOIN account b ON b.workspace_id=dest.workspace_id AND b.id=dest.account_id;
