# The Solo Passenger — publish for ₹0
**Version 1.0 · December 2026 · Gourab Dandapat**

This guide explains how to configure a new copy of the production source using your own accounts. The public source excludes credentials, live configuration, private records and backup files.

## 1. What you are getting

- Responsive Atlas, world map/globe, visited-country progress, country history, repeat entry passport, individual journeys/route stops and manually shared location.
- Indian branding and IST clock, liquid-glass navigation, pointer effects, text animation, mobile layout, glass social cards and working profile links.
- Public readers need no login; the owner has a separate dashboard and account. Your records live in a cloud database after setup. You can update or publish from another device without touching code.
- Private drafts, explicit Publish changes, emergency Hide current location, cloud revision checks, JSON backup export/restore, private contact inbox, optional email notifications.
- Artwork and profile-reference images from the live site are not included in the public source package. Enable optional licensed artwork in your local configuration only after providing your own authorized assets. Profile figures are dated snapshots, not live counts.

### Architecture
```
Public visitor ──> Cloudflare Pages (website) ──> Supabase published snapshot (read only)
Gourab /admin ───> Supabase Auth + TOTP (2FA) ──> private draft
                               │
                         Publish changes
                               ▼
                       Public snapshot
Visitor contact ──> Cloudflare Turnstile + Pages Function ──> private contact inbox
                                                          └──> optional signed Google Apps Script email
```
No Next.js server or VPS is needed; the existing design is static HTML/CSS/JS. Supabase provides managed authentication and Postgres; Cloudflare runs the small contact endpoint. The data model uses one private JSON draft and one public snapshot, appropriate to a personal atlas. If you eventually need multiple editors, galleries, per-trip revisions or heavy analytics, migrate to normalized tables and storage.

## 2. Expected cost
| Service | Free tier used | Cost to begin |
|---|---|---:|
| Cloudflare Pages | Static hosting and HTTPS; free pages.dev address | ₹0 |
| Supabase | Free project; 500 MB database, TOTP authentication; up to two active free projects | ₹0 |
| Turnstile | Free widget and server-side verification | ₹0 |
| Brevo (optional) | Free plan currently includes 300 email sends per day; verified sender/transactional service needed | ₹0 within limits |
| GitHub (optional) | Source repository | ₹0 |
| Custom domain | Not required | Not included |

Important: these are provider free plans, not a guarantee of permanent free operation. Supabase may pause projects with low activity after about a week, free plans lack downloadable automatic backups, and quotas/policies can change. Resume from its dashboard if paused. Cloudflare Pages Function requests count toward the Workers free limit, currently 100,000 per day shared with other Workers. Cloudflare static requests are free. Do NOT upgrade or enter a paid plan. A custom .com domain generally costs money, so use the free pages.dev address. Email delivery depends on sender verification/provider policy, not just code; the inbox works without paid SMTP. Review the linked pricing pages before sign-up.

## 3. Open the source on your Mac
1. Clone the repository or download its source archive. Open the project folder in VS Code.
2. Install Node.js 22 LTS or newer if needed, from https://nodejs.org/. In Terminal, verify:
   ```sh
   node -v
   npm -v
   ```
3. Open Terminal in the extracted folder (the folder containing package.json, dist, database and functions). Run:
   ```sh
   npm ci
   npm run build
   npm test
   npm run dev
   ```
4. Open http://127.0.0.1:8080/ in a normal browser. The app will honestly show **Setup required** and zero records until you connect Supabase. Click Owner access: the login page explains that the backend needs configuration. Stop the server with Control+C. No dummy data is published and the unconfigured contact form is disabled.

The editable source in dist is included; npm run build creates the generated bundles. Build again when editing source. The build script compiles the pinned official Supabase client, then content-hashes the CSS and JS bundles. Do not directly edit generated bundle files.

