/** Single owner-only pilot entry point. */
function greetingName_(props) {
  const preferred = (props.getProperty('OWNER_DISPLAY_NAME') || '').trim();
  const first = Session.getActiveUser()
    .getEmail()
    .split('@')[0]
    .match(/^[a-zA-Z]{2,32}(?=[.\d_+\-]|$)/);
  return Array.from(
    preferred || (first ? first[0][0].toUpperCase() + first[0].slice(1).toLowerCase() : '')
  )
    .slice(0, 32)
    .join('');
}

function doGet(e) {
  const requested = e && e.parameter && e.parameter.view;
  const view = ['today', 'quick-add', 'universe', 'atlas', 'observatory'].includes(requested)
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
          : 'This private YUTORI workspace is restricted to its owner.',
      code,
      fallbackUrl: 'https://yutori.hello-ishavipanda.workers.dev/',
      accent: '#FFE1A4',
      buttonLabel: 'Continue to YUTORI'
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
  const { source, endpoint, status, fact } = astronomyRequest_(true);
  return { source, endpoint, status, verified: !!fact };
}

function astronomyRequest_(fresh) {
  const props = owner_();
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw Error('This build is staging-only.');
  const base = (props.getProperty('NASA_BASE_URL') || 'https://api.nasa.gov')
    .trim()
    .replace(/\/+$/, '');
  const path =
    '/' + (props.getProperty('NASA_ENDPOINT') || 'planetary/apod').trim().replace(/^\/+/, '');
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
