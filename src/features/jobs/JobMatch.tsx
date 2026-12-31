import { CheckCircle, Circle, CircleHalf } from '@phosphor-icons/react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { errorMessage } from '../../lib/api/errors';
import { fetchRepoEvidence } from '../../lib/jobs/fetchEvidence';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { matchJob, type JobMatch as Match, type SkillMatch } from '../../shared/jobs/match';
import type { GitHubRepo } from '../../types';

const EXAMPLE_AD = `Software Engineering Placement (12 months)

You'll join a small team building internal tools and APIs. You'll write Java and TypeScript, work with REST APIs and SQL databases, and use Git, CI/CD pipelines and automated testing every day. Experience with React, Spring Boot or Docker is a plus.

We're looking for good communication, teamwork and an Agile mindset.`;

interface JobMatchProps {
  login: string;
  repos: GitHubRepo[];
  result: ScoutingResult;
}

const STRENGTH = {
  proven: { label: 'Shown', icon: CheckCircle, tone: 'text-app' },
  some: { label: 'Some evidence', icon: CircleHalf, tone: 'text-app' },
  gap: { label: 'Not shown', icon: Circle, tone: 'text-muted' },
} as const;

export function JobMatch({ login, repos, result }: JobMatchProps) {
  const [ad, setAd] = useState('');
  const [match, setMatch] = useState<Match | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const fieldId = useId();
  const errorId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (ad.trim().length < 20) {
      setError('Paste the job description first.');
      return;
    }
    controller.current?.abort();
    controller.current = new AbortController();
    setBusy(true);
    setError('');
    try {
      const evidence = await fetchRepoEvidence(login, repos, result, controller.current.signal);
      const next = matchJob(ad, evidence);
      if (next.requirements.length === 0)
        setError('No technical skills found in that text. Paste the full description.');
      setMatch(next);
    } catch (reason) {
      setError(errorMessage(reason, 'Could not read the repos.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="job-title" className="card mb-6 p-5 sm:p-6">
      <h2 className="text-xl font-medium text-heading" id="job-title">
        Match a job ad
      </h2>
      <p className="mt-1 text-sm text-muted">
        Paste a job description to see which requirements your public repos prove. The text stays in this browser.
      </p>
      <form className="mt-4 grid gap-2" noValidate onSubmit={(event) => void submit(event)}>
        <label className="text-sm text-app" htmlFor={fieldId}>
          Job description
        </label>
        <textarea
          aria-describedby={errorId}
          className="field min-h-36 resize-y"
          id={fieldId}
          onChange={(event) => {
            setAd(event.target.value);
            setError('');
          }}
          value={ad}
        />
        <p aria-live="polite" className="min-h-5 text-sm text-danger" id={errorId}>
          {error}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? 'Matching' : 'Match'}
          </button>
          <button
            className="button button-secondary"
            onClick={() => {
              setAd(EXAMPLE_AD);
              setError('');
            }}
            type="button"
          >
            Try an example ad
          </button>
        </div>
      </form>

      {match && match.requirements.length > 0 && (
        <div className="mt-6" aria-live="polite">
          <p className="text-app">
            <span className="num mr-2 text-4xl text-heading">
              {match.covered}/{match.requirements.length}
            </span>
            requirements shown by your public repos.
          </p>
          <ul className="mt-4 grid gap-2">
            {match.requirements.map((item) => (
              <Requirement item={item} key={item.skill.id} />
            ))}
          </ul>
          {match.notShownByCode.length > 0 && (
            <p className="mt-4 text-sm text-muted">
              Also asked for, but code can’t show it: {match.notShownByCode.join(', ')}. Cover these in your
              application.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Requirement({ item }: { item: SkillMatch }) {
  const { label, icon: Icon, tone } = STRENGTH[item.strength];
  const tested = item.repos.filter((repo) => repo.tested).length;
  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-t border-line pt-2">
      <Icon
        aria-hidden="true"
        className={`mt-0.5 ${tone}`}
        size={20}
        weight={item.strength === 'proven' ? 'fill' : 'regular'}
      />
      <div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-heading">{item.skill.label}</span>
          <span className="text-sm text-muted">
            {label}
            {item.repos.length > 0 &&
              `: ${item.repos.length} repo${item.repos.length === 1 ? '' : 's'}, tests in ${tested}`}
          </span>
        </p>
        {item.repos.length > 0 ? (
          <p className="text-sm text-muted">
            {item.repos.slice(0, 4).map((repo, index) => (
              <span key={repo.name}>
                {index > 0 && ', '}
                <a className="text-link underline" href={repo.url} rel="noopener noreferrer" target="_blank">
                  {repo.name}
                </a>{' '}
                ({repo.why})
              </span>
            ))}
            {item.repos.length > 4 && ` and ${item.repos.length - 4} more`}
          </p>
        ) : (
          <p className="text-sm text-muted">
            No public repo shows this yet. A small project using it would close the gap.
          </p>
        )}
      </div>
    </li>
  );
}
