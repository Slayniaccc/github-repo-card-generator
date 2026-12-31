import { Refresh, Shirt } from 'iconoir-react';
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  ATTRIBUTE_INFO,
  ATTRIBUTE_ORDER,
  initialsFor,
  languageCode,
  topLanguage,
  type Attributes,
} from '../../shared/scouting';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import type { GitHubUser } from '../../types';

interface PlayerCardProps {
  user: GitHubUser;
  result: ScoutingResult;
  onMakeCard: () => void;
}

export interface CardFaceProps {
  overall: number;
  position: string | null;
  login: string;
  initials: string;
  attributes: Attributes;
  ratedAt: string;
}

/** The front of the card: rating, position, name and the six attributes. */
export function CardFace({ overall, position, login, initials, attributes, ratedAt }: CardFaceProps) {
  return (
    <>
      <div className="flex items-start justify-between">
        <div>
          <div className="num text-7xl leading-none">{overall}</div>
          {position && <div className="num mt-1 text-2xl opacity-85">{position}</div>}
        </div>
        <div className="player-face-photo num">{initials}</div>
      </div>
      <div className="num mt-auto truncate pt-8 text-3xl">{login}</div>
      <div className="player-rule" />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {ATTRIBUTE_ORDER.map((key) => (
          <div className="flex items-baseline gap-2" key={key}>
            <dt className="sr-only">{ATTRIBUTE_INFO[key].label}</dt>
            <dd className="num min-w-8 text-2xl">{attributes[key]}</dd>
            <span aria-hidden="true" className="text-sm">
              {ATTRIBUTE_INFO[key].label}
            </span>
          </div>
        ))}
      </dl>
      <div className="mt-4 text-xs opacity-70">
        Scouted {new Date(ratedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
      </div>
    </>
  );
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function PlayerCard({ user, result, onMakeCard }: PlayerCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0, px: 50, py: 50 });
  const frame = useRef<number | null>(null);
  const best = [...result.repos].sort((a, b) => b.score - a.score).slice(0, 3);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || reduceMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() =>
      setTilt({ x: -(y - 0.5) * 8, y: (x - 0.5) * 10, px: x * 100, py: y * 100 }),
    );
  }

  const label = `Player card for ${user.login}: rating ${result.overall}. ${ATTRIBUTE_ORDER.map(
    (key) => `${ATTRIBUTE_INFO[key].label} ${result.attributes[key]}`,
  ).join(', ')}.`;

  return (
    <div className="grid gap-3">
      <div
        className="player-stage"
        onPointerLeave={() => setTilt({ x: 0, y: 0, px: 50, py: 50 })}
        onPointerMove={onPointerMove}
      >
        <div
          aria-label={label}
          className={`player-card ${flipped ? 'is-flipped' : ''}`}
          role="img"
          style={
            {
              '--tilt-x': `${tilt.x}deg`,
              '--tilt-y': `${tilt.y}deg`,
              '--light-x': `${tilt.px}%`,
              '--light-y': `${tilt.py}%`,
            } as CSSProperties
          }
        >
          <div aria-hidden={flipped} className="player-face player-front">
            <CardFace
              attributes={result.attributes}
              initials={initialsFor(user.name, user.login)}
              login={user.login}
              overall={result.overall}
              position={languageCode(topLanguage(result.languageBytes))}
              ratedAt={result.ratedAt}
            />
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
            <div className="player-rule mt-auto" />
            <p className="text-sm opacity-85">
              {result.rated} of {result.eligible} repos rated. {result.summary}
            </p>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <button className="button button-primary flex-1" onClick={onMakeCard} type="button">
          <Shirt /> Make card
        </button>
        <button
          aria-pressed={flipped}
          className="button button-secondary"
          onClick={() => setFlipped((value) => !value)}
          type="button"
        >
          <Refresh /> {flipped ? 'Ratings' : 'Best repos'}
        </button>
      </div>
    </div>
  );
}