## 4. Create your free database and owner login
1. Visit https://supabase.com/dashboard and create/sign into **your own account**.
2. Create a **Free** project (for example solo-passenger), preferably choosing an appropriate Asia region. Save the database password in your password manager. Do not put it in code.
3. Open **SQL Editor → New query**, open the included `database/setup.sql` in VS Code, copy the entire SQL and run it once in this new project. It creates all tables, permissions, owner policies, secure publication functions and private contact inbox. Avoid running it on a database containing unrelated data.
4. In **Authentication → Users**, choose Add user/Create user, set your own email and a strong unique password, and confirm the account you personally control as appropriate. Copy that user's UUID from the user list. Create only your one owner account.
5. In the SQL editor, run the following, replacing the placeholder entirely with the UUID of YOUR new auth user:
   ```sql
   insert into public.atlas_owners (user_id)
   values ('YOUR-OWNER-USER-UUID'::uuid);
   ```
   To check the allowlist, run `select user_id from public.atlas_owners;` in the SQL editor. There should be precisely one row. Do not allow your visitors to register or edit this list.
6. In **Authentication → Sign In / Providers → General configuration**, disable **Allow new users to sign up** and disable anonymous sign-ins. Ensure app authenticator (TOTP) MFA enrollment/challenge is enabled. No SMS plan is necessary.
7. Enable MFA for your SUPABASE account itself too, separately from the atlas login. Keep recovery information offline, and enroll a second independent authenticator if desired through supported account recovery/administration. Supabase Auth has no built-in recovery codes for app MFA; if you lose the only factor, you need to use your project dashboard/admin recovery to remove the lost factor and re-enroll. Never email or share the setup QR/secret.
8. Open the project's Connect dialog or Settings → API Keys: copy the project URL, e.g. https://YOURPROJECT.supabase.co, and the **publishable** key that starts with `sb_publishable_`. The secret key starts with `sb_secret_` and is NOT for the browser.
9. Edit ONLY `dist/site-config.js` (generated from `dist/site-config.example.js` on first build and excluded from Git):
   ```js
   window.ATLAS_CONFIG = Object.freeze({
     supabaseUrl: 'https://YOURPROJECT.supabase.co',
     supabasePublishableKey: 'sb_publishable_YOUR_PUBLIC_KEY',
     contactEnabled: false,
     licensedArtwork: false
   });
   ```
   Save it. Do not paste passwords, the secret key or access tokens here. The publishable key is intended for browsers; security is enforced in the database.
10. Run `npm run build` and `npm run dev` again. Open the local homepage and the Owner access button. Log into the owner account. First login prompts you to scan the QR with your authenticator app (or enter its key manually); enter the six-digit code. Every new login requires MFA. Sessions are deliberately kept in memory: refresh or navigate away from the admin page and you may need to sign in again.
11. Try creating one private test visit, then switch to an incognito browser tab on the public home page; it must NOT show the test visit until you explicitly publish. Delete any test records before sharing the real site. If login works but draft permission is denied, check the allowlisted UUID and AAL2 verification rather than relaxing RLS.

## 5. Publish on Cloudflare Pages
You can use the free subdomain without buying a domain. The CLI method is recommended for this package because the contact API needs the included functions directory.

1. Create your own free account at https://dash.cloudflare.com/ and open Workers & Pages. Do not select a paid Workers plan.
2. From the project folder, stop the local server and run:
   ```sh
   npx wrangler@4 login
   ```
   Approve the authorization in your browser yourself. Never share the login token.
3. Choose a unique lowercase project name, replacing `the-solo-passenger` below if unavailable:
   ```sh
   npx wrangler@4 pages project create the-solo-passenger --production-branch main
   npm run build
   DEPLOY_DIR=$(npm run --silent prepare:deploy)
   npx wrangler@4 pages deploy "$DEPLOY_DIR" --project-name the-solo-passenger --branch main
   ```
   If Wrangler prompts for a project or account, select your free project. Run deployment **from this project's root**, not from inside dist; Wrangler will discover functions/api/contact.js. The CLI gives your real URL, normally https://the-solo-passenger.pages.dev (or your chosen name).
