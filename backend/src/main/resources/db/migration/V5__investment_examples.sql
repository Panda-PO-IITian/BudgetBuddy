-- Reference data is versioned by source and date. Add a migration for each revision.
CREATE TABLE investment_reference (
 code text NOT NULL, effective date NOT NULL, checked date NOT NULL,
 label text NOT NULL, value numeric(12,4) NOT NULL, unit text NOT NULL,
 source text NOT NULL, url text NOT NULL, PRIMARY KEY(code,effective)
);
INSERT INTO investment_reference VALUES
 ('FD12','2025-12-15','2026-12-28','Retail term deposit · 1 to under 2 years · general public below ₹3 crore',6.25,'percent','State Bank of India','https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits'),
 ('NAV','2025-10-31','2026-12-28','SBI Nifty Index Fund · Direct Growth',238.8718,'NAV','SBI Mutual Fund','https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-nifty-index-fund-factsheet-october-2025.pdf'),
 ('NAV','2025-12-31','2026-12-28','SBI Nifty Index Fund · Direct Growth',242.6684,'NAV','SBI Mutual Fund','https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-nifty-index-fund-factsheet-december-2025.pdf');
CREATE TABLE investment_example (
 workspace_id uuid REFERENCES workspace(id), id uuid NOT NULL,
 recorded_by uuid NOT NULL REFERENCES app_user(id),
 title varchar(52) NOT NULL, as_of date NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 version text NOT NULL, inputs jsonb NOT NULL, outcome jsonb NOT NULL,
 PRIMARY KEY(workspace_id,id)
);
