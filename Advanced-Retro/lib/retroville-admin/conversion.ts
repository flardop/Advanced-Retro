import { supabaseService } from '@/lib/supabase/service';
import { NOX_CONVERSION_EVENTS, NOX_CONVERSION_EXPERIMENT } from '@/lib/retroville/conversionExperiment';
import { countNoxConversionSessions, type NoxConversionEvent } from '@/lib/retroville/conversionMetrics';

const DAY_MS = 86_400_000;
const PAGE_SIZE = 1000;
const MAX_ROWS = 10_000;

function madridDate(value: Date) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(value);
}

function dateStamp(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Selecciona fechas válidas.');
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== value) {
    throw new Error('Selecciona fechas válidas.');
  }
  return parsed;
}

function madridMidnight(value: string) {
  const desired = dateStamp(value);
  let timestamp = desired;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  for (let index = 0; index < 2; index += 1) {
    const parts = formatter.formatToParts(new Date(timestamp));
    const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
    const represented = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
    timestamp += desired - represented;
  }
  return timestamp;
}

export function getNoxConversionRange(input: { from?: string; to?: string }, now = new Date()) {
  const today = madridDate(now);
  const to = input.to || today;
  const from = input.from || new Date(dateStamp(to) - 6 * DAY_MS).toISOString().slice(0, 10);
  const fromStamp = dateStamp(from);
  const toStamp = dateStamp(to);
  const days = (toStamp - fromStamp) / DAY_MS + 1;
  if (days < 1 || days > 31) throw new Error('Elige un periodo de 1 a 31 días.');
  if (to > today) throw new Error('La fecha final no puede estar en el futuro.');
  const nextDate = new Date(toStamp + DAY_MS).toISOString().slice(0, 10);
  const untilTimestamp = Math.min(madridMidnight(nextDate), now.getTime());
  return {
    fromDate: from,
    toDate: to,
    today,
    from: new Date(madridMidnight(from)).toISOString(),
    untilExclusive: new Date(untilTimestamp).toISOString(),
    includesToday: to === today,
  };
}

export async function getNoxConversionData(input: { from?: string; to?: string }) {
  const range = getNoxConversionRange(input);
  if (!supabaseService) {
    return { status: 'unverified' as const, range, message: 'No está disponible la conexión de lectura de analíticas.' };
  }
  const events: NoxConversionEvent[] = [];
  try {
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
      const { data, error } = await supabaseService
        .from('analytics_events')
        .select('event_name,session_id,created_at,path,meta')
        .eq('meta->>experiment', NOX_CONVERSION_EXPERIMENT)
        .in('event_name', [...NOX_CONVERSION_EVENTS])
        .gte('created_at', range.from)
        .lt('created_at', range.untilExclusive)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(10_000));
      if (error || !data) {
        return { status: 'unverified' as const, range, message: 'No se ha podido completar la lectura. No se muestran cifras parciales.' };
      }
      events.push(...(data as NoxConversionEvent[]));
      if (data.length < PAGE_SIZE) {
        return { status: 'verified' as const, range, ...countNoxConversionSessions(events, range) };
      }
    }
    return { status: 'unverified' as const, range, message: 'Hay más datos de los que permite esta consulta. Acota el periodo para obtener un recuento completo.' };
  } catch {
    return { status: 'unverified' as const, range, message: 'La consulta de analíticas no está disponible. Las cifras siguen sin verificar.' };
  }
}
