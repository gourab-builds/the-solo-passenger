<div align="center">

# The Solo Passenger

**Your journeys, beautifully mapped.**

[![Live demo](https://img.shields.io/badge/Live%20demo-Launch-008c8c?style=for-the-badge)](https://the-solo-passenger.pages.dev/)
[![Project](https://img.shields.io/badge/Project-Travel%20Atlas-17242d?style=for-the-badge)](https://github.com/gourab-builds/the-solo-passenger)
[![Source](https://img.shields.io/badge/Source-GitHub-24292e?style=for-the-badge&logo=github)](https://github.com/gourab-builds/the-solo-passenger)

[**Open live website**](https://the-solo-passenger.pages.dev/) · [Download ZIP](https://github.com/gourab-builds/the-solo-passenger/archive/refs/heads/main.zip) · [Quick start](#local-development) · [Features](#features)

</div>

![The Solo Passenger interactive travel atlas](docs/readme-live-preview.png)

*Live website preview.*

**An interactive travel atlas and personal journey portfolio.**

The Solo Passenger brings trip routes, destination histories and travel statistics into one responsive map-based experience. A public atlas invites visitors to explore routes, while an authenticated owner workspace controls which travel records and location details are published.

**Live website:** [the-solo-passenger.pages.dev](https://the-solo-passenger.pages.dev/)

[Deployment guide](DEPLOYMENT_GUIDE.md)

## Features

- **Interactive atlas:** rotating globe, zoomable world map, country and regional progress, and country-level history.
- **Journey collection:** multi-country routes, dated stops, transportation modes and itinerary details. Example itineraries are distinguished from confirmed travel records.
- **Passport:** country entries and repeat visits, with genuine unique-country counts maintained separately from example routes.
- **Owner dashboard:** single authorized owner, password and TOTP verification, private drafts, reviewed publication, revision checks, and JSON backup/restore.
- **Privacy controls:** optional manually shared approximate city location; immediate hide-location control; no live GPS tracking.
- **Visual experience:** responsive glass-inspired UI, motion-aware animations, an IST clock, and social profile links.
- **Contact:** Turnstile verification, server-side validation and rate limiting, a private inbox, and optional signed email notifications through Google Apps Script.

## Technology stack

| Layer | Technology |
| --- | --- |
| Interface | HTML5, CSS3, JavaScript (ES modules for build tooling) |
| Maps and visualization | D3.js, TopoJSON, Natural Earth; India boundary data attributed to the Survey of India |
| Data and authentication | Supabase PostgreSQL, Row Level Security (RLS), Auth and TOTP MFA |
| Hosting and API | Cloudflare Pages and Pages Functions; Cloudflare Turnstile |
| Optional email relay | Google Apps Script and HMAC-SHA256 signed requests |
| Build and tests | Node.js, esbuild, PGlite and the Node test runner |

## Architecture

```text
Public browser  ---> Cloudflare Pages ---> Supabase published snapshot (read only)

Owner /admin   ---> Supabase Auth + TOTP ---> Private travel draft
                                                  |
                                           Explicit publication
                                                  v
                                           Public snapshot

Contact form   ---> Turnstile + Pages Function ---> Private Supabase inbox
                                                 ---> Signed Google email relay (optional)
```

The public and private snapshots are independently permissioned in PostgreSQL. Ordinary itinerary updates happen through the owner dashboard rather than edits to HTML or database credentials.

## Repository structure

```text
dist/                    Editable browser sources, maps, styles and public config example
src/cloud-client.js      Supabase browser client build entry
database/setup.sql       Schema, owner authorization, publication and contact policies
functions/api/contact.js Contact API and verification
integrations/google-email/
                         Optional signed Apps Script relay
scripts/                 Build, local server and deployment helpers
tests/                   Data authorization, contact and itinerary regression tests
```

Generated bundles, local configuration, dependency folders, private database backups and reference artwork are intentionally excluded from this repository.

## Local development

### Get the project

**Download ZIP:** visit the [repository](https://github.com/gourab-builds/the-solo-passenger), choose **Code → Download ZIP** (or use the [direct download](https://github.com/gourab-builds/the-solo-passenger/archive/refs/heads/main.zip)), then extract the archive and open the project folder in VS Code or a terminal.

**Clone using Git:**

```bash
git clone https://github.com/gourab-builds/the-solo-passenger.git
cd the-solo-passenger
```

Follow the requirements and startup commands below.


**Prerequisites:** Node.js 22 or newer and npm.

```bash
git clone https://github.com/gourab-builds/the-solo-passenger.git
cd the-solo-passenger
npm ci
npm run build
npm test
npm run dev
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). On a fresh clone, no live database or contact credentials are configured. The build creates a local, Git-ignored `dist/site-config.js` from `dist/site-config.example.js` if it is absent. Licensed local artwork is optional and disabled by default in the example configuration.

### Connect your own backend

1. Create a Supabase project. Execute `database/setup.sql` in its SQL editor.
2. Create one owner account, add its authenticated user ID to `atlas_owners`, enable TOTP MFA and disable public registration.
3. Edit your ignored local `dist/site-config.js` with your own project URL and browser publishable key. Do not place privileged keys in frontend code.
4. Rebuild, sign in, and test private drafts and public publication before adding travel records.

Example local configuration:

```js
window.ATLAS_CONFIG = Object.freeze({
  supabaseUrl: '',
  supabasePublishableKey: '',
  contactEnabled: false,
  licensedArtwork: false
});
```

## Deploy

Build and test the project, then deploy only the static output and Pages Function from the repository root.

```bash
npm run build
npm test
DEPLOY_DIR=$(npm run --silent prepare:deploy)
npx wrangler@4 pages deploy "$DEPLOY_DIR" --project-name YOUR_PROJECT_NAME --branch main
```

The staging step creates a fresh ignored deployment directory containing only approved runtime assets, rejects unexpected configuration fields and scans textual assets for common credential formats. Do not upload the entire editable source directory.

**Optional IndexNow discovery:** Site owners can keep a 32-character lowercase hexadecimal key (with no newline) in the ignored file `.local/indexnow-key`. Generate one locally only if you do not already have one:

```sh
mkdir -p .local
(umask 077; set -C; node -e "process.stdout.write(require('node:crypto').randomBytes(16).toString('hex'))" > .local/indexnow-key)
```

The staging command generates the corresponding root UTF-8 ownership proof only in the ignored deployment directory. Clean clones and CI do not need the key. Keep the key and its proof URL out of GitHub and public documentation. See the [official IndexNow protocol](https://www.indexnow.org/documentation) for ownership verification and submission of changed public URLs.

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for the full database, authentication, hosting, Turnstile and email setup.

### Security and privacy

- Never commit database passwords, service-role/secret keys, mail credentials, Turnstile secret keys, private relay URLs or draft backups. The repository contains empty configuration placeholders only.
- Configure privileged runtime values in Cloudflare secrets. The optional email integration reads its recipient and shared signing secret from private Apps Script properties (`CONTACT_RECIPIENT` and `CONTACT_SECRET`).
- Keep owner and public data separated by RLS and verified server-side authorization. Frontend UI hiding is not an access-control mechanism.
- Visitors can view published records without an account; editing requires the allowlisted owner and an AAL2 session.
- Public contact messages are not exposed. Notification email uses the visitor-provided address as Reply-To; it does not verify that address.

The test suite covers local PostgreSQL authorization, MFA-related access boundaries, draft revisions and publishing rules, template handling, validation, rate and contact-relay behavior using mock service requests. Production provider settings and credentials are intentionally outside this repository.

## Data and asset credits

The map uses D3.js, TopoJSON, Natural Earth/world-atlas and country metadata with their respective license notices in [dist/licenses/](dist/licenses/). The India outline is attributed to the [Survey of India](https://surveyofindia.gov.in/pages/outline-maps-of-india). Travel paths are schematic, not navigation instructions.

Third-party artwork and profile reference images are excluded from the public source package unless cleared for redistribution. Use only assets you own or have permission to redistribute. Third-party licenses and rights remain with their respective holders.
