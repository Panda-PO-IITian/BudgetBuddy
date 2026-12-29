# Households, account controls and offline use

## Try a family budget

Start the app as described in the [setup guide](../README.md). Use two different browser profiles or a regular and private window. Ordinary tabs in the same profile share a sign-in session.

1. In the first window create a fictional account. Go to **Settings → Households**. Enter a name such as *Family expenses* and choose **Create household**. Check that the new workspace is active. Both balances start at zero. Your personal transactions stay in the original workspace.
2. In the second window register a different fictional email address. In the first, enter that address under **Invite a member**, choose **Viewer** and generate the code. Copy it before leaving the page. Share it privately with the intended person. This app sends no email and does not verify mailbox ownership.
3. In the second window open **Settings → Households → Join a household**. Paste the code, check the owner and role, and choose **Join household**. Everyone in the household sees your display name.
4. In the first window use **Refresh members**. Promote the viewer with **Make editor**. Refresh balances in the second window and record an expense in the shared workspace. Check that it appears for both members, then switch to the personal workspace to confirm it stays separate.
5. Remove access from the first window. A fresh request in the second window will fail for that household. Return to the personal workspace. Existing shared entries remain in place.

The owner can cancel unused invitations. Codes expire in seven days and are bound to the invited email. A replacement needs a new code. A user may own up to five households.

| Capability | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| View shared balances, plans, reports and Ask Buddy | Yes | Yes | Yes |
| Download records for a workspace they belong to | Yes | Yes | Yes |
| Post entries, import, edit budgets and save plans | Yes | Yes | No |
| Invite, change roles, remove a member, view access history | Yes | No | No |
| Leave the household while it remains active | No | Yes | Yes |

Shared access covers the entire household ledger, including previous entries. Revocation affects future requests. It cannot recall files already downloaded. Changes appear on refresh. Personal workspaces cannot accept members.

## Account controls

Open **Settings → My account**. Each action checks the current password.

- **Download account data** saves a private JSON file. It includes account details, ledger entries, postings, labels, budgets, import matching data, schedules and planning records for current workspaces. It omits password hashes, login state, recovery secrets, unused invitation codes and server retry payloads. This is a data export. Use a database backup for restoring a complete installation.
- **Create recovery link** generates a private link for use on the same installation. Save it somewhere secure before losing access. It can be used once within 24 hours. Another link replaces it. The app removes the token from the address bar when the page opens. Completing a reset invalidates existing logins. Without a valid link there is no self-service forgotten-password flow.
- **Review permanent deletion** requires the current password, the word DELETE and a confirmation. Export first if needed. It removes the login, personal workspace and owned households. Remove other members from owned households first. Deletion leaves the shared history of other households intact. A former author may remain as a non-login identifier. Text entered in shared records and previously created exports or backups may remain. Re-registering an email creates a new account.

## Site administration

A household owner has no special site privileges. Fresh installations have no site administrators. For a local demonstration, register a dedicated fictional account. A trusted database operator can inspect the account ID before granting access. Never grant by display name.

For Docker Compose, open the local application database from the project root.

```sh
docker compose exec db psql -U bb_app -d budgetbuddy
```

In psql, replace the example identifier with the account you control. Inspect the ID and email before inserting a grant.

```sql
SELECT id, email FROM app_user WHERE email = 'operator@example.org';
INSERT INTO site_admin(user_id) VALUES ('<verified account UUID>');
```

Refresh and open **Settings → Site admin**. The three actions have a separate activity history with the operator ID and date. Administrators cannot open private workspaces using this grant.

- Clear an email's sign-in throttle after checking the request. Network limits and passwords remain unchanged.
- Publish a plain-text announcement for seven days or submit a blank one to clear it. Keep announcements free of personal information.
- Add a dated FD observation after verifying the linked source, deposit term and rate. Existing dates cannot be overwritten. The app does not verify the rate itself. Previously saved scenarios keep their original inputs.

To remove the grant, including before deleting an operator account, run the following with the same verified ID.

```sql
DELETE FROM site_admin WHERE user_id = '<verified account UUID>';
```

## Install and retry

Use the built application on the loopback address in the setup guide. For a public deployment the app needs HTTPS. Use **Install Budget Buddy** when offered, or the browser's installation menu. Availability depends on the browser and device. The development server does not register the production worker.

After a successful online start, close and reopen the app offline and choose **Try the demo**. Only the public interface, local icons, fonts, scripts, stylesheet and fictional sample CSV are in the offline cache. The demo resets on reload. Sign-in and all personal or shared data require the backend. After an upgrade close older windows and reopen online to activate the new cache.

Slow startup displays a retry action and access to the sample. If a transaction response is lost, keep the form open and retry it unchanged. That request reuses its ID. If the page has reloaded or the details changed, check transaction history before submitting again.
