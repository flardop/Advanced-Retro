import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/ui/AdminPageHeader';
import { getNoxConversionData } from '@/lib/retroville-admin/conversion';
import type { NoxConversionBreakdown } from '@/lib/retroville/conversionMetrics';
import { requireRetrovilleAdminPageSession } from '@/lib/retroville-admin/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: { absolute: 'Conversión del casting | RetroVille Admin' },
  robots: { index: false, follow: false },
};

function Breakdown({ title, rows }: { title: string; rows: NoxConversionBreakdown[] }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
      <h2 className="px-5 pt-5 text-lg font-semibold text-[var(--admin-text)]">{title}</h2>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b border-[var(--admin-border)] text-left text-[var(--admin-text-muted)]">
            <tr>
              <th className="px-5 py-4">Primera entrada de la sesión</th>
              <th className="px-5 py-4">Llegan</th>
              <th className="px-5 py-4">Reproducen</th>
              <th className="px-5 py-4">Abren Kickstarter</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-[var(--admin-border)] text-[var(--admin-text)]">
                <th scope="row" className="px-5 py-4 text-left font-medium">{row.key}</th>
                <td className="px-5 py-4">{row.landingSessions}</td>
                <td className="px-5 py-4">{row.playingSessions}</td>
                <td className="px-5 py-4">{row.kickstarterSessions}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr><td colSpan={4} className="px-5 py-5 text-[var(--admin-text-muted)]">Sin sesiones del experimento en este periodo.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function RetrovilleConversionPage({
  searchParams = {},
}: {
  searchParams?: { from?: string; to?: string };
}) {
  await requireRetrovilleAdminPageSession();
  let data: Awaited<ReturnType<typeof getNoxConversionData>> | undefined;
  let validationError = '';
  try {
    data = await getNoxConversionData(searchParams);
  } catch (error) {
    validationError = error instanceof Error ? error.message : 'El periodo no es válido.';
  }
  const summary = data?.status === 'verified' ? data.summary : null;

  return (
    <div className="space-y-7">
      <AdminPageHeader
        title="Conversión del casting de NOX"
        description="Sesiones registradas en la entrada para espectadores: llegan, reproducen el casting y abren Kickstarter. Un clic no confirma una aportación."
        breadcrumbs={[{ label: 'RetroVille Admin' }, { label: 'Conversión del casting' }]}
      />
      <form className="flex flex-wrap items-end gap-4 rounded-3xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        <label className="grid gap-2 text-sm text-[var(--admin-text-muted)]">
          Desde
          <input type="date" name="from" defaultValue={data?.range.fromDate || searchParams.from || ''} max={data?.range.today} required className="rounded-xl bg-[var(--admin-surface-2)] p-3 text-[var(--admin-text)]" />
        </label>
        <label className="grid gap-2 text-sm text-[var(--admin-text-muted)]">
          Hasta
          <input type="date" name="to" defaultValue={data?.range.toDate || searchParams.to || ''} max={data?.range.today} required className="rounded-xl bg-[var(--admin-surface-2)] p-3 text-[var(--admin-text)]" />
        </label>
        <button type="submit" className="rounded-xl bg-[var(--admin-primary)] px-5 py-3 text-sm text-white">Consultar periodo</button>
      </form>

      {validationError ? <p role="alert" className="text-[var(--admin-text)]">{validationError}</p> : null}
      {data?.status === 'unverified' ? (
        <section role="status" className="rounded-3xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 text-[var(--admin-text)]">
          <h2 className="font-semibold">No verificado</h2>
          <p className="mt-2 text-sm">{data.message}</p>
        </section>
      ) : null}

      {data?.status === 'verified' && summary ? (
        <>
          <p className="text-sm text-[var(--admin-text-muted)]">
            Periodo: {data.range.fromDate} a {data.range.toDate}, Europe/Madrid.
            {data.range.includesToday ? ' Hoy está incluido: el periodo sigue abierto y las sesiones pueden continuar.' : ' Periodo cerrado.'}
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Llegan a la página', summary.landingSessions],
              ['Reproducen el casting', summary.playingSessions],
              ['Abren Kickstarter', summary.kickstarterSessions],
            ].map(([label, count]) => (
              <div key={label} className="rounded-3xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
                <h2 className="text-sm text-[var(--admin-text-muted)]">{label}</h2>
                <p className="mt-3 text-3xl font-semibold text-[var(--admin-text)]">{Number(count).toLocaleString('es-ES')}</p>
                <p className="mt-2 text-xs text-[var(--admin-text-muted)]">Sesiones distintas con llegada registrada en el mismo periodo</p>
              </div>
            ))}
          </div>
          <Breakdown title="Origen" rows={data.bySource} />
          <Breakdown title="Pieza de entrada" rows={data.byContent} />
          <p className="max-w-3xl text-sm leading-6 text-[var(--admin-text-muted)]">
            Cada sesión se cuenta una vez por etapa. Reproducciones y aperturas de Kickstarter necesitan una llegada
            anterior o simultánea dentro del periodo. Una apertura puede ocurrir sin reproducir el vídeo. El origen y la
            pieza se asignan a la primera llegada de la sesión. Se excluyen eventos de prueba con rv_test=1.
            Son sesiones del experimento, no personas únicas ni el tráfico total de la web. Las aportaciones se comprueban en Kickstarter.
          </p>
        </>
      ) : null}
    </div>
  );
}
