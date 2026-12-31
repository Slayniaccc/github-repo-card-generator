import { ArrowRight, Search } from 'iconoir-react';
import { useId, useState, type ReactNode } from 'react';
import { Spinner } from '../../components/Spinner';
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

// What the matcher found in Slayniaccc's repos for a placement ad, on 31 Dec 2026.
const PROVES = [
  { skill: 'TypeScript', repos: '5 repos, all with tests' },
  { skill: 'Spring Boot', repos: 'tickmap-service, springboot-tasks-api' },
  { skill: 'Docker', repos: 'Sports-Conflict-Tracker' },
  { skill: 'Automated testing', repos: 'tests in 7 repos' },
];

interface LandingProps {
  username: string;
  onUsernameChange: (username: string) => void;
  suggestions: string[];
  loading: boolean;
  onSubmit: (username: string, ad: string) => void;
  recent: ReactNode;
}

/** The first screen: paste a job ad, get one page of proof from your repos. */
export function Landing({ username, onUsernameChange, suggestions, loading, onSubmit, recent }: LandingProps) {
  const [ad, setAd] = useState('');
  const userId = useId();
  const adId = useId();

  return (
    <section aria-labelledby="landing-title" className="landing">
      <div className="landing-copy">
        <h1 className="landing-title" id="landing-title">
          Show employers what your GitHub proves
        </h1>
        <p className="landing-lede">
          Paste a job ad. Scouted matches each requirement to the repos that show it, links every claim to the files,
          and gives you one page to put in your application.
        </p>
        <form
          className="landing-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(username, ad);
          }}
        >
          <label className="landing-label" htmlFor={userId}>
            Your GitHub username
          </label>
          <div className="search">
            <Search className="search-icon" />
            <input
              autoComplete="username"
              id={userId}
              list={`${userId}-suggestions`}
              onChange={(event) => onUsernameChange(event.target.value)}
              placeholder="e.g. Slayniaccc"
              spellCheck={false}
              value={username}
            />
            <datalist id={`${userId}-suggestions`}>
              {suggestions.map((suggestion) => (
                <option key={suggestion} value={suggestion} />
              ))}
            </datalist>
          </div>
          <label className="landing-label mt-4" htmlFor={adId}>
            Job ad <span className="text-muted">(optional, stays in this browser)</span>
          </label>
          <textarea
            className="field min-h-28 resize-y"
            id={adId}
            onChange={(event) => setAd(event.target.value)}
            placeholder="Paste the description: “You’ll write Java and TypeScript, work with REST APIs…”"
            value={ad}
          />
          <button className="button button-primary button-lg mt-4 justify-self-start" disabled={loading} type="submit">
            {loading ? <Spinner /> : <ArrowRight />}
            {ad.trim() ? 'Match my repos' : 'Scout my repos'}
          </button>
        </form>
        {recent}
      </div>

      <figure className="landing-proof">
        <div className="player-card is-still" role="img" aria-label="Example player card for Slayniaccc, rated 61">
          <div aria-hidden="true" className="player-face player-front">
            <CardFace {...EXAMPLE} />
          </div>
        </div>
        <div className="proof-sheet" aria-label="Example: requirements from a placement ad">
          <p className="proof-title">Software Engineering Placement: 10 of 10 shown</p>
          <ul>
            {PROVES.map((row) => (
              <li key={row.skill}>
                <span className="text-heading">{row.skill}</span>
                <span>{row.repos}</span>
              </li>
            ))}
          </ul>
        </div>
        <figcaption>Example: Slayniaccc, December 2026</figcaption>
      </figure>
    </section>
  );
}
