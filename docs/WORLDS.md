# One YUTORI universe

Use the orbit button in any app’s top bar to open the solar system. Choose the Sun for YUTORI, Earth for Growing Together or Saturn for FINORA. The three dots offer stationary shortcuts.

The default YUTORI page opens the map after access checks. Select the Sun or press the small typing prompt to enter at any time. Fine stardust gathers in the sunlight as the map fades into Today. Escape takes you straight to Today. Settings → Appearance offers rotating 30-second stories, an 8-second eclipse or direct entry. Preview the next story with `?view=cinema`. See [deployment settings](DEPLOYMENT.md#check-the-opening-after-an-update) for the optional `SHOW_OPENING` flag. The displayed times describe light travel at illustrative distances. Clouds and atmospheric motion are simulated from embedded Earth maps. Exploring another planet cancels automatic entry. With reduced motion, Today opens directly. Use `?view=today` to skip it or `?view=universe` to explore without a timer.

The silver Moon and the clock both open **Rewind**. Drag the slider or use Earlier and Later to skip to recorded dates. The first line shows marks on the selected date. The totals count distinct days per category from January through that date. Replay starts at the first marked day. With reduced motion, Today returns to the end without animation.

- **Open this day** loads the date inside YUTORI. **Life Threads** opens the family view without passing the selected date. A current care reminder on Today links to Care instead. An unconfigured private shortcut opens Galaxy.
- **+ Memory**, **+ Habit** and **+ Win** mark a day locally. Undo affects only local additions. Private marks persist in this browser profile and may be visible to others who share it. Demos use tab storage. These controls never write to a workbook.

| Home for each record | What belongs here |
| --- | --- |
| YUTORI | Personal commitments, health habits, learning and reflection |
| GrowingTogether | Shared family care, vaccinations, growth, education, memories and family milestones |
| FINORA | Financial evidence, transactions, accounts, investments and projections |

For example, keep a child's school milestone in GrowingTogether and model the cost in FINORA. Use YUTORI for a personal reminder to revisit that plan. The switcher passes no family identifiers, financial amounts, sessions or records. Each world still works on its own. Future shortcuts could open a named screen with the same permission checks, such as a school goal opening FINORA's Plan screen.

## Household and privacy boundaries

| Situation | Source of truth | What may cross worlds |
| --- | --- | --- |
| Someone plans to cook, clean or call a relative | The individual’s YUTORI commitments | Optional habit dates only |
| A parent or child remembers cooking together | GrowingTogether Shared_Moments for that child | Optional memory dates only, with separate consent |
| Groceries, school fees, deliveries, vehicle or household expenses | FINORA transaction evidence | Optional financial milestone dates only |

Keep shared household schedules, meal plans, family documents and inventory outside the child journal. There is no shared household operations service in this release. Keep existing source rows intact until the owners agree on migration and reconcile duplicates. A personal reminder and a bank transaction are separate facts. Never post a second expense when a reminder is completed.

The public previews use fictional records. Each app applies its own authorization. The optional owner-only bridge exchanges dated categories. It carries no notes, goal text, amounts, child identities or account details. A same-day flag can help the adult guide suggest time together. [Personal practice](PERSONAL_GUIDE.md) and [family practice](https://github.com/asish312/GrowingTogether/blob/main/docs/FAMILY_JOURNAL.md) document the separate AI permissions. Children can share attempts, worries and difficult days without receiving scores or adult coaching.

## Configure a deployment

Each Google Apps Script project can set the following **Script Properties** in Project Settings. Use the same URL values across projects for a common directory. The defaults work without any new sheets or properties.

| Property | Default |
| --- | --- |
| YUTORI_URL | https://yutori.hello-ishavipanda.workers.dev/ |
| GROWINGTOGETHER_URL | https://growingtogether.hello-ishavipanda.workers.dev/ |
| FINORA_URL | https://finora-living-world.hello-ishavipanda.workers.dev/ |
| WORLD_ALLOWED_USERS | Blank preserves the project's existing access policy |

For example, set `WORLD_ALLOWED_USERS` in GrowingTogether to `parent1@example.org, parent2@example.org`. Use exact Google account emails. A populated list denies missing identities, invalid entries and unlisted users. The project checks the list when loading the private app and on authenticated web requests. The list stays on the server. Users can see the three world names even if a destination refuses access.

The list can only restrict existing access. Google deployment permissions still apply. YUTORI requires its configured owner and staging workbook. GrowingTogether still honors `ALLOWED_USERS`. FINORA still enforces its owner and `PFIS_ALLOWED_EMAILS` rules. This change covers the FINORA dashboard. Its separate transaction ingestion endpoint keeps its existing authentication. Never broaden a deployment just to make a link work.

Use **Settings → World links** or **Universe settings** on the map to override the default HTTPS addresses for this app in one browser. Restore defaults and save to clear overrides. Shared project links come from Script Properties at startup, without a separate spreadsheet read.

The Workers currently redirect to Google Apps Script. Share the Worker URLs or point branded domains at those Workers. Google controls the final address during sign-in and after a redirect. Keeping a branded address in the bar throughout would require a separate hosted frontend and an authenticated API. The current UI relies on Apps Script's HTML service and google.script.run.

## Scalable access: private app vs. public demo (no redirect loops)

Because personal `@gmail.com` accounts on Apps Script cannot reliably identify non-owner visitors under **Execute as: Me** (Google returns a blank email) and **Execute as: User accessing** forces an unverified Google Sheets OAuth prompt, keep **two clean layers**:

| App | Private Apps Script entry (owner / allowed) | Public-facing demo (everyone, zero login) |
| --- | --- | --- |
| FINORA | `https://finora-living-world.hello-ishavipanda.workers.dev/` → private `/exec` | `https://finora.hello-ishavipanda.workers.dev/` *(and `https://asish312.github.io/FINORA-Living-World/`)* |
| YUTORI | `https://yutori.hello-ishavipanda.workers.dev/` → private `/exec` | `https://asish312.github.io/YUTORI/` |
| GrowingTogether | `https://growingtogether.hello-ishavipanda.workers.dev/` → private `/exec` | `https://asish312.github.io/GrowingTogether/` |

> **Loop warning:** Never set `UNAUTH_REDIRECT_URL` in an Apps Script project to the same Cloudflare Worker URL that redirects *into* that Apps Script `/exec` URL. Always point `UNAUTH_REDIRECT_URL` at a **static public demo** URL.

### Recommended Cloudflare Worker + Access router

For a single URL (like `https://finora-living-world.hello-ishavipanda.workers.dev/`) that opens the private app for allowed emails and immediately sends everyone else to the public demo (real HTTP `302`, zero click, zero OAuth Sheet warning):

1. Keep each Apps Script deployment at **Who has access: Only myself** (or Workspace-restricted) for private data safety.
2. In **Cloudflare Zero Trust → Access → Applications**, create a free Self-Hosted app for `/owner` (e.g. `finora-living-world.hello-ishavipanda.workers.dev/owner`) allowing only your approved email(s) via Google login or Email OTP.
3. Set Worker env vars (Secrets/Vars): `PRIVATE_EXEC_URL`, `PUBLIC_DEMO_URL`, `ALLOWED_EMAILS` (comma-separated, lowercase), `ACCESS_TEAM_DOMAIN` (e.g. `https://yourteam.cloudflareaccess.com`), and `ACCESS_AUD`.
4. Verify the Access JWT signature via JWKS (never trust unsigned headers or plain-decoded tokens):

```js
let jwksCache = { expires: 0, keys: [] };

function getCookie(req, name) {
  const raw = req.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
}

function b64urlToBytes(s) {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}

async function getJwks(teamDomain) {
  if (Date.now() < jwksCache.expires && jwksCache.keys.length) return jwksCache.keys;
  const res = await fetch(`${teamDomain.replace(/\/+$/, '')}/cdn-cgi/access/certs`);
  if (!res.ok) return [];
  const { keys = [] } = await res.json();
  jwksCache = { expires: Date.now() + 3600_000, keys };
  return keys;
}

async function verifiedEmail(req, env) {
  const token = req.headers.get('Cf-Access-Jwt-Assertion') || getCookie(req, 'CF_Authorization');
  if (!token) return '';
  const parts = token.split('.');
  if (parts.length !== 3) return '';
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  const iss = env.ACCESS_TEAM_DOMAIN.replace(/\/+$/, '');
  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.iss !== iss || !aud.includes(env.ACCESS_AUD) || !payload.exp || payload.exp <= now) return '';
  const jwk = (await getJwks(iss)).find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) return '';
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    b64urlToBytes(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  return ok ? String(payload.email || '').trim().toLowerCase() : '';
}

export default {
  async fetch(req, env) {
    const allowed = String(env.ALLOWED_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    try {
      const email = await verifiedEmail(req, env);
      if (email && allowed.includes(email)) return Response.redirect(env.PRIVATE_EXEC_URL, 302);
    } catch (_) {}
    return Response.redirect(env.PUBLIC_DEMO_URL, 302);
  }
};
```

For YUTORI and GrowingTogether, keep public visitors on the static synthetic demos (zero real spreadsheet data can leak) rather than loading a private workbook and hiding fields in the browser. For trusted multi-user access to the live workbook, either use a Google Workspace domain or a future hosted frontend backed by an authenticated API.

## Optional owner-only date sync

This feature starts disabled. Navigation works independently. The source workbooks stay separate. To share dates across projects, the owner can install the small [Apps Script library](../universe/bridge/Code.gs) in a private, standalone Apps Script project. Do not deploy the library as a web app.

1. In the library's Script Properties set `WORLD_SYNC_EMAIL` to the one Google account authorized to see all three worlds. Save a version. Share the library only with the trusted owner.
2. Add that version to each participating app under **Libraries** with the identifier `UniverseSky`. Set `WORLD_SYNC_EMAIL` in each participating app to the same account. Leave it unset on any project that should stay independent.
3. Stage YUTORI with a write-enabled staging workbook and GrowingTogether with personal information enabled. Reload to read the latest available dates. Leave FINORA unchanged while Gate 0 is closed.
4. To disable sync remove the property or library. Delete `SKY_habit`, `SKY_memory`, `SKY_win`, `PULSE_yutori`, `PULSE_family` and `PULSE_finora` in the library's properties to erase prior snapshots. Removing an app's permission does not erase earlier contributions. A year change filters earlier dates on read.

The library keeps a deduplicated list of dates for each category and the account owning the snapshot. The current integration shares activity and family memory dates. The optional daily status includes an activity flag, open count and care reminder flag. Only status stamped with the current UTC date is read. FINORA status publication is deferred. No titles, notes, health values, amounts or record IDs are sent. A missing library, missing Google identity or mismatched address skips sync. If using the library, make sure all participating project editors are trusted. Verify access with both the owner and a denied account before rollout.

## Maintain one component

Edit the files in `YUTORI/universe/`. They provide the map, link settings, JavaScript and server helpers. The [imagery credits and rendering notes](../universe/textures/README.md) cover NASA, ESO and Solar System Scope. Each app embeds a generated copy so a remote script cannot inspect private records or unexpectedly change a release. The only handwritten integration in each app is the trigger, settings entry and server connection.

With all three repositories side by side, use `node scripts/universe.mjs --siblings --ui-only --write` to sync only the shared interface. Omit `--write` to check it. This leaves the sibling access helpers unchanged. For a family-only update, run the following from YUTORI.

```sh
npm run build
node scripts/universe.mjs --family --write
node scripts/universe.mjs --family
npm run validate
(cd ../GrowingTogether && npm test && npm run validate && node scripts/build-demo.mjs)
```

The command without `--write` detects drift. Each repository can still build independently. Review the generated diffs and release the apps separately. For private staging, update each project's complete deployment files together, using YUTORI's `apps-script/`, GrowingTogether's `src/`. Keep the existing workbooks and deployment scopes. No migration is needed.

Check an allowed and a denied account in staging. Verify a denied direct link cannot load data, changing a list revokes the next request, and restore defaults returns the expected destinations. A Google deployment that withholds the active email cannot use a restrictive list. Keep public preview data fictional.

## Animated atlas and NASA settings

Open **Atlas** on the orbit map or go directly to YUTORI with `?view=atlas`. Select a planet, swipe or use arrow keys. Double-click or pinch to magnify the selection. **Beyond Neptune** follows the Kuiper Belt, the heliopause and the estimated Oort Cloud. **Orbit** returns to the map. Opening the atlas cancels automatic entry. The pause button stops atlas motion. The atlas respects reduced motion and stops rendering when closed or in a hidden tab.

The atlas is illustrative. The light pulse compresses travel time. The readings use approximately 499 seconds per astronomical unit. Outer-system distances use a logarithmic scale on wide screens and extra touch spacing on phones.

Only **NASA_API_TOKEN** is needed for the default NASA feed. The base URL and endpoint are optional. If APOD returns a server error, YUTORI tries the near-Earth object feed once with the same credential and identifies the fallback in diagnostics. A rejected key or rate limit does not trigger another request.

Set these properties in **YUTORI → Apps Script → Project Settings → Script Properties**. Save them and reopen the private web app. The server handles authentication. No token goes in the HTML, repository, spreadsheet or demo.

| Property | Value |
| --- | --- |
| NASA_BASE_URL | `https://api.nasa.gov/` with or without the trailing slash. Only the NASA HTTPS origin is accepted to protect the key. |
| NASA_ENDPOINT | `/planetary/apod` for Astronomy Picture of the Day or `/neo/rest/v1/feed` for today's near-Earth object count in UTC. Use a path without query parameters. |
| NASA_API_TOKEN | Your private NASA API key. The existing NASA_API_KEY property also works. If neither is present, the server uses DEMO_KEY. |

The orbit map shows a built-in fact immediately. Private YUTORI requests the selected feed in the background. APOD can show an image when it is hosted on apod.nasa.gov and has no copyright field. Videos and other entries use text and a source link. The cache is separate for each credential, feed and UTC day. APOD is cached for six hours, asteroid counts for one hour and failures for 15 minutes. Unavailable or unsupported feeds leave the built-in fact in place. The demos use embedded facts only.


In the private app, open **Settings → Data & Gemini → Check NASA connection**. This sends a fresh request even if a cached response exists. A successful check shows the property name, endpoint and **Verified · HTTP 200**. If it shows **DEMO_KEY**, the project used NASA’s shared demo credential. The orbit map distinguishes the **NASA feed** (fresh or cached) from **Planet guide** (built in).

Set the optional **OWNER_DISPLAY_NAME** Script Property to your preferred greeting name. On this single-owner deployment the fallback is the initial alphabetic part of the authenticated owner's email handle when available. The demo uses Mira. No Google profile scope is required.
