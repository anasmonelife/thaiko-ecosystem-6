<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Roles live in `public.user_roles` and are checked with `has_role` / `is_admin_user`; never on profiles or in client storage. Why: prevents privilege escalation.
- Staff accounts are created only by the `createStaff` server function, which checks the caller's roles with `canCreateRole` (src/lib/roles.ts) before using the service-role client. Why: there is no public sign-up, and the browser must not hold elevated access.
- Signed-in pages live under `src/routes/_authenticated/`; server functions get the bearer token from `attachSupabaseAuth` in `src/start.ts`. Why: the session lives in the browser, so the gate is client-only.
- UI copy is Malayalam first with the English term alongside. Why: project specification.
