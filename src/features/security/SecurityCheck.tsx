import { ArrowSquareOut, CheckCircle, Copy, GitPullRequest, ShieldCheck, Warning } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../components/Toaster';
import { useToken } from '../../hooks/useApi';
import { useViewer } from '../../hooks/useViewer';
import { errorMessage, isAbortError } from '../../lib/api/errors';
import { openFilePullRequest } from '../../lib/fixes/pullRequest';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { fetchSecurity, type RepoSecurity, type SecurityReport } from '../../lib/security/fetchSecurity';
import { dependabotConfig } from '../../shared/security/templates';
import type { GitHubRepo, GitHubUser } from '../../types';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; report: SecurityReport }
  | { status: 'error'; message: string };

type PrStatus =
  { state: 'working' } | { state: 'done'; url: string; number: number } | { state: 'error'; message: string };

interface SecurityCheckProps {
  user: GitHubUser;
  repos: GitHubRepo[];
  result: ScoutingResult;
}

const DEPENDABOT_PATH = '.github/dependabot.yml';

export function SecurityCheck({ user, repos, result }: SecurityCheckProps) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    controller.current?.abort();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new rating makes the old report stale
    setState({ status: 'idle' });
  }, [result]);
  useEffect(() => () => controller.current?.abort(), []);

  // The path checks are free: they come from the trees the rating already read.
  const exposed = result.repos.flatMap((repo) =>
    repo.signals.security.risky.map((risk) => ({ repo: repo.name, ...risk })),
  );

  async function run() {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ status: 'loading' });
    try {
      const report = await fetchSecurity(user.login, result, current.signal);
      if (!current.signal.aborted) setState({ status: 'ready', report });
    } catch (reason) {
      if (isAbortError(reason)) return;
      setState({ status: 'error', message: errorMessage(reason, 'Could not run the security check.') });
    }
  }

  return (
    <section aria-labelledby="security-title" className="card mb-6 p-5 sm:p-6">
      <h2 className="text-xl font-medium text-heading" id="security-title">
        Security check
      </h2>
      <p className="mt-1 text-sm text-muted">
        Looks for secrets committed by mistake, then checks the exact versions in each lockfile against osv.dev. Only
        package names and versions go to osv.dev. Flagged files are never opened.
      </p>

      {exposed.length > 0 && (
        <div className="mt-4 rounded-lg border border-danger p-4" role="alert">
          <p className="flex items-center gap-2 font-medium text-heading">
            <Warning className="text-danger" size={20} weight="fill" />
            {exposed.length === 1 ? '1 file looks like a secret' : `${exposed.length} files look like secrets`}
          </p>
          <p className="mt-1 text-sm text-muted">
            Deleting the file doesn’t remove it from git history. Change the key or password first, then remove the file
            and add it to .gitignore.
          </p>
          <ul className="mt-3 grid gap-2 text-sm">
            {exposed.slice(0, 12).map((risk) => (
              <li
                className="grid gap-x-3 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"
                key={`${risk.repo}/${risk.path}`}
              >
                <a
                  className="font-mono text-link [overflow-wrap:anywhere]"
                  href={`https://github.com/${user.login}/${risk.repo}/blob/HEAD/${risk.path}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  {risk.repo}/{risk.path}
                </a>
                <span className="text-app">
                  {risk.level === 'high' ? '' : 'Check: '}
                  {risk.reason}
                </span>
              </li>
            ))}
          </ul>
          {exposed.length > 12 && <p className="mt-2 text-sm text-muted">And {exposed.length - 12} more.</p>}
        </div>
      )}

      {state.status === 'idle' && (
        <button className="button button-secondary mt-4" onClick={() => void run()} type="button">
          <ShieldCheck size={18} /> Check dependencies
        </button>
      )}
      {state.status === 'loading' && (
        <p aria-live="polite" className="mt-4 text-sm text-app">
          Reading lockfiles and asking osv.dev…
        </p>
      )}
      {state.status === 'error' && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {state.message}{' '}
          <button className="text-link underline" onClick={() => void run()} type="button">
            Try again
          </button>
        </p>
      )}
      {state.status === 'ready' && <Report report={state.report} repos={repos} result={result} user={user} />}
    </section>
  );
}

function Report({ report, user, repos, result }: { report: SecurityReport } & SecurityCheckProps) {
  const vulnerable = report.repos.filter((repo) => repo.vulnerable.length > 0);
  const packages = vulnerable.reduce((total, repo) => total + repo.vulnerable.length, 0);
  const checked = report.repos.filter((repo) => repo.lockfile).length;
  const noUpdates = report.repos.filter((repo) => !repo.updates);

  return (
    <div className="mt-5 grid gap-5">
      {report.advisoryError && (
        <p className="rounded-lg border border-warning px-4 py-3 text-sm text-app" role="status">
          {report.advisoryError}
        </p>
      )}

      <dl className="grid grid-cols-3 gap-4">
        <div>
          <dt className="text-xs text-muted">Packages with advisories</dt>
          <dd className={`num text-3xl ${packages ? 'text-danger' : 'text-heading'}`}>{packages}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Repos with a lockfile checked</dt>
          <dd className="num text-3xl text-heading">
            {checked}/{report.repos.length}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Repos without update bots</dt>
          <dd className="num text-3xl text-heading">{noUpdates.length}</dd>
        </div>
      </dl>

      {vulnerable.length === 0 && !report.advisoryError && (
        <p className="flex items-center gap-2 text-app">
          <CheckCircle className="text-accent-strong" size={20} weight="fill" />
          {checked
            ? 'No known advisories for the exact versions in your lockfiles.'
            : 'No lockfiles with exact versions to check (package-lock.json, or pinned requirements.txt).'}
        </p>
      )}

      {vulnerable.map((repo) => (
        <VulnerableRepo key={repo.name} login={user.login} repo={repo} />
      ))}

      {noUpdates.length > 0 && <UpdateBots missing={noUpdates} repos={repos} result={result} user={user} />}

      {report.repos.some((repo) => !repo.policy) && (
        <p className="text-sm text-muted">
          {report.repos.filter((repo) => !repo.policy).length} of {report.repos.length} repos have no SECURITY.md
          telling people how to report a problem privately. Worth adding to the ones people use.
        </p>
      )}
    </div>
  );
}

function VulnerableRepo({ login, repo }: { login: string; repo: RepoSecurity }) {
  const direct = repo.vulnerable.filter((hit) => hit.pkg.direct);
  return (
    <details className="rounded-lg border border-line p-4" open={direct.length > 0}>
      <summary className="cursor-pointer">
        <span className="font-medium text-heading">{repo.name}</span>{' '}
        <span className="text-sm text-muted">
          {repo.vulnerable.length} affected in {repo.lockfile} ({direct.length} you depend on directly)
        </span>
      </summary>
      <ul className="mt-3 grid gap-3 text-sm">
        {repo.vulnerable.slice(0, 15).map(({ pkg, advisories }) => (
          <li key={`${pkg.name}@${pkg.version}`}>
            <p>
              <span className="font-mono text-heading">
                {pkg.name}@{pkg.version}
              </span>{' '}
              <span className="text-muted">{pkg.direct ? 'direct' : 'pulled in by another package'}</span>
              {advisories[0]?.fixedIn && <span className="text-app"> · fixed in {advisories[0].fixedIn}</span>}
            </p>
            <ul className="mt-1 grid gap-1">
              {advisories.slice(0, 3).map((advisory) => (
                <li className="flex flex-wrap items-baseline gap-x-2" key={advisory.id}>
                  <span className={`severity severity-${advisory.severity}`}>{advisory.severity}</span>
                  <a className="text-link" href={advisory.url} rel="noreferrer" target="_blank">
                    {advisory.id}
                  </a>
                  <span className="text-app">{advisory.summary}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {repo.vulnerable.length > 15 && (
        <p className="mt-2 text-sm text-muted">
          And {repo.vulnerable.length - 15} more.{' '}
          {repo.lockfile === 'package-lock.json' ? 'Run npm audit in the repo for the full list.' : ''}
        </p>
      )}
      <a
        className="mt-3 inline-flex items-center gap-1 text-sm text-link"
        href={`https://github.com/${login}/${repo.name}/security`}
        rel="noreferrer"
        target="_blank"
      >
        Security tab on GitHub <ArrowSquareOut size={14} />
      </a>
    </details>
  );
}

function UpdateBots({ missing, user, repos, result }: { missing: RepoSecurity[] } & SecurityCheckProps) {
  const token = useToken();
  const viewer = useViewer();
  const toast = useToast();
  const [statuses, setStatuses] = useState<Record<string, PrStatus>>({});
  const canWrite = Boolean(token) && viewer?.toLowerCase() === user.login.toLowerCase();
  const byName = useMemo(() => new Map(repos.map((repo) => [repo.name, repo])), [repos]);
  const scores = useMemo(() => new Map(result.repos.map((repo) => [repo.name, repo])), [result]);
  const configs = missing
    .map((repo) => {
      const score = scores.get(repo.name);
      return { name: repo.name, content: score ? dependabotConfig(score.signals.stack, score.checks.ci) : null };
    })
    .filter((entry): entry is { name: string; content: string } => entry.content !== null);
  if (configs.length === 0) return null;

  async function open(name: string, content: string) {
    setStatuses((current) => ({ ...current, [name]: { state: 'working' } }));
    try {
      const pr = await openFilePullRequest({
        owner: user.login,
        repo: name,
        base: byName.get(name)?.default_branch ?? 'main',
        branch: 'scouted/add-dependabot',
        file: { path: DEPENDABOT_PATH, content },
        title: 'Add Dependabot config',
        body: 'Adds a weekly Dependabot config, so outdated and vulnerable dependencies get update pull requests.\n\nOpened with Scouted.',
      });
      setStatuses((current) => ({ ...current, [name]: { state: 'done', url: pr.html_url, number: pr.number } }));
    } catch (reason) {
      setStatuses((current) => ({
        ...current,
        [name]: { state: 'error', message: errorMessage(reason, 'Could not open the pull request.') },
      }));
    }
  }

  async function copy(name: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      toast(`Copied ${DEPENDABOT_PATH} for ${name}`);
    } catch {
      toast('Your browser blocked copying.', 'error');
    }
  }

  return (
    <div className="rounded-lg border border-line p-4">
      <h3 className="font-medium text-heading">Turn on Dependabot</h3>
      <p className="mt-1 text-sm text-muted">
        A {DEPENDABOT_PATH} file makes GitHub open a pull request when a dependency has an update or a fix.
      </p>
      <ul className="mt-3 grid gap-2 text-sm">
        {configs.map(({ name, content }) => {
          const status = statuses[name];
          return (
            <li className="flex flex-wrap items-center gap-x-3 gap-y-1" key={name}>
              <span className="min-w-0 flex-1 text-heading [overflow-wrap:anywhere]">{name}</span>
              {status?.state === 'done' ? (
                <a
                  className="inline-flex items-center gap-1 text-link"
                  href={status.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  <CheckCircle size={16} /> PR #{status.number}
                </a>
              ) : canWrite ? (
                <button
                  className="button button-secondary"
                  disabled={status?.state === 'working'}
                  onClick={() => void open(name, content)}
                  type="button"
                >
                  <GitPullRequest size={16} /> {status?.state === 'working' ? 'Opening' : 'Open PR'}
                </button>
              ) : (
                <button className="button button-secondary" onClick={() => void copy(name, content)} type="button">
                  <Copy size={16} /> Copy file
                </button>
              )}
              {status?.state === 'error' && <span className="w-full text-danger">{status.message}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
