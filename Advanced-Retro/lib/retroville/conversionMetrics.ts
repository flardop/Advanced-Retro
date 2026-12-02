import {
  isNoxCampaignSource,
  isNoxEntryContent,
  NOX_CONVERSION_EVENTS,
  NOX_CONVERSION_EXPERIMENT,
} from './conversionExperiment';

export type NoxConversionEvent = {
  event_name: string;
  session_id: string | null;
  created_at: string;
  path?: string | null;
  meta?: Record<string, unknown> | null;
};

export type NoxConversionCounts = {
  landingSessions: number;
  playingSessions: number;
  kickstarterSessions: number;
};

export type NoxConversionBreakdown = NoxConversionCounts & { key: string };

export function isNoxConversionTestEvent(event: NoxConversionEvent) {
  const flag = event.meta?.rv_test;
  if (flag === true || flag === '1' || flag === 1) return true;
  try {
    return new URL(event.path || '/', 'https://retroville.es').searchParams.getAll('rv_test').includes('1');
  } catch {
    return false;
  }
}

function emptyCounts(): NoxConversionCounts {
  return { landingSessions: 0, playingSessions: 0, kickstarterSessions: 0 };
}

export function countNoxConversionSessions(
  events: NoxConversionEvent[],
  range: { from: string; untilExclusive: string }
) {
  const from = Date.parse(range.from);
  const until = Date.parse(range.untilExclusive);
  if (!Number.isFinite(from) || !Number.isFinite(until) || from >= until) {
    throw new Error('El periodo de conversión no es válido.');
  }

  const eligibleEvents = events.filter((event) => {
    const timestamp = Date.parse(event.created_at);
    return (
      event.meta?.experiment === NOX_CONVERSION_EXPERIMENT &&
      event.meta?.location === 'viewer_landing' &&
      Boolean(event.session_id?.trim()) &&
      NOX_CONVERSION_EVENTS.some((name) => name === event.event_name) &&
      Number.isFinite(timestamp) && timestamp >= from && timestamp < until &&
      !isNoxConversionTestEvent(event)
    );
  });
  const firstView = new Map<string, NoxConversionEvent>();
  for (const event of eligibleEvents) {
    if (event.event_name !== 'retroville_viewer_landing_view') continue;
    const sessionId = event.session_id!.trim();
    const current = firstView.get(sessionId);
    if (!current || Date.parse(event.created_at) < Date.parse(current.created_at)) {
      firstView.set(sessionId, event);
    }
  }

  const playing = new Set<string>();
  const kickstarter = new Set<string>();
  for (const event of eligibleEvents) {
    const sessionId = event.session_id!.trim();
    const view = firstView.get(sessionId);
    if (!view || Date.parse(event.created_at) < Date.parse(view.created_at)) continue;
    if (event.event_name === 'retroville_video_started') playing.add(sessionId);
    if (event.event_name === 'retroville_buyer_cta_click' && event.meta?.action === 'open_kickstarter') {
      kickstarter.add(sessionId);
    }
  }

  const bySource = new Map<string, NoxConversionBreakdown>();
  const byContent = new Map<string, NoxConversionBreakdown>();
  for (const [sessionId, view] of firstView) {
    const source = isNoxCampaignSource(view.meta?.utm_source) ? view.meta.utm_source : 'sin-identificar';
    const content = isNoxEntryContent(view.meta?.content_id) ? view.meta.content_id : 'sin-etiqueta';
    for (const [map, key] of [[bySource, source], [byContent, content]] as const) {
      const counts = map.get(key) || { key, ...emptyCounts() };
      counts.landingSessions += 1;
      if (playing.has(sessionId)) counts.playingSessions += 1;
      if (kickstarter.has(sessionId)) counts.kickstarterSessions += 1;
      map.set(key, counts);
    }
  }

  const sortBreakdown = (map: Map<string, NoxConversionBreakdown>) =>
    [...map.values()].sort((left, right) => right.landingSessions - left.landingSessions || left.key.localeCompare(right.key));

  return {
    summary: {
      landingSessions: firstView.size,
      playingSessions: playing.size,
      kickstarterSessions: kickstarter.size,
    },
    bySource: sortBreakdown(bySource),
    byContent: sortBreakdown(byContent),
  };
}
