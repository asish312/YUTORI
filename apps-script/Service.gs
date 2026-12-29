/** Private YUTORI entry point (supports OWNER_EMAIL and optional ALLOWED_USERS). */
function greetingName_(props) {
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const owner = String(props.getProperty('OWNER_EMAIL') || '')
    .trim()
    .toLowerCase();
  const preferred =
    owner && active === owner ? (props.getProperty('OWNER_DISPLAY_NAME') || '').trim() : '';
  const first = active.split('@')[0].match(/^[a-zA-Z]{2,32}(?=[.\d_+\-]|$)/);
  return Array.from(
    preferred || (first ? first[0][0].toUpperCase() + first[0].slice(1).toLowerCase() : '')
  )
    .slice(0, 32)
    .join('');
}

function doGet(e) {
  const requested = e && e.parameter && e.parameter.view;
  const view = [
    'today',
    'journey',
    'life',
    'rhythm',
    'journal',
    'settings',
    'quick-add',
    'universe',
    'cinema',
    'light',
    'cinematic',
    'atlas',
    'observatory'
  ].includes(requested)
    ? requested
    : '';
  let props;
  try {
    props = owner_();
  } catch (err) {
    const msg = String((err && err.message) || err);
    const code = /cannot open this world/i.test(msg) ? 'YT-AUTH-03' : 'YT-AUTH-02';
    return worldUnauthorizedPage_({
      appName: 'YUTORI',
      hint:
        code === 'YT-AUTH-03'
          ? 'This Google account does not have access to this world.'
          : 'This private YUTORI workspace is restricted to authorized accounts.',
      code,
      fallbackUrl: 'https://asish312.github.io/YUTORI/',
      accent: '#FFE1A4',
      buttonLabel: 'Open public YUTORI demo'
    });
  }
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw Error('This build is staging-only.');
  const output = HtmlService.createHtmlOutputFromFile('Index');
  output.setContent(
    output
      .getContent()
      .replace(
        'data-links=""',
        () =>
          (String(props.getProperty('SHOW_OPENING')).trim().toUpperCase() === 'FALSE'
            ? 'data-opening="off" '
            : '') +
          'data-greeting="' +
          encodeURIComponent(greetingName_(props)) +
          '" data-view="' +
          view +
          '" data-links="' +
          worldLinks_() +
          '"'
      )
  );
  return output
    .setTitle('YUTORI — A universe that grows with you.')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Keep NASA credentials off the client. The sky and navigation work offline.
function getAstronomyFact() {
  return astronomyRequest_(false).fact;
}

// A manual check always makes a fresh request. Never return the request URL,
// provider error body, key or cache identifier to the browser.
function checkNasaConnection() {
  const { source, endpoint, status, fact, primaryStatus } = astronomyRequest_(true);
  return {
    source,
    endpoint,
    status,
    verified: !!fact,
    ...(primaryStatus ? { primaryStatus } : {})
  };
}

function astronomyRequest_(fresh, alternate = false) {
  const props = owner_();
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw Error('This build is staging-only.');
  const base = (props.getProperty('NASA_BASE_URL') || YUTORI_SCRIPT_DEFAULTS.NASA_BASE_URL)
    .trim()
    .replace(/\/+$/, '');
  const path = alternate
    ? '/neo/rest/v1/feed'
    : '/' +
      (props.getProperty('NASA_ENDPOINT') || YUTORI_SCRIPT_DEFAULTS.NASA_ENDPOINT)
        .trim()
        .replace(/^\/+/, '');
  // Keep credentials on the NASA origin. Only request schemas we can display.
  if (base !== 'https://api.nasa.gov' || !['/planetary/apod', '/neo/rest/v1/feed'].includes(path))
    return { source: '', endpoint: '', status: 0, fact: null };
  const token = (props.getProperty('NASA_API_TOKEN') || '').trim();
  const key = token || (props.getProperty('NASA_API_KEY') || '').trim() || 'DEMO_KEY';
  const source = key === 'DEMO_KEY' ? 'DEMO_KEY' : token ? 'NASA_API_TOKEN' : 'NASA_API_KEY';
  const receipt = { source, endpoint: path, status: 0, fact: null };
  const rocks = path === '/neo/rest/v1/feed';
  const day = new Date().toISOString().slice(0, 10);
  const cache = CacheService.getScriptCache(),
    slot =
      path +
      '-' +
      day +
      '-' +
      Utilities.base64EncodeWebSafe(
        Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key)
      );
  const saved = !fresh && cache.get(slot);
  if (saved) return { ...receipt, fact: JSON.parse(saved) };
  try {
    if (!fresh) cache.put(slot, 'null', 900);
    const response = UrlFetchApp.fetch(
      base +
        path +
        '?api_key=' +
        encodeURIComponent(key) +
        (rocks ? '&start_date=' + day + '&end_date=' + day : ''),
      { muteHttpExceptions: true, followRedirects: false }
    );
    receipt.status = response.getResponseCode();
    if (!rocks && receipt.status >= 500 && receipt.status < 600) {
      const recovery = astronomyRequest_(fresh, true);
      if (recovery.fact) {
        cache.put(slot, JSON.stringify(recovery.fact), 900);
        return { ...recovery, primaryStatus: receipt.status };
      }
    }
    if (receipt.status !== 200) return receipt;
    const data = JSON.parse(response.getContentText());
    if (rocks) {
      const objects = data.near_earth_objects && data.near_earth_objects[day];
      if (!Array.isArray(objects)) return receipt;
      const result = {
        title: 'Asteroid watch',
        note: 'NASA lists ' + objects.length + ' near-Earth objects for ' + day + ' (UTC).',
        url: 'https://science.nasa.gov/solar-system/asteroids/'
      };
      cache.put(slot, JSON.stringify(result), 3600);
      return { ...receipt, fact: result };
    }
    if (
      !/^20\d\d-\d\d-\d\d$/.test(data.date) ||
      typeof data.explanation !== 'string' ||
      !data.explanation.trim()
    )
      return receipt;
    const note = data.explanation.split(/(?<=[.!?])\s/)[0];
    const result = {
      title: 'Astronomy of the day',
      note: note.length <= 126 ? note : String(data.title).slice(0, 120),
      url: 'https://apod.nasa.gov/apod/ap' + data.date.slice(2).replace(/-/g, '') + '.html'
    };
    if (
      data.media_type === 'image' &&
      !data.copyright &&
      /^https:\/\/apod\.nasa\.gov\/apod\/image\/[\w./-]+$/i.test(data.url)
    )
      result.image = data.url;
    cache.put(slot, JSON.stringify(result), 21600);
    return { ...receipt, fact: result };
  } catch (_) {
    return receipt;
  }
}

