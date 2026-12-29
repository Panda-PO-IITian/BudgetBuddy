-- Run with psql against a disposable test database. Keep the fixture isolated.
\set ON_ERROR_STOP on
DO $$
BEGIN
 IF right(current_database(),5) <> '_test' THEN
  RAISE EXCEPTION 'Select a database whose name ends in _test';
 END IF;
END $$;
BEGIN;
CREATE SCHEMA upgrade_fixture;
SET LOCAL search_path TO upgrade_fixture;
\ir ../backend/src/main/resources/db/migration/V1__identity.sql
\ir ../backend/src/main/resources/db/migration/V2__ledger_foundation.sql
INSERT INTO app_user(id,email,display_name,password_hash) VALUES(gen_random_uuid(),'fixture@example.org','Test','fixture');
INSERT INTO workspace(id,name) VALUES(gen_random_uuid(),'Legacy');
INSERT INTO account SELECT id,gen_random_uuid(),'Cash','CASH' FROM workspace;
INSERT INTO ledger_entry(workspace_id,id,created_by,request_key,kind,category,note,posted_on)
 SELECT w.id,gen_random_uuid(),u.id,gen_random_uuid(),'EXPENSE','Food','Legacy lunch','2024-02-29' FROM workspace w CROSS JOIN app_user u;
INSERT INTO posting SELECT e.workspace_id,e.id,a.id,-500.25 FROM ledger_entry e JOIN account a ON a.workspace_id=e.workspace_id;
\ir ../backend/src/main/resources/db/migration/V3__money_management.sql
\ir ../backend/src/main/resources/db/migration/V4__savings_plans.sql
\ir ../backend/src/main/resources/db/migration/V5__investment_examples.sql
\ir ../backend/src/main/resources/db/migration/V6__insights.sql
\ir ../backend/src/main/resources/db/migration/V7__sharing.sql
\ir ../backend/src/main/resources/db/migration/V8__custom_labels.sql
\ir ../backend/src/main/resources/db/migration/V9__community.sql
DO $$
BEGIN
 IF EXISTS (SELECT FROM savings_plan) THEN
  RAISE EXCEPTION 'Unexpected goals during upgrade';
 END IF;
 IF NOT EXISTS (SELECT FROM ledger_history WHERE posted_on=DATE '2024-02-29' AND note='Legacy lunch' AND delta='-500.25' AND refundable='500.25' AND NOT reversed) THEN
 RAISE EXCEPTION 'Legacy entry missing';
 END IF;
END $$;
ROLLBACK;
