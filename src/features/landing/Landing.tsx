import type { ReactNode } from 'react';
import { CardFace } from '../scouting/PlayerCard';

// A real rating, taken from the app on 30 Dec 2026, and labelled as an example.
const EXAMPLE = {
  overall: 61,
  position: 'TS',
  login: 'Slayniaccc',
  initials: 'AA',
  attributes: { quality: 57, consistency: 91, docs: 59, shipping: 40, range: 75, impact: 31 },
  ratedAt: '2026-12-30T12:00:00Z',
};

/** The first screen: what Scouted does on one side, a real card on the other. */
export function Landing({ search, recent }: { search: ReactNode; recent: ReactNode }) {
  return (
    <section aria-labelledby="landing-title" className="landing">
      <div className="landing-copy">
        <h1 className="landing-title" id="landing-title">
          Scout a GitHub profile like a player
        </h1>
        <p className="landing-lede">
          Scouted checks every repo for tests, CI, a README, a licence and recent work, then rates the profile out of
          99. Each number links to the files behind it, with the fixes that would raise it.
        </p>
        {search}
        {recent}
      </div>
      <figure className="landing-card">
        <div className="player-card is-still" role="img" aria-label="Example player card for Slayniaccc, rated 61">
          <div aria-hidden="true" className="player-face player-front">
            <CardFace {...EXAMPLE} />
          </div>
        </div>
        <figcaption>Example: Slayniaccc, December 2026</figcaption>
      </figure>
    </section>
  );
}
