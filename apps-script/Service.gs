/** Single owner-only pilot entry point. */
function doGet(e) {
  const requested = e && e.parameter && e.parameter.view;
  const view = ['today', 'quick-add', 'universe', 'atlas', 'observatory'].includes(requested)
    ? requested
    : '';
  const props = owner_();
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw Error('This build is staging-only.');
  const output = HtmlService.createHtmlOutputFromFile('Index');
  output.setContent(
    output
      .getContent()
      .replace('data-links=""', () => 'data-view="' + view + '" data-links="' + worldLinks_() + '"')
  );
  return output
    .setTitle('YUTORI — A universe that grows with you.')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Keep NASA credentials off the client. The sky and navigation work offline.
function getAstronomyFact() {
  const props = owner_();
  if (props.getProperty('STAGING_ONLY') !== 'TRUE') return null;
  const base = (props.getProperty('NASA_BASE_URL') || 'https://api.nasa.gov')
    .trim()
    .replace(/\/+$/, '');
  const path =
    '/' + (props.getProperty('NASA_ENDPOINT') || 'planetary/apod').trim().replace(/^\/+/, '');
  // Keep credentials on the NASA origin. Only request schemas we can display.
  if (base !== 'https://api.nasa.gov' || !['/planetary/apod', '/neo/rest/v1/feed'].includes(path))
    return null;
  const key = (
    props.getProperty('NASA_API_TOKEN') ||
    props.getProperty('NASA_API_KEY') ||
    'DEMO_KEY'
  ).trim();
  const rocks = path === '/neo/rest/v1/feed';
  const day = new Date().toISOString().slice(0, 10);
  const cache = CacheService.getScriptCache(),
    slot = path + '-' + day;
  const saved = cache.get(slot);
  if (saved) return JSON.parse(saved);
  try {
    cache.put(slot, 'null', 900);
    const response = UrlFetchApp.fetch(
      base +
        path +
        '?api_key=' +
        encodeURIComponent(key) +
        (rocks ? '&start_date=' + day + '&end_date=' + day : ''),
      { muteHttpExceptions: true, followRedirects: false }
    );
    if (response.getResponseCode() !== 200) return null;
    const data = JSON.parse(response.getContentText());
    if (rocks) {
      const objects = data.near_earth_objects && data.near_earth_objects[day];
      if (!Array.isArray(objects)) return null;
      const result = {
        title: 'Asteroid watch',
        note: 'NASA lists ' + objects.length + ' near-Earth objects for ' + day + ' (UTC).',
        url: 'https://science.nasa.gov/solar-system/asteroids/'
      };
      cache.put(slot, JSON.stringify(result), 3600);
      return result;
    }
    if (!/^20\d\d-\d\d-\d\d$/.test(data.date) || typeof data.explanation !== 'string') return null;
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
    return result;
  } catch (_) {
    return null;
  }
}
