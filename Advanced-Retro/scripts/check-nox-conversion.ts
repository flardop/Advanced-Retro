import assert from 'node:assert/strict';
import { resolveNoxCampaignEntry, NOX_CONVERSION_EXPERIMENT } from '../lib/retroville/conversionExperiment';
import { countNoxConversionSessions, type NoxConversionEvent } from '../lib/retroville/conversionMetrics';
import { getNoxConversionRange } from '../lib/retroville-admin/conversion';

const range = { from: '2026-12-02T00:00:00Z', untilExclusive: '2026-12-03T00:00:00Z' };
const view = 'retroville_viewer_landing_view';
const play = 'retroville_video_started';
const click = 'retroville_buyer_cta_click';
function event(session: string, name: string, time: string, overrides: Partial<NoxConversionEvent> = {}): NoxConversionEvent {
  return {
    session_id: session,
    event_name: name,
    created_at: `2026-12-02T${time}Z`,
    path: '/apoya',
    ...overrides,
    meta: {
      experiment: NOX_CONVERSION_EXPERIMENT,
      location: 'viewer_landing',
      utm_source: 'instagram',
      content_id: 'a-actitud',
      ...(name === click ? { action: 'open_kickstarter' } : {}),
      ...overrides.meta,
    },
  };
}

const events = [
  event('a', view, '10:00:00'),
  event('a', view, '10:01:00', { meta: { utm_source: 'facebook' } }),
  event('a', play, '10:02:00'), event('a', play, '10:02:20'),
  event('a', click, '10:03:00'), event('a', click, '10:03:20'),
  event('b', click, '09:59:00'),
  event('b', view, '10:04:00', { meta: { utm_source: 'facebook', content_id: 'b-ropa' } }),
  event('b', click, '10:05:00'),
  event('orphan', play, '10:05:00'), event('orphan', click, '10:06:00'),
  event('qa', view, '10:00:00', { path: '/apoya?rv_test=0&rv_test=1' }),
  event('qa', click, '10:01:00'),
  event('qa-meta', view, '10:00:00', { meta: { rv_test: true } }),
  event('other-experiment', view, '10:00:00', { meta: { experiment: 'other' } }),
  event('before-window', view, '10:00:00', { created_at: '2026-12-01T22:00:00Z' }),
  event('before-window', click, '10:01:00'),
  event('after-window', view, '10:00:00', { created_at: range.untilExclusive }),
  event('g', view, '10:00:00', { meta: { utm_source: 'unknown-source', content_id: 'perfil' } }),
  event('g', play, '10:02:00'),
  event('h', view, '10:00:00', { meta: { utm_source: 'web', content_id: 'unknown-content' } }),
  event('h', play, '09:59:00'),
  event('h', click, '10:01:00', { meta: { action: 'open_press_kit' } }),
  event(' ', view, '10:00:00'),
];

const counts = countNoxConversionSessions(events.reverse(), range);
assert.deepEqual(counts.summary, { landingSessions: 4, playingSessions: 2, kickstarterSessions: 2 });
assert.equal(counts.bySource.find((row) => row.key === 'instagram')?.landingSessions, 1);
assert.equal(counts.bySource.find((row) => row.key === 'facebook')?.kickstarterSessions, 1);
assert.equal(counts.bySource.find((row) => row.key === 'sin-identificar')?.playingSessions, 1);
assert.equal(counts.byContent.find((row) => row.key === 'sin-etiqueta')?.landingSessions, 1);
for (const rows of [counts.bySource, counts.byContent]) {
  for (const key of ['landingSessions', 'playingSessions', 'kickstarterSessions'] as const) {
    assert.equal(rows.reduce((sum, row) => sum + row[key], 0), counts.summary[key]);
  }
}
assert.throws(() => countNoxConversionSessions([], { from: 'invalid', untilExclusive: range.untilExclusive }));
assert.equal(countNoxConversionSessions([
  event('boundary', view, '00:00:00'),
  event('boundary', click, '00:00:01'),
], range).summary.kickstarterSessions, 1);

const expectedRefs = {
  web: 'agt1xc', instagram: '6nw18n', facebook: '8035ex', youtube: '7k7s45',
  tiktok: '1aytzv', x: '543w76', threads: '74ab5u',
};
for (const [source, ref] of Object.entries(expectedRefs)) {
  const entry = resolveNoxCampaignEntry({ utm_source: source, utm_content: 'b-ropa' });
  const url = new URL(entry.campaignUrl);
  assert.equal(url.origin, 'https://www.kickstarter.com');
  assert.equal(url.searchParams.get('ref'), ref);
  assert.equal(url.searchParams.get('utm_source'), source);
  assert.equal(url.searchParams.get('utm_content'), 'b-ropa');
}
for (const source of ['constructor', '__proto__', 'unknown', ['instagram', 'facebook']]) {
  const entry = resolveNoxCampaignEntry({ utm_source: source, utm_content: 'unexpected' });
  assert.equal(entry.source, 'web');
  assert.equal(new URL(entry.campaignUrl).searchParams.get('ref'), 'agt1xc');
  assert.equal(new URL(entry.campaignUrl).searchParams.has('utm_content'), false);
}
assert.equal(resolveNoxCampaignEntry({ rv_test: '1' }).isTest, true);
assert.equal(resolveNoxCampaignEntry({ rv_test: ['0', '1'] }).isTest, true);
assert.equal(resolveNoxCampaignEntry({ rv_test: '0' }).isTest, false);

const winter = getNoxConversionRange({ from: '2026-12-02', to: '2026-12-02' }, new Date('2026-12-03T12:00:00Z'));
assert.equal(winter.from, '2026-12-01T23:00:00.000Z');
assert.equal(winter.untilExclusive, '2026-12-02T23:00:00.000Z');
const dstStart = getNoxConversionRange({ from: '2027-03-28', to: '2027-03-28' }, new Date('2027-03-29T12:00:00Z'));
assert.equal((Date.parse(dstStart.untilExclusive) - Date.parse(dstStart.from)) / 3_600_000, 23);
const dstEnd = getNoxConversionRange({ from: '2026-10-25', to: '2026-10-25' }, new Date('2026-10-26T12:00:00Z'));
assert.equal((Date.parse(dstEnd.untilExclusive) - Date.parse(dstEnd.from)) / 3_600_000, 25);
const partial = getNoxConversionRange({ from: '2026-12-02', to: '2026-12-02' }, new Date('2026-12-02T12:00:00Z'));
assert.equal(partial.untilExclusive, '2026-12-02T12:00:00.000Z');
assert.equal(partial.includesToday, true);
assert.throws(() => getNoxConversionRange({ from: '2026-02-31' }));
assert.throws(() => getNoxConversionRange({ from: '2026-11-01', to: '2026-12-02' }));
assert.throws(() => getNoxConversionRange({ from: '2026-12-03', to: '2026-12-02' }));
console.log('PASS: cohortes por sesión, intersecciones, deduplicación, QA, atribución, referencias y periodos Madrid/DST.');
