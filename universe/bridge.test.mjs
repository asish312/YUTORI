import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const code = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
let identity = 'owner@example.test';
const session = { getActiveUser: () => ({ getEmail: () => identity }) };
function sandbox(path, config) {
  const service = {
    getScriptProperties: () => ({
      getProperty: (k) => config[k] ?? null,
      setProperty: (k, v) => {
        config[k] = v;
      }
    })
  };
  const ctx = vm.createContext({ PropertiesService: service, Session: session, console });
  vm.runInContext(code(path), ctx);
  return ctx;
}
const year = new Date().getUTCFullYear();
const first = year + '-01-01',
  second = year + '-01-02';
const settings = {
  WORLD_ALLOWED_USERS: 'OWNER@example.test, second@example.test',
  FINORA_URL: 'https://example.org/'
};
const libraryConfig = { WORLD_SYNC_EMAIL: identity };
const lib = sandbox('bridge/Code.gs', libraryConfig);
const app = sandbox('access.gs', settings);
const read = () => JSON.parse(decodeURIComponent(app.worldLinks_()));
app.requireWorldAccess_();
assert.equal(read().finora, settings.FINORA_URL);
assert.deepEqual(read().sky, {});
const collect = () => [first, first, 'unrelated text', year + '-02-31', '1999-04-01'];
app.UniverseSky = lib;
app.worldSync_('memory', collect);
assert.equal(libraryConfig.SKY_memory, undefined);
settings.WORLD_SYNC_EMAIL = identity;
app.worldSync_('memory', collect);
app.worldSync_('habit', () => [second]);
app.worldSync_('win', () => [first]);
app.worldSync_('win', () => [second]);
assert.deepEqual(read().sky, { memory: [first], habit: [second], win: [first] });
assert(!JSON.stringify(read()).includes('@'));
assert(!JSON.stringify(libraryConfig).includes('unrelated'));
assert.throws(() => lib.publish('note', [first]));
identity = 'second@example.test';
app.requireWorldAccess_();
assert.deepEqual(read().sky, {});
assert.throws(() => lib.snapshot());
identity = '';
assert.throws(() => app.requireWorldAccess_());
identity = settings.WORLD_SYNC_EMAIL;
settings.WORLD_ALLOWED_USERS = 'owner@example.test,*';
assert.throws(() => app.requireWorldAccess_());
assert.throws(() => lib.publish('memory', {}));

// Redacted owner-only Life Pulse contract tests
identity = settings.WORLD_SYNC_EMAIL;
assert.equal(
  app.worldPulse_('family', () => ({ careDueSoon: true, childName: 'Secret', note: 'Private' })),
  true
);
assert.equal(
  app.worldPulse_('finora', () => ({
    status: 'review',
    reviewCount: 2,
    amount: 42000,
    merchant: 'Hidden'
  })),
  true
);
assert.equal(
  app.worldPulse_('yutori', () => ({
    openCount: 3,
    habitObservedToday: true,
    title: 'Private task'
  })),
  true
);
const pulsed = read().sky.pulse;
assert.equal(pulsed.family.careDueSoon, true);
assert.equal(pulsed.finora.status, 'review');
assert.equal(pulsed.finora.reviewCount, 2);
assert.equal(pulsed.yutori.openCount, 3);
assert.equal(pulsed.yutori.habitObservedToday, true);
const serialized = JSON.stringify(pulsed);
for (const leaked of ['Secret', 'Private', '42000', 'Hidden', 'childName', 'amount', 'merchant'])
  assert.ok(!serialized.includes(leaked), 'Unexpected PII leak: ' + leaked);
assert.throws(() => lib.publishPulse('finora', { status: 'bad', reviewCount: 0 }));
assert.throws(() => lib.publishPulse('finora', { status: 'calm', reviewCount: -1 }));
assert.throws(() => lib.publishPulse('family', { careDueSoon: 'yes' }));
identity = 'second@example.test';
assert.equal(app.worldPulse_('family', () => ({ careDueSoon: false })), false);
assert.deepEqual(read().sky, {});
console.log('Owner-only bridge, date validation, Life Pulse redaction, consent and access tests passed.');

identity = settings.WORLD_SYNC_EMAIL;
settings.WORLD_ALLOWED_USERS = identity;
libraryConfig.SKY_habit = '{corrupt';
libraryConfig.PULSE_family = JSON.stringify({owner:identity,updatedAt:'2000-01-01',value:{careDueSoon:true}});
assert.equal(read().sky.pulse.family, undefined);
assert.deepEqual(read().sky.memory, [first]);
const today = new Date().toISOString().slice(0,10);
app.UniverseSky = {snapshot:()=>({
  note:'Private', memory:[first, first, year+'-02-31', 'Private'],
  pulse: {family:{updatedAt:today,careDueSoon:false,name:'Private'},yutori:{updatedAt:today,openCount:'Private'}}
})};
assert.deepEqual(read().sky, {memory:[first],pulse:{family:{updatedAt:today,careDueSoon:false}}});
assert.deepEqual(JSON.parse(decodeURIComponent(app.worldLinks_(true))).sky, {});
delete settings.WORLD_SYNC_EMAIL;
assert.deepEqual(read().sky, {});
// Shared email parser, redirect URL validator and unauthorized page tests
assert.deepEqual(JSON.parse(JSON.stringify(app.parseWorldEmails_(''))), {
  valid: true,
  restricted: false,
  users: []
});
assert.deepEqual(
  JSON.parse(JSON.stringify(app.parseWorldEmails_(' A@Example.test, b@example.test, a@example.test '))),
  {
    valid: true,
    restricted: true,
    users: ['a@example.test', 'b@example.test']
  }
);
assert.equal(app.parseWorldEmails_('bad-email').valid, false);
assert.equal(app.parseWorldEmails_('*@example.test').valid, false);
assert.equal(app.parseWorldEmails_(',,,').valid, false);

const pageSandbox = sandbox('access.gs', {});
pageSandbox.HtmlService = {
  XFrameOptionsMode: { DEFAULT: 'DEFAULT' },
  createHtmlOutput: (html) => ({
    html,
    title: '',
    setTitle(t) {
      this.title = t;
      return this;
    },
    setXFrameOptionsMode() {
      return this;
    },
    addMetaTag() {
      return this;
    }
  })
};
assert.equal(
  pageSandbox.worldUnauthRedirectUrl_('https://fallback.example/'),
  'https://fallback.example/'
);
assert.equal(pageSandbox.worldUnauthRedirectUrl_('http://insecure.example/'), '');
const restrictedPage = pageSandbox.worldUnauthorizedPage_({
  appName: 'YUTORI',
  hint: 'Owner only <script>',
  code: 'YT-AUTH-02'
});
assert.match(restrictedPage.html, /Access restricted/);
assert.doesNotMatch(restrictedPage.html, /window\.top\.location\.replace/);
assert.doesNotMatch(restrictedPage.html, /<script>Owner/);

const redirectSandbox = sandbox('access.gs', { UNAUTH_REDIRECT_URL: 'https://public.example/go' });
redirectSandbox.HtmlService = pageSandbox.HtmlService;
const redirectPage = redirectSandbox.worldUnauthorizedPage_({
  appName: 'YUTORI',
  hint: 'Restricted',
  code: 'YT-AUTH-02',
  fallbackUrl: 'https://ignored.example/'
});
assert.match(redirectPage.html, /https:\/\/public\.example\/go/);
assert.match(redirectPage.html, /window\.top\.location\.replace/);
assert.match(redirectPage.html, /target="_top"/);
assert.match(redirectPage.html, /YT-AUTH-02/);
