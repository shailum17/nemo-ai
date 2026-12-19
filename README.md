# Nemo

A personal finance prototype for Android, iOS and the web. Nemo turns a monthly plan and recorded transactions into a running balance, a spending breakdown and answers to questions about the numbers.

## Run locally

Use Node 24 LTS or newer and npm. Run these from the repository root.

```sh
npm ci
npm run dev:server
```

In another terminal run `npm run dev:web` and open the URL printed by Expo. The default API listens at `http://127.0.0.1:8080`. Open the web preview on the same computer. If localhost resolves only to IPv6, set `EXPO_PUBLIC_API_URL=http://127.0.0.1:8080` in `apps/mobile/.env`. The server allows loopback web origins by default.

Choose **Try demo** for an isolated sample account with three months of activity. Logging out removes that demo account. Choose **Get started** to create a persistent local account. Local mode needs no cloud keys. Use fictional data. SQLite stores prototype data in `apps/server/nemo.sqlite`.

## Mobile

Run `npm run dev:mobile` to start Metro. Use a development build for speech recognition and native reminders. For a phone, set `EXPO_PUBLIC_API_URL` to an HTTPS API the phone can reach. Loopback on a phone points at the phone itself. For trusted LAN development you can set the server's `HOST` to your LAN address and use that address in the app, subject to platform HTTP and firewall restrictions.

The Expo configuration includes the `nemo` scheme, app icon, splash and Android package `com.nemo.finance`. From `apps/mobile`, link your own Expo project, configure its preview environment with the public API URL and any public Supabase settings, then run the chosen profile.

```sh
npx eas-cli build --platform android --profile development
npx eas-cli build --platform android --profile preview
```

The preview profile requests an APK. Running a cloud build uploads the project to Expo. Keep service credentials out of the app and build context. A Metro export tests bundling only. For a walkthrough see [the demo script](docs/demo-script.md).

## What to try

- For a new account, use [the fictional bank statement](output/pdf/nemo-demo.pdf). Run `npm run sample` to regenerate it for the current month. The generator checks all 14 rows against the real parser. Expect ₹92,000 in, ₹42,358 out and a ₹49,642 net change. Avoid importing it into the pre-populated demo, which already contains similar entries.
- Sign up, switch between spoken and typed answers, and edit a section from the review screen. A short debounce saves changes to the API. Leave unknown amounts blank.
- Upload a text PDF during onboarding or from Money. Review its first page and correct the suggested dates, amounts, directions and categories. Matching entries already saved are skipped. A PDF is processed in memory on the server. Only confirmed rows and opening balances enter the ledger.
- To include money already in your account, open **Money → Month → Opening balance**. Enter the amount before the first transaction of that month. For multiple accounts, use their combined opening amount. A single-month PDF with consistent running balances starting on day one can suggest a value for you to confirm. You can set the amount later without importing again.
- If many payments appear under Other, tap them in Money to assign categories. Chat can total UPI and bank transfers from their descriptions, but the payment method alone does not establish what you bought.
- Tap a chart segment to filter transactions. Add, change or delete entries, compare months, and set overall and category budgets. Plan tracks savings goals independently of cash transfers.
- Ask Nemo about spending, then ask “And last month?” Continue or delete saved conversations. Me contains account, profile, privacy and reminder controls.

## Architecture

```mermaid
flowchart LR
  M[Expo Router and React Native] --> A[Fastify API]
  M --> F[Shared Zod schemas and finance calculations]
  A --> F
  A --> D[(SQLite or Supabase)]
  A --> P[PDF extraction and preview]
  A -. optional intent selection .-> L[Language model]
  M --> N[Local reminders and speech services]
```

The API validates a session for each protected request. Local accounts use salted password hashes and expiring random session tokens. Native clients store credentials in SecureStore. The web preview uses browser storage. The server persists one versioned workspace per user. A stale write returns HTTP 409. Reloading the saved copy discards conflicting unsaved changes.

