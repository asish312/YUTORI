/** Single owner-only pilot entry point. */
function doGet(e) {
  const requested = e && e.parameter && e.parameter.view;
  const view = ['today', 'quick-add', 'universe', 'observatory'].includes(requested)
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
  const key = props.getProperty('NASA_API_KEY') || 'DEMO_KEY';
  const day = new Date().toISOString().slice(0, 10);
  const cache = CacheService.getScriptCache(),
    slot = 'apod-' + day;
  const saved = cache.get(slot);
  if (saved) return JSON.parse(saved);
  try {
    cache.put(slot, 'null', 900);
    const response = UrlFetchApp.fetch(
      'https://api.nasa.gov/planetary/apod?api_key=' + encodeURIComponent(key),
      { muteHttpExceptions: true }
    );
    if (response.getResponseCode() !== 200) return null;
    const data = JSON.parse(response.getContentText());
    if (!/^20\d\d-\d\d-\d\d$/.test(data.date) || typeof data.explanation !== 'string') return null;
    const note = data.explanation.split(/(?<=[.!?])\s/)[0];
    const result = {
      title: 'Astronomy of the day',
      note: note.length <= 126 ? note : String(data.title).slice(0, 120),
      url: 'https://apod.nasa.gov/apod/ap' + data.date.slice(2).replace(/-/g, '') + '.html'
    };
    cache.put(slot, JSON.stringify(result), 21600);
    return result;
  } catch (_) {
    return null;
  }
}
