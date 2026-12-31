import { ChartLine } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { useToken } from '../../hooks/useApi';
import { errorMessage, isAbortError } from '../../lib/api/errors';
import { fetchHistory, historyCost } from '../../lib/scouting/fetchHistory';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { ATTRIBUTE_INFO, ATTRIBUTE_ORDER, changesBetween, type RatingPoint } from '../../shared/scouting';
import type { GitHubRepo } from '../../types';

type State =
  | { status: 'idle' }
  | { status: 'loading'; done: number; total: number }
  | { status: 'ready'; points: RatingPoint[] }
  | { status: 'error'; message: string };

interface RatingHistoryProps {
  login: string;
  repos: GitHubRepo[];
  result: ScoutingResult;
}

const month = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short' });
const monthYear = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** "Jul", with the year added on the first label and wherever it changes. */
function axisLabel(points: RatingPoint[], index: number): string {
  if (index === points.length - 1) return 'Now';
  const year = new Date(points[index].date).getFullYear();
  const changed = index === 0 || new Date(points[index - 1].date).getFullYear() !== year;
  return changed ? `${month(points[index].date)} ${year}` : month(points[index].date);
}

export function RatingHistory({ login, repos, result }: RatingHistoryProps) {
  const token = useToken();
  const [state, setState] = useState<State>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);
  const cost = historyCost(result.repos.length);

  useEffect(() => {
    controller.current?.abort();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new rating makes the old history stale
    setState({ status: 'idle' });
  }, [result]);
  useEffect(() => () => controller.current?.abort(), []);

  async function load() {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ status: 'loading', done: 0, total: 0 });
    try {
      const points = await fetchHistory(login, repos, result, {
        signal: current.signal,
        onProgress: (done, total) => !current.signal.aborted && setState({ status: 'loading', done, total }),
      });
      if (!current.signal.aborted) setState({ status: 'ready', points });
    } catch (reason) {
      if (isAbortError(reason)) return;
      setState({ status: 'error', message: errorMessage(reason, 'Could not load the history.') });
    }
  }

  return (
    <section aria-labelledby="history-title" className="card mb-6 p-5 sm:p-6">
      <h2 className="text-xl font-medium text-heading" id="history-title">
        Rating over time
      </h2>
      <p className="mt-1 text-sm text-muted">
        Replays each repo’s files at the end of every month for the last six months and rates them with today’s rules.
        Stars and languages use today’s figures, as GitHub doesn’t keep their history.
      </p>

      {state.status === 'idle' &&
        (token ? (
          <button className="button button-secondary mt-4" onClick={() => void load()} type="button">
            <ChartLine size={18} /> Show rating history
          </button>
        ) : (
          <p className="mt-4 rounded-lg border border-line px-4 py-3 text-sm text-app">
            This needs about {cost} requests, more than GitHub allows without a token. Add one with the key button to
            see it.
          </p>
        ))}

      {state.status === 'loading' && (
        <div className="mt-4" aria-live="polite">
          <p className="text-sm text-app">
            {state.total ? `Replaying history: ${state.done} of ${state.total} snapshots` : 'Starting'}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
            <div
              className="h-full bg-accent"
              style={{ width: state.total ? `${(state.done / state.total) * 100}%` : '4%' }}
            />
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {state.message}{' '}
          <button className="text-link underline" onClick={() => void load()} type="button">
            Try again
          </button>
        </p>
      )}

      {state.status === 'ready' && <HistoryChart points={state.points} />}
    </section>
  );
}

const W = 640;
const H = 220;
const PAD = { left: 36, right: 16, top: 24, bottom: 28 };

function HistoryChart({ points }: { points: RatingPoint[] }) {
  const [active, setActive] = useState(points.length - 1);
  const x = (index: number) => PAD.left + (index / Math.max(1, points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - value / 99) * (H - PAD.top - PAD.bottom);
  const first = points[0];
  const last = points[points.length - 1];
  const steps = points.slice(1).map((point, index) => ({
    point,
    delta: point.overall - points[index].overall,
    changes: changesBetween(points[index], point).filter((change) => change.check !== 'recent' || change.gained),
  }));
  const biggest = [...steps].sort((a, b) => b.delta - a.delta)[0];
  const shown = points[active];

  return (
    <div className="mt-4">
      <p className="text-app">
        <span className="num mr-2 text-4xl text-heading">
          {first.overall} → {last.overall}
        </span>
        since {monthYear(first.date)}.
        {biggest &&
          biggest.delta > 0 &&
          ` Biggest jump: +${biggest.delta} in the month to ${monthYear(biggest.point.date)}.`}
      </p>

      <svg
        aria-label={`Rating by month: ${points.map((point) => `${monthYear(point.date)} ${point.overall}`).join(', ')}.`}
        className="mt-4 w-full"
        role="img"
        viewBox={`0 0 ${W} ${H}`}
      >
        {[25, 50, 75].map((tick) => (
          <g key={tick}>
            <line className="history-grid" x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className="history-axis" textAnchor="end" x={PAD.left - 8} y={y(tick) + 4}>
              {tick}
            </text>
          </g>
        ))}
        <polyline
          className="history-line"
          points={points.map((point, index) => `${x(index)},${y(point.overall)}`).join(' ')}
        />
        {points.map((point, index) => (
          <g key={point.date}>
            <circle
              className={`history-dot ${index === active ? 'is-active' : ''}`}
              cx={x(index)}
              cy={y(point.overall)}
              onMouseEnter={() => setActive(index)}
              r={index === active ? 6 : 4}
            />
            <text className="history-value" textAnchor="middle" x={x(index)} y={y(point.overall) - 12}>
              {point.overall}
            </text>
            <text className="history-axis" textAnchor="middle" x={x(index)} y={H - 6}>
              {axisLabel(points, index)}
            </text>
          </g>
        ))}
      </svg>

      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Pick a month">
        {points.map((point, index) => (
          <button
            aria-pressed={index === active}
            className="kit-option"
            key={point.date}
            onClick={() => setActive(index)}
            type="button"
          >
            {axisLabel(points, index)}
          </button>
        ))}
      </div>

      <dl aria-live="polite" className="mt-4 grid grid-cols-3 gap-x-4 gap-y-2 sm:grid-cols-6">
        {ATTRIBUTE_ORDER.map((key) => (
          <div key={key}>
            <dt className="text-xs text-muted">{ATTRIBUTE_INFO[key].label}</dt>
            <dd className="num text-2xl text-heading">{shown.attributes[key]}</dd>
          </div>
        ))}
      </dl>

      <h3 className="mt-6 font-medium text-heading">What moved it</h3>
      <ol className="mt-2 grid gap-2 text-sm">
        {steps
          .filter((step) => step.changes.length > 0)
          .reverse()
          .map((step) => (
            <li
              className="grid grid-cols-[4.5rem_3rem_minmax(0,1fr)] gap-2 border-t border-line pt-2"
              key={step.point.date}
            >
              <span className="text-muted">{axisLabel(points, points.indexOf(step.point))}</span>
              <span className="num text-lg text-heading">
                {step.delta > 0 ? `+${step.delta}` : step.delta === 0 ? '±0' : step.delta}
              </span>
              <span className="text-app">
                {step.changes
                  .slice(0, 4)
                  .map((change) => change.text)
                  .join('. ')}
                {step.changes.length > 4 && `, and ${step.changes.length - 4} more`}.
              </span>
            </li>
          ))}
      </ol>
    </div>
  );
}