4. In Supabase Authentication URL Configuration, set Site URL to the deployed HTTPS URL. Use only exact redirect URLs needed for your account recovery. The password/TOTP login itself does not depend on a redirect.
5. Open the live URL in incognito. Check Atlas, Journeys, Passport, social links, mobile viewport and Owner access. The public website is readable without authentication; the owner dashboard exposes no draft until the authorized account has completed 2FA. The URL `/admin` is NOT a secret or security barrier.
6. Do not paste your private reference artwork folder, database password, account credentials or draft backups into hosting. Use the allowlisted staging command above; do not upload the entire editable dist directory. Wrangler compiles the Pages Function from the project root. For a public source repository, commit only reviewed files. Do not commit ignored local configuration, runtime secrets or backups. A fresh-clone build is intentionally unconfigured; populate its local configuration privately before deployment. Keep runtime secrets in Cloudflare settings, not Git.

For the first release leave contact disabled until Step 6 is complete. The site can display all published travel information without the contact service. No code changes or redeployment are required for ordinary travel updates after this initial setup.

## 6. Activate the real contact form for free
The form safely stays unavailable until configured. It stores messages in your secure dashboard inbox first. Optional email forwarding is below. No visitor message is transmitted until they submit.

### A. Protect submissions
1. Cloudflare dashboard → Turnstile → Add widget. Choose a name such as solo-passenger-contact, enter the exact hostname of the deployed pages.dev address (no protocol), use Managed mode, and create it.
2. Copy the Turnstile site key (public) and secret key (private).
3. Cloudflare Workers & Pages → your Pages project → Settings → Variables and Secrets (production). Add the following (use Secret types for private values, even where a UI uses a slightly different label):

| Name | Value |
|---|---|
| CONTACT_SUPABASE_URL | Same Supabase project URL |
| CONTACT_SUPABASE_SECRET | Supabase **secret** key with sb_secret_ prefix; server only |
| TURNSTILE_SITE_KEY | Public widget site key |
| TURNSTILE_SECRET | Private widget secret key |
| CONTACT_RATE_SECRET | A random secret of at least 32 characters |

Generate CONTACT_RATE_SECRET in Terminal: `openssl rand -hex 32`. Paste it into the Cloudflare secret UI. Never put any of these secrets in JS, a repository, a public screenshot, or chat. If a provider credential is exposed, revoke/rotate immediately.
4. In `dist/site-config.js`, set `contactEnabled: true`. Rebuild/redeploy:
   ```sh
   npm run build
   DEPLOY_DIR=$(npm run --silent prepare:deploy)
   npx wrangler@4 pages deploy "$DEPLOY_DIR" --project-name the-solo-passenger --branch main
   ```
5. Open the live contact form. Complete Turnstile yourself and submit a harmless test with your own reply address. After a successful request, the paper-plane flies and the message appears in Owner access → Contact inbox. Test in incognito that the owner inbox is inaccessible; do not try to defeat the CAPTCHA. If it fails, inspect production variables, hostname, Cloudflare function logs and Supabase schema. Never disable server verification.
6. The server checks origin, body length, fields, CAPTCHA token, hostname/action, and limits submission to 5 per IP-derived HMAC per 24 hours and 100 messages overall per 24 hours. No raw IP is stored by the application; providers may process IPs independently. The inbox persists even if email delivery fails. The owner can delete messages. It is good practice to add a privacy notice with your actual retention policy and contact details before launch.

### B. Optional email notifications
1. Create a free account at https://www.brevo.com/. Verify the sender and enable transactional emailing. With a personal free email address, provider verification/deliverability may be limited or the sender may be rewritten. You don't need to buy a domain to keep the private inbox feature working. Do not enable paid add-ons.
2. Create a Brevo API key from SMTP & API settings. Add these Cloudflare runtime **secrets**, not source code:
   - BREVO_API_KEY: key for transactional email.
   - CONTACT_FROM: a sender accepted and verified by Brevo.
   - CONTACT_TO: YOUR email address you want contact submissions delivered to.
