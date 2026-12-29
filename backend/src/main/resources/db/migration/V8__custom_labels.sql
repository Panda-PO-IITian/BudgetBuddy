-- Keep legacy labels selectable until a member explicitly removes them.
-- Transaction history retains the original category independently.
INSERT INTO custom_label(workspace_id,kind,name)
SELECT workspace_id,kind,min(category)
FROM ledger_entry
WHERE (kind='INCOME' AND lower(category) NOT IN ('salary','freelance','pocket money','other'))
   OR (kind='EXPENSE' AND lower(category) NOT IN ('food','transport','housing','shopping','health','education','other'))
GROUP BY workspace_id,kind,lower(category)
ON CONFLICT DO NOTHING;