/**
 * Editor helper (no trailing underscore so it appears in the Run dropdown).
 * Validates OWNER_EMAIL, ALLOWED_USERS, WORLD_ALLOWED_USERS, and redirect URL.
 * Never logs secrets, API keys, or workbook IDs.
 */
const YUTORI_SCRIPT_DEFAULTS = Object.freeze({
  SHOW_OPENING: 'TRUE',
  INBOX_INTERVAL_MINUTES: '15',
  NASA_BASE_URL: 'https://api.nasa.gov',
  NASA_ENDPOINT: 'planetary/apod',
  DAILY_GUIDANCE_CONSENT: 'FALSE'
});

/**
 * Owner-only editor helper: seeds missing non-empty default flags into Script Properties.
 * Never overwrites existing values, never writes empty strings (rejected by Project Settings),
 * and never touches STAGING_ONLY, workbook IDs, allowlists, API keys, or URLs.
 */
function initDefaultProperties() {
  const props = PropertiesService.getScriptProperties();
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const owner = String(props.getProperty('OWNER_EMAIL') || '')
    .trim()
    .toLowerCase();
  if (!owner || !active || active !== owner) {
    throw Error('Run initDefaultProperties from the Apps Script editor as OWNER_EMAIL.');
  }
  const existing = props.getProperties();
  const seeded = [];
  const kept = [];
  const skippedEmpty = [];
  Object.keys(YUTORI_SCRIPT_DEFAULTS).forEach((key) => {
    const raw = existing[key];
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      const value = String(YUTORI_SCRIPT_DEFAULTS[key]).trim();
      if (!value) {
        skippedEmpty.push(key);
        return;
      }
      props.setProperty(key, value);
      seeded.push(key);
    } else {
      kept.push(key);
    }
  });
  console.log(
    JSON.stringify({ seededCount: seeded.length, seeded, keptCount: kept.length, skippedEmpty })
  );
  return { seeded, kept, skippedEmpty };
}

function checkAccessConfig() {
  const props = PropertiesService.getScriptProperties();
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const owner = String(props.getProperty('OWNER_EMAIL') || '')
    .trim()
    .toLowerCase();
  if (!owner || !active || active !== owner) {
    throw Error('Run checkAccessConfig from the Apps Script editor as OWNER_EMAIL.');
  }
  const allowedPolicy = parseWorldEmails_(props.getProperty('ALLOWED_USERS'));
  const worldPolicy = parseWorldEmails_(props.getProperty('WORLD_ALLOWED_USERS'));
  const issues = [];
  if (!allowedPolicy.valid) issues.push('ALLOWED_USERS is invalid.');
  if (!worldPolicy.valid) issues.push('WORLD_ALLOWED_USERS is invalid.');
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') issues.push('STAGING_ONLY is not TRUE.');
  if (!String(props.getProperty('WORKBOOK_ID') || '').trim()) issues.push('WORKBOOK_ID is empty.');
  if (worldPolicy.restricted && !worldPolicy.users.includes(owner)) {
    issues.push('OWNER_EMAIL is missing from WORLD_ALLOWED_USERS.');
  }
  if (worldPolicy.restricted && allowedPolicy.restricted) {
    for (const email of allowedPolicy.users) {
      if (!worldPolicy.users.includes(email)) {
        issues.push('Allowed user missing from WORLD_ALLOWED_USERS: ' + email);
      }
    }
  }
  const usingDefaults = Object.keys(YUTORI_SCRIPT_DEFAULTS).filter((key) => {
    const raw = props.getProperty(key);
    return raw === null || raw === undefined || String(raw).trim() === '';
  });
  const report = {
    owner,
    allowedCount: allowedPolicy.users.length,
    worldAllowedCount: worldPolicy.users.length,
    ownerAllowed: !worldPolicy.restricted || worldPolicy.users.includes(owner),
    stagingEnabled: props.getProperty('STAGING_ONLY') === 'TRUE',
    workbookConfigured: Boolean(String(props.getProperty('WORKBOOK_ID') || '').trim()),
    usingDefaults,
    redirectUrl: worldUnauthRedirectUrl_('https://asish312.github.io/YUTORI/'),
    issues,
    status: issues.length ? 'FIX_ISSUES' : 'OK'
  };
  console.log('checkAccessConfig: ' + JSON.stringify(report, null, 2));
  return report;
}
