import { Link, OpenNewWindow } from 'iconoir-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useToast } from '../../components/Toaster';
import { evidenceUrl, type Role } from '../../lib/evidence/url';
import { errorMessage, isAbortError } from '../../lib/api/errors';
import { fetchRepoEvidence } from '../../lib/jobs/fetchEvidence';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { matchJob, type JobMatch as Match } from '../../shared/jobs/match';
import { Requirement } from './Requirement';
import type { GitHubRepo } from '../../types';

const EXAMPLE_AD = `Software Engineering Placement (12 months)

You'll join a small team building internal tools and APIs. You'll write Java and TypeScript, work with REST APIs and SQL databases, and use Git, CI/CD pipelines and automated testing every day. Experience with React, Spring Boot or Docker is a plus.

We're looking for good communication, teamwork and an Agile mindset.`;

interface JobMatchProps {
  login: string;
  repos: GitHubRepo[];
  result: ScoutingResult;
  /** An ad pasted on the first screen: matched as soon as the rating is in. */
  initialAd?: string;
  onOpenEvidence: (role: Role) => void;
}

export function JobMatch({ login, repos, result, initialAd = '', onOpenEvidence }: JobMatchProps) {
  const toast = useToast();
  const [ad, setAd] = useState(initialAd);
  const [title, setTitle] = useState('');
  const titleId = useId();
  const [match, setMatch] = useState<Match | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const fieldId = useId();
  const errorId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(ad);
  }

  async function run(text: string) {
    if (text.trim().length < 20) {
      setError('Paste the job description first.');
      return;
    }
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError('');
    try {
      const evidence = await fetchRepoEvidence(login, repos, result, current.signal);
      const next = matchJob(text, evidence);
      if (next.requirements.length === 0)
        setError('No technical skills found in that text. Paste the full description.');
      setMatch(next);
    } catch (reason) {
      if (isAbortError(reason)) return;
      setError(errorMessage(reason, 'Could not read the repos.'));
    } finally {
      if (controller.current === current) setBusy(false);
    }
  }

  useEffect(() => {
    if (initialAd.trim().length >= 20) void run(initialAd);
    return () => controller.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the ad from the first screen
  }, []);

  return (
    <section aria-labelledby="job-title" className="card p-5 sm:p-6">
      <h2 className="section-title" id="job-title">
        Match a job ad
      </h2>
      <p className="mt-1 text-sm text-muted">
        Paste a job description to see which requirements your public repos show. The ad stays in this browser; a shared
        link carries only the skills.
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
          <ApplicationLink
            login={login}
            match={match}
            onOpen={onOpenEvidence}
            onCopied={() => toast('Application link copied')}
            onCopyFailed={() => toast('Your browser blocked copying. Open the page and copy its address.', 'error')}
            setTitle={setTitle}
            title={title}
            titleId={titleId}
          />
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

interface ApplicationLinkProps {
  login: string;
  match: Match;
  title: string;
  titleId: string;
  setTitle: (title: string) => void;
  onOpen: (role: Role) => void;
  onCopied: () => void;
  onCopyFailed: () => void;
}

/** Turns a match into one page for an application: the skills the repos show, each linked to its files. */
function ApplicationLink({
  login,
  match,
  title,
  titleId,
  setTitle,
  onOpen,
  onCopied,
  onCopyFailed,
}: ApplicationLinkProps) {
  const shown = match.requirements.filter((item) => item.strength !== 'gap').map((item) => item.skill.id);
  if (shown.length === 0) return null;
  const role: Role = { skills: shown, title };

  async function copy() {
    try {
      await navigator.clipboard.writeText(evidenceUrl(login, window.location.href, role));
      onCopied();
    } catch {
      onCopyFailed();
    }
  }

  return (
    <div className="application-link mt-6">
      <h3 className="font-medium text-heading">Put it in your application</h3>
      <p className="mt-1 text-sm text-muted">
        One page with the {shown.length} skills your repos show, each linked to the files behind it, then the full
        rating. Requirements your repos don’t show are left off.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="sr-only" htmlFor={titleId}>
          Role title, shown on the page
        </label>
        <input
          className="field"
          id={titleId}
          maxLength={80}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Role title, shown on the page (optional)"
          value={title}
        />
        <button className="button button-primary" onClick={() => void copy()} type="button">
          <Link /> Copy link
        </button>
        <button className="button button-secondary" onClick={() => onOpen(role)} type="button">
          <OpenNewWindow /> Open page
        </button>
      </div>
    </div>
  );
}