3. Deploy again if Cloudflare requires it to apply runtime settings. Submit one test through the live form yourself; confirm the dashboard copy and email arrival. Check Spam/Promotions if necessary.
4. The API always sends to the fixed configured recipient, never an arbitrary address supplied by a visitor. Visitor email becomes Reply-To. The UI reports the message reached the private inbox on success, not guaranteed email delivery. If Brevo declines free sender approval or rate-limits, keep the inbox and leave email unset. There is no required paid alternative.

## 7. Using your website after setup
- Open the site, select Owner access, sign in and verify 2FA.
- **Country visits:** log the country, entry/exit date, origin, mode and entry/exit points. Repeated entries count separately but don't add to the unique-country total.
- **Trips & stops:** use Add 5 example itineraries to append five curated illustrative routes to the private draft (Japan, Thailand, Singapore/Malaysia, Switzerland, India). No actual travel statistics or visits are added. Publish only after reviewing them; edit or delete normally. Example itineraries remain distinct from verified travel records. To record actual travel, create a new trip. Create a named trip and status; add, reorder, edit or delete city stops with city-centre coordinates. Routes are schematic links between stops, not actual roads or railway tracks. Use completed journey photos/links in your descriptions or social profiles only if appropriate.
- **Current location:** manually enter a city, country and city-centre coordinates, or choose hidden. Public coordinates are rounded to one decimal (~11 km north/south) and future-dated stops/entries are filtered on publish. Do not enter home/hotel coordinates, passport details, boarding-pass QR codes or planned accommodation. Text you mark as publication-ready can still reveal things, so review before publishing; visit notes are intentionally private.
- **Settings & data:** edit map color and social URLs, supply licensed HTTPS profile image URLs if desired, and export a private backup. Restore an existing JSON backup only if you intend to replace the draft. Real photo uploading, automatic follower analytics and live GPS are not implemented; no API subscription required.
- **Publish changes:** this is the explicit action that updates the public atlas. Saving only changes the private draft. If you see a stale-revision error, export any local unsaved work and reload/re-authenticate before reconciling rather than force overwriting another device's update.
- **Hide current location:** immediately clears the public location marker without publishing unrelated drafts. This does not retract already-viewed history. For solo travel, delay location updates and route entries until you've safely left the location when appropriate.
- **Contact inbox:** privately review incoming messages and reply via your own email. Delete messages you don't need.
- Sign out when finished. On a shared computer, never save your password or share the authenticator.

## 8. Security & maintenance checklist
- Keep user registration disabled, the owner allowlist limited to one UUID, and require AAL2. The database tests demonstrate anonymous, wrong-account and AAL1 denial; frontend hiding alone is not security.
- Enable MFA on Supabase and Cloudflare accounts, use a password manager, restrict access to project settings, rotate compromised keys immediately, and do not embed service keys in client-side files.
- Public/owner pages are separate documents, not a simulated login. The owner session is memory-only. HTML uses escaping, published social destinations are HTTPS, third-party embedded scripts are removed; CSP, clickjacking protection, HTTPS headers and restrictive permission policy are in dist/_headers. CSP permits inline style values used by the existing animations. It is not a guarantee against every bug.
- Use a separate preview Supabase test project if you experiment with data. The supplied tests use local PostgreSQL (PGlite) and network-mocked contact requests, not live production credentials. Check actual headers on your deployed URL and run the incognito tests before entering real data.
- Export private JSON backups at least monthly and before major updates. Keep backups encrypted/offline; never commit them. Supabase recommends separate CLI database dumps for free projects, and email inbox contents aren't included in the travel JSON export. Free plans may pause, monitor the project dashboard and quotas. Maintain a private copy of photos/assets.
- Periodically run `npm audit` and review changes before upgrading packages. Rebuild/test/deploy only for design or code changes; normal dashboard updates do not require it.
- Public launch: check your map-data licenses and the Survey of India boundary notice, and review rights for any photos, anime character, logos or third-party content. The private reference folder is intentionally not included in the public dist. No live social stats or real location are seeded.

