import type { Report } from '@/game/model';

/* The town, seen from above the rooftops: every house is about three households who wanted work done.
 * A lit window is a finished job. The dark ones are money that got away, coloured by the reason. */
const KINDS = [
  { id: 'regular', label: 'Regular customers' },
  { id: 'new', label: 'New customers' },
  { id: 'full', label: 'Turned away, schedule full' },
  { id: 'no', label: 'Called, chose someone else' },
  { id: 'missed', label: 'Called, nobody answered' },
] as const;
type Kind = (typeof KINDS)[number]['id'];

export function counts(report: Report): Record<Kind, number> {
  return { regular: report.regularJobs, new: report.newJobs, full: report.turnedAway,
    no: report.answered - report.booked, missed: report.callsTotal - report.answered };
}
export function House({ kind, delay = 0 }: { kind: Kind; delay?: number }) {
  return <svg className={`house is-${kind}`} viewBox="0 0 20 22" aria-hidden="true" style={{ animationDelay: `${delay}ms` }}>
    <path className="house-body" d="M2 9.5 10 2l8 7.5V21H2z" /><rect className="house-window" x="6.5" y="11" width="7" height="6" rx=".6" />
  </svg>;
}
export function Street({ report, still = false }: { report: Report; still?: boolean }) {
  const count = counts(report);
  const houses = KINDS.flatMap(kind => Array.from({ length: Math.round(count[kind.id] / 3) }, () => kind.id));
  return <figure className={`street${still ? ' is-still' : ''}`}>
    <div className="street-rows" aria-hidden="true">{houses.map((kind, i) => <House key={i} kind={kind} delay={i * 11} />)}</div>
    <figcaption><ul>{KINDS.filter(kind => Math.round(count[kind.id]) > 0).map(kind => <li key={kind.id}>
      <House kind={kind.id} /><span>{kind.label}</span> <b>{Math.round(count[kind.id])}</b></li>)}</ul></figcaption>
  </figure>;
}
