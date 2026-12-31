import { ArrowsClockwise, IdentificationBadge } from '@phosphor-icons/react';
import { useRef, useState, type PointerEvent } from 'react';
import { ATTRIBUTE_INFO, ATTRIBUTE_ORDER, initialsFor, languageCode, topLanguage } from '../../shared/scouting';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import type { GitHubUser } from '../../types';

interface PlayerCardProps {
  user: GitHubUser;
  result: ScoutingResult;
  onMakeCard: () => void;
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function PlayerCard({ user, result, onMakeCard }: PlayerCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const frame = useRef<number | null>(null);
  const language = topLanguage(result.languageBytes);
  const best = [...result.repos].sort((a, b) => b.score - a.score).slice(0, 3);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || reduceMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => setTilt({ x: -y * 10, y: x * 12 }));
  }

  const label = `Player card for ${user.login}: rating ${result.overall}. ${ATTRIBUTE_ORDER.map(
    (key) => `${ATTRIBUTE_INFO[key].label} ${result.attributes[key]}`,
  ).join(', ')}.`;

  return (
    <div className="grid gap-3">
      <div className="player-stage" onPointerLeave={() => setTilt({ x: 0, y: 0 })} onPointerMove={onPointerMove}>
        <div
          aria-label={label}
          className={`player-card ${flipped ? 'is-flipped' : ''}`}
          role="img"
          style={{ '--tilt-x': `${tilt.x}deg`, '--tilt-y': `${tilt.y}deg` } as React.CSSProperties}
        >
          <div aria-hidden={flipped} className="player-face player-front">
            <div className="flex items-start justify-between">
              <div>
                <div className="num text-7xl leading-none">{result.overall}</div>
                {language && <div className="num mt-1 text-2xl opacity-85">{languageCode(language)}</div>}
              </div>
              <div className="player-face-photo num">{initialsFor(user.name, user.login)}</div>
            </div>
            <div className="num mt-8 truncate text-3xl">{user.login}</div>
            <div className="player-rule" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              {ATTRIBUTE_ORDER.map((key) => (
                <div className="flex items-baseline gap-2" key={key}>
                  <dt className="sr-only">{ATTRIBUTE_INFO[key].label}</dt>
                  <dd className="num min-w-8 text-2xl">{result.attributes[key]}</dd>
                  <span aria-hidden="true" className="text-sm">
                    {ATTRIBUTE_INFO[key].label}
                  </span>
                </div>
              ))}
            </dl>
            <div className="mt-4 text-xs opacity-70">
              Scouted {new Date(result.ratedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
            </div>
          </div>
          <div aria-hidden={!flipped} className="player-face player-back">
            <div className="text-sm opacity-80">Best repos</div>
            <ol className="mt-3 grid gap-3">
              {best.map((repo) => (
                <li className="flex items-baseline gap-3" key={repo.name}>
                  <span className="num w-10 text-3xl">{repo.score}</span>
                  <span className="truncate">{repo.name}</span>
                </li>
              ))}
            </ol>
            <div className="player-rule" />
            <p className="text-sm opacity-85">
              {result.rated} of {result.eligible} repos rated. {result.summary}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="button button-primary" onClick={onMakeCard} type="button">
          <IdentificationBadge size={18} /> Make card
        </button>
        <button
          aria-pressed={flipped}
          className="button button-secondary"
          onClick={() => setFlipped((value) => !value)}
          type="button"
        >
          <ArrowsClockwise size={18} /> {flipped ? 'Ratings' : 'Best repos'}
        </button>
      </div>
    </div>
  );
}