## 9. Check results and troubleshooting
| Symptom | What to check |
|---|---|
| Setup required | Correct project URL and sb_publishable key in dist/site-config.js, then build and deploy. |
| Login works, dashboard locked | Owner UUID is in atlas_owners; TOTP must be verified. Do not turn off policies. |
| App says records unavailable | Supabase project paused, URL typo, or schema not run; check Supabase dashboard. |
| Changes aren't visible to visitors | Draft save is separate from Publish changes. Reload public view once publication succeeds. |
| Contact isn't available | ContactEnabled true, correct production secrets/site key, correct widget hostname and Pages Function deployed from project root. |
| Contact shows success but email absent | Check private inbox first; verify Brevo sender/API, quota and spam folder. |
| External social page requests login | The website linked to the original social platform; its own access rules apply. |
| Lost device/authenticator | Use your own Supabase administrator account to recover the authorized user's MFA; never weaken the database policies. |

Tested here: build and syntax checks, public empty-state browser preview, owner route setup gate, exact social links and direct YouTube navigation and automated test groups (real embedded PostgreSQL checking RLS/MFA/revision/publishing/privacy/contact permissions; contact network mocks). A new installation requires its own provider setup and end-to-end tests; the test suite does not constitute a production security audit.

## Official references (verified at preparation)
- Supabase pricing: https://supabase.com/pricing
- Supabase authentication config: https://supabase.com/docs/guides/auth/general-configuration
- Supabase TOTP: https://supabase.com/docs/guides/auth/auth-mfa/totp
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Backups: https://supabase.com/docs/guides/platform/backups
- Cloudflare Pages direct deployment: https://developers.cloudflare.com/pages/get-started/direct-upload/
- Pages Functions: https://developers.cloudflare.com/pages/functions/get-started/
- Cloudflare pricing: https://developers.cloudflare.com/pages/functions/pricing/
- Runtime secret bindings: https://developers.cloudflare.com/pages/functions/bindings/
- Turnstile: https://developers.cloudflare.com/turnstile/get-started/
- Brevo Free plan: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
- Brevo transactional email: https://developers.brevo.com/docs/send-a-transactional-email

### Alternative to Brevo: Google Apps Script
The original contact form, Turnstile and secure Supabase inbox stay unchanged.
1. Open https://script.google.com/ and create a standalone project named Solo Passenger Contact.
2. Replace Code.gs with integrations/google-email/Code.gs. In Project Settings enable the appsscript.json manifest, then replace it with the included manifest. Save.
3. Generate a 64-character random hex secret in your own terminal with `openssl rand -hex 32 | pbcopy`. In Project Settings > Script properties add CONTACT_SECRET with the clipboard value, and CONTACT_RECIPIENT with your own destination email address, then save. Never show or share the secret.
4. Run authorizeMail from the editor and personally review/authorize send-mail access. The function does not send a test email or read Gmail.
5. Deploy > New deployment > Web app; execute as yourself, access Anyone. Only valid signed server requests cause email delivery to the fixed owner address. Copy the /exec URL, not the /dev URL.
6. In the project terminal run `bash scripts/configure-google-email.sh`, paste the URL, then the same CONTACT_SECRET when prompted (hidden input). To retrieve it, copy privately from Script properties. Clear the clipboard afterwards. The script uploads the two values only as encrypted Cloudflare production secrets.
7. Rebuild and deploy after the public launch is approved. Submit a real test through the contact form and confirm email plus secure inbox. The visitor address is Reply-To, not a verified sender identity. Google consumer accounts currently have a 100-recipient daily Apps Script quota; shared quota or spam filtering can affect delivery. Inbox remains authoritative even if notifications fail.