All amounts use integer minor units. Home and chat share the same calculation. A confirmed monthly opening balance plus recorded credits minus spending and transfers to savings gives the recorded balance. Each month has its own opening amount, including zero. The opening amount never counts as income. Imported months without a starting amount show the change for the month and prompt you to add the balance before calculating daily spending room.

Without an opening balance, actual income replaces planned income once a credit exists. Spending follows the same rule separately. Past months only show recorded activity. A partial ledger cannot predict unrecorded bills. The daily amount divides the smaller of the remaining balance or remaining overall budget by the remaining calendar days, floored at zero. Transfers to savings reduce the available balance without counting as ordinary spending. Frequency labels do not create future transactions. Currency selection changes display units without conversion.

## Optional integrations

Copy the relevant `.env.example` files to `.env` in each app. Restart the processes after editing them.

| Location | Variables | Purpose |
| --- | --- | --- |
| Mobile | `EXPO_PUBLIC_API_URL` | Reachable API origin without a trailing slash |
| Server | `HOST`, `PORT`, `WEB_ORIGIN`, `DB_PATH` | Bind address, port, allowed web origin and SQLite location |
| Mobile | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Cloud authentication |
| Server | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Verify Supabase sessions and access the authenticated user's workspace |
| Server | `AI_API_KEY`, `AI_ENDPOINT`, `AI_MODEL` | Optional OpenAI-compatible chat completions endpoint for question classification |

To enable cloud accounts, apply [the migration](supabase/migrations/0001_init.sql) once and configure both apps against the same project. The migration adds a profile trigger and row-level security. Clients can read their own row. The API validates updates using the authenticated user ID. The cloud setup uses a JSON workspace instead of separate financial tables. It does not retain PDFs. Configure Supabase email redirects for recovery through the web preview. Password reset by email is unavailable in local mode.

With no AI key, question routing uses local rules. A configured model receives the question and prior intent, then selects a validated operation. The application computes the numbers and writes the answer from that operation. The model does not receive the statement or the full ledger. Recognition is limited to supported intents and follow-ups. The speech service may process audio remotely.

## Deployment and checks

For an existing **Render Node.js web service**, leave Root Directory blank so npm can find both workspaces. Use these settings in the Render dashboard.

| Setting | Value |
| --- | --- |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start -w @nemo/server` |
| Health Check Path | `/health` |

The API binds to `0.0.0.0` when Render sets `RENDER=true` and reads the port from `PORT`. Local runs default to `127.0.0.1:8080`. Keep the development watcher (`npm run dev:server`) for local use. Configure the server environment variables above in Render, then deploy and open `/health` on the public service URL. The `cloud` and `ai` flags indicate that credentials are configured. Test sign-in and chat separately.

Build the API container from the root with `docker build -f apps/server/Dockerfile -t nemo-api .`. The [Render blueprint](render.yaml) expects cloud credentials. Use persistent storage mounted at `/data` for a SQLite deployment. Check `GET /health` before configuring the mobile app. Avoid real financial information in this prototype.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start -w @nemo/server
```

Tests cover workflow isolation, forecasts, the eight prompts, conversational context, PDF rendering, correction of an uploaded transaction and the resulting budget crossing. From `apps/mobile` run `npx expo export --platform android --platform web` for bundle validation.

The parser handles common date-first text layouts with signed amounts, debit and credit markers or running balances. It cannot read scanned or encrypted statements, and ambiguous columns require review. Uploads are capped at 8 MB and 40 pages. Device reminders are local. Weekly budget and savings reminders and a monthly recap open the appropriate screen. Threshold alerts are generated when the running app observes a crossing. Test microphone access, notification delivery and cold starts on a physical device before recording.

The mascot references in `apps/mobile/assets/nemo` come from the [Nemo assignment](https://humanity-founders.notion.site/hackathon-assignment-nemo-ai?pvs=143). The animated artwork is generated by the SVG component. To regenerate the icons, run `npx tsx scripts/icon.ts` from `apps/mobile`.
