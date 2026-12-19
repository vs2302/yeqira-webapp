# yeqira-webapp

Client portal for Yeqira, the multi-tenant WhatsApp customer support agent. Business owners and
staff sign in here to see what the agent handled, answer conversations it handed over, and set
it up.

The agent backend (WhatsApp gateway, worker, internal API) lives in **yeqira-agent**
(local folder `../yeqira_orchestrator`). The admin console for the Yeqira team is a separate app,
not built yet.

## How it fits together

```text
Browser ──> yeqira-webapp (Next.js, :3100) ──> yeqira-agent internal API (:3002, private)
                 │                                      │
                 v                                      v
        Webapp PostgreSQL                        Agent PostgreSQL
   (tenants, users, audit_log)     (conversations, messages, handoffs, usage, ...)
```

- The webapp never touches the agent database. Everything about conversations comes through the
  agent's versioned internal API (`src/lib/agent.ts`), called only from the server. The service
  token never reaches the browser.
- Each webapp tenant has an `agent_ref`: its `external_tenant_id` in the agent.
- Logins: email + password (scrypt), signed `HttpOnly` session cookie (`jose`, HS256, 7 days).
  Every request re-reads the user from the database. Roles: `owner`, `staff` (can reply), `viewer`.

## Screens

| Section | Status |
| --- | --- |
| **Dashboard** | Live: chats today, new vs returning customers, open handoffs, WhatsApp number, recent conversations |
| **Handoff inbox** | Live: conversations needing you, full transcript, reply (24-hour window rules apply), return to agent |
| **WhatsApp** | Live: connected number, status, quality rating. Connecting a number (Embedded Signup) is phase 2 |
| **Agent setup** | Phase 1 (FAQs, hours, tone, escalation contact, test chat) |
| **Stock & orders** | Phase 3. Shown only to clients without a website (`has_website = false`) |

## Run it locally

Prerequisites: Node 20.9+, and yeqira-agent set up next to this folder (it provides PostgreSQL
and the internal API).

```bash
# 1. Agent (PostgreSQL, Redis, gateway, worker, internal API)
cd ../yeqira_orchestrator && ./setup.sh --quick --start

# 2. Portal, in a second terminal
cd ../yeqira-webapp && ./setup.sh --start
```

Open **http://localhost:3100** and sign in with `owner@demo.local` / `demo-owner-123`.

To see a conversation arrive in the handoff inbox, send a fake customer message (in a third terminal):

```bash
cd ../yeqira_orchestrator
uv run python -m yeqira.cli.demo message "Hi, is the blue kurta in stock in size M?" --name "Priya"
```

The demo WhatsApp number has a fake token, so Meta rejects the agent's reply and the agent hands
the chat to you. Replies you send from the portal are rejected by Meta for the same reason; with a
real test number they are delivered.

`./setup.sh` options: `--quick` (skip checks and build), `--start` (run the dev server),
`--reset` (recreate the webapp database). It is safe to re-run.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 3100 (3000–3002 are often taken) |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | Generate route types, then `tsc --noEmit` |
| `npx eslint` | Lint |
| `npm run db:bootstrap` | Local only: create the database and role (`-- --reset` to recreate) |
| `npm run db:migrate` | Apply `migrations/*.sql` |
| `npm run db:seed` | Local only: demo tenant and owner login, synced to the agent |

## Windows notes

Windows Smart App Control blocks Next.js's unsigned native compiler (`@next/swc-win32-x64-msvc`).
So the project builds with **webpack + the WebAssembly SWC compiler** (`--webpack` in the
scripts, `@next/swc-wasm-nodejs`, copied into place by `scripts/prepare-swc-wasm.mjs` on
`npm install`). Tailwind runs through PostCSS. Builds are slower than with Turbopack but work
everywhere.

## Not done yet

- Row-level security in the webapp database (the agent database has it; here every query is
  scoped by the session's tenant in code).
- Password reset, invitations, staff management, MFA.
- Admin console (separate app, separate auth).
- Everything marked phase 1+ above.
