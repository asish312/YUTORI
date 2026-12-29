// Optional, unbound, single-owner Apps Script library. Deploy as a versioned
// library only. No web endpoint, spreadsheet access, or network requests.
function ownerStore_() {
  const store = PropertiesService.getScriptProperties();
  const owner = String(store.getProperty('WORLD_SYNC_EMAIL') || '')
    .trim()
    .toLowerCase();
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!owner || owner !== active) throw Error('Sky sync is private.');
  return { store, owner };
}

function dates_(dates, year) {
  return [
    ...new Set(
      dates.filter((date) => {
        if (
          typeof date !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          date.slice(0, 4) !== year
        )
          return false;
        const day = new Date(date + 'T00:00:00Z');
        return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date;
      })
    )
  ].sort();
}

function nonNegInt_(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 9999)
    throw Error('Invalid count');
  return value;
}

// Strictly allowlisted, redacted status-only payloads. Never store names, notes,
// amounts, merchants, balances, account labels, or record IDs.
function sanitizePulse_(world, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Invalid pulse');
  if (world === 'family') {
    if (typeof raw.careDueSoon !== 'boolean') throw Error('Invalid family pulse');
    return { careDueSoon: raw.careDueSoon };
  }
  if (world === 'finora') {
    if (!['calm', 'watch', 'review'].includes(raw.status)) throw Error('Invalid finora pulse');
    return { status: raw.status, reviewCount: nonNegInt_(raw.reviewCount) };
  }
  if (world === 'yutori') {
    if (typeof raw.habitObservedToday !== 'boolean') throw Error('Invalid yutori pulse');
    return {
      openCount: nonNegInt_(raw.openCount),
      habitObservedToday: raw.habitObservedToday
    };
  }
  throw Error('Invalid world');
}

function publish(kind, dates) {
  if (!['habit', 'memory', 'win'].includes(kind) || !Array.isArray(dates))
    throw Error('Invalid event');
  const { store, owner } = ownerStore_();
  const year = String(new Date().getUTCFullYear());
  const key = 'SKY_' + kind;
  const previous = store.getProperty(key);
  const days = dates_(dates, year);
  // Financial targets have no historical completion date. Keep only the
  // first observation of a fully funded goal, never the balance or target.
  if (kind === 'win' && previous) {
    const old = JSON.parse(previous);
    if (old.owner === owner && dates_(old.days, year).length) return;
  }
  const next = JSON.stringify({ owner, days });
  if (previous !== next) store.setProperty(key, next);
}

function publishPulse(world, raw) {
  if (!['yutori', 'family', 'finora'].includes(world)) throw Error('Invalid world');
  const { store, owner } = ownerStore_();
  const value = sanitizePulse_(world, raw);
  const updatedAt = new Date().toISOString().slice(0, 10);
  const key = 'PULSE_' + world;
  const next = JSON.stringify({ owner, updatedAt, value });
  if (store.getProperty(key) !== next) store.setProperty(key, next);
}

function readOwnerPacket_(store, key, owner) {
  try {
    const data = JSON.parse(store.getProperty(key) || 'null');
    return data && data.owner === owner ? data : null;
  } catch (_) {
    return null;
  }
}

function snapshot() {
  const { store, owner } = ownerStore_();
  const year = String(new Date().getUTCFullYear());
  const result = {};
  for (const kind of ['habit', 'memory', 'win']) {
    const data = readOwnerPacket_(store, 'SKY_' + kind, owner);
    if (Array.isArray(data?.days)) result[kind] = dates_(data.days, year);
  }
  const pulse = {};
  for (const world of ['yutori', 'family', 'finora']) {
    const data = readOwnerPacket_(store, 'PULSE_' + world, owner);
    if (data && data.updatedAt === new Date().toISOString().slice(0, 10)) {
      try {
        pulse[world] = {
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt.slice(0, 10) : '',
          ...sanitizePulse_(world, data.value)
        };
      } catch (_) {}
    }
  }
  if (Object.keys(pulse).length) result.pulse = pulse;
  return result;
}
