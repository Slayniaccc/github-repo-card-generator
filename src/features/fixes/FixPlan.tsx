import { ArrowSquareOut, CheckCircle, Copy, GitPullRequest } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { useToast } from '../../components/Toaster';
import { useToken } from '../../hooks/useApi';
import { useViewer } from '../../hooks/useViewer';
import { errorMessage } from '../../lib/api/errors';
import { openFilePullRequest } from '../../lib/fixes/pullRequest';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { buildFixPlan, type FixGroup, type RepoFix } from '../../shared/fixes/plan';
import { ATTRIBUTE_INFO, type AttributeKey } from '../../shared/scouting';
import type { GitHubRepo, GitHubUser } from '../../types';

type Status =
  { state: 'working' } | { state: 'done'; url: string; number: number } | { state: 'error'; message: string };

const PR_TEXT: Partial<Record<FixGroup['kind'], { title: string; branch: string; body: string }>> = {
  licence: {
    title: 'Add MIT licence',
    branch: 'scouted/add-licence',
    body: 'Adds an MIT licence so others are allowed to use and build on this code.\n\nOpened with Scouted. Check the name and year before merging.',
  },
  ci: {
    title: 'Add CI workflow',
    branch: 'scouted/add-ci',
    body: 'Adds a GitHub Actions workflow that installs, lints, tests and builds on every push and pull request.\n\nOpened with Scouted. Steps that a project doesn’t have are skipped. Check it passes before merging.',
  },
};

interface FixPlanProps {
  user: GitHubUser;
  repos: GitHubRepo[];
  result: ScoutingResult;
}

export function FixPlan({ user, repos, result }: FixPlanProps) {
  const token = useToken();
  const viewer = useViewer();
  const toast = useToast();
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const canWrite = Boolean(token) && viewer?.toLowerCase() === user.login.toLowerCase();
  const byName = useMemo(() => new Map(repos.map((repo) => [repo.name, repo])), [repos]);

  const plan = useMemo(
    () =>
      buildFixPlan(
        {
          repos: result.repos,
          weeklyCommits: result.weeklyCommits,
          languageBytes: result.languageBytes,
          stars: result.stars,
          forks: result.forks,
        },
        {
          owner: user.login,
          holder: user.name?.trim() || user.login,
          year: new Date(result.ratedAt).getFullYear(),
          repoUrl: (name) => `https://github.com/${user.login}/${name}`,
        },
      ),
    [result, user],
  );

  if (plan.length === 0) {
    return (
      <section aria-labelledby="fix-title" className="card mb-6 p-5 sm:p-6">
        <h2 className="text-xl font-medium text-heading" id="fix-title">
          Fix plan
        </h2>
        <p className="mt-2 text-app">Nothing to fix on the rated repos. Every check passes.</p>
      </section>
    );
  }

  async function openPullRequest(group: FixGroup, fix: RepoFix) {
    const text = PR_TEXT[group.kind];
    const repo = byName.get(fix.repo);
    if (!text || !fix.file || !repo) return;
    const key = `${group.kind}:${fix.repo}`;
    setStatuses((current) => ({ ...current, [key]: { state: 'working' } }));
    try {
      const pr = await openFilePullRequest({
        owner: user.login,
        repo: fix.repo,
        base: repo.default_branch ?? 'main',
        branch: text.branch,
        file: fix.file,
        title: text.title,
        body: text.body,
      });
      setStatuses((current) => ({ ...current, [key]: { state: 'done', url: pr.html_url, number: pr.number } }));
    } catch (reason) {
      setStatuses((current) => ({
        ...current,
        [key]: { state: 'error', message: errorMessage(reason, 'Could not open the pull request.') },
      }));
    }
  }

  async function openAll(group: FixGroup) {
    for (const fix of group.repos) {
      const status = statuses[`${group.kind}:${fix.repo}`];
      if (fix.file && status?.state !== 'done') await openPullRequest(group, fix);
    }
  }

  async function copyFile(fix: RepoFix) {
    if (!fix.file) return;
    try {
      await navigator.clipboard.writeText(fix.file.content);
      toast(`Copied ${fix.file.path}`);
    } catch {
      toast('Your browser blocked copying. Open "See the file" and copy it from there.', 'error');
    }
  }

  return (
    <section aria-labelledby="fix-title" className="card mb-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-medium text-heading" id="fix-title">
          Fix plan
        </h2>
        <span className="text-sm text-muted">Biggest rating gain first</span>
      </div>
      <p className="mt-2 text-sm text-muted">
        {canWrite
          ? 'Each pull request adds one file on a new branch. Nothing changes until you merge it on GitHub.'
          : token
            ? `Pull requests can only be opened on your own repos. Signed in as ${viewer ?? 'someone else'}.`
            : 'Add a token with Contents and Pull requests write access (key button) to open these as pull requests. Until then you can copy each file.'}
      </p>

      <ol className="mt-5 grid gap-4">
        {plan.map((group) => {
          const fileFixes = group.repos.filter((fix) => fix.file);
          return (
            <li className="rounded-lg border border-line p-4" key={group.kind}>
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-heading">{group.title}</h3>
                  <p className="mt-1 text-sm text-muted">{group.why}</p>
                </div>
                <div className="text-right">
                  <span className="num text-3xl text-heading">
                    {group.overallGain > 0 ? `+${group.overallGain}` : '±0'}
                  </span>
                  <div className="text-xs text-muted">overall</div>
                </div>
              </div>
              {Object.keys(group.attributeGains).length > 0 && (
                <p className="mt-2 text-sm text-app">
                  {Object.entries(group.attributeGains)
                    .map(([key, gain]) => `${ATTRIBUTE_INFO[key as AttributeKey].label} +${gain}`)
                    .join(', ')}
                </p>
              )}
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-link">
                  {group.repos.length === 1 ? group.repos[0].repo : `The ${group.repos.length} repos`}
                </summary>
                <ul className="mt-3 grid gap-3">
                  {group.repos.map((fix) => (
                    <FixRow
                      canWrite={canWrite}
                      fix={fix}
                      key={fix.repo}
                      onCopy={() => void copyFile(fix)}
                      onOpen={() => void openPullRequest(group, fix)}
                      status={statuses[`${group.kind}:${fix.repo}`]}
                    />
                  ))}
                </ul>
                {canWrite && fileFixes.length > 1 && (
                  <button className="button button-secondary mt-3" onClick={() => void openAll(group)} type="button">
                    <GitPullRequest size={18} /> Open all {fileFixes.length} pull requests
                  </button>
                )}
              </details>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-xs text-muted">
        Gains are worked out with the same rules as the rating. They count once the change is merged.
      </p>
    </section>
  );
}

interface FixRowProps {
  fix: RepoFix;
  status?: Status;
  canWrite: boolean;
  onOpen: () => void;
  onCopy: () => void;
}

function FixRow({ fix, status, canWrite, onOpen, onCopy }: FixRowProps) {
  return (
    <li className="grid gap-2 border-t border-line pt-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto font-medium text-app">{fix.repo}</span>
        {fix.manual && (
          <a className="button button-secondary" href={fix.manual.url} rel="noopener noreferrer" target="_blank">
            <ArrowSquareOut size={16} /> Open on GitHub
          </a>
        )}
        {fix.file && status?.state === 'done' && (
          <a
            className="inline-flex items-center gap-1.5 text-link underline"
            href={status.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <CheckCircle size={16} /> Pull request #{status.number}
          </a>
        )}
        {fix.file && status?.state !== 'done' && canWrite && (
          <button
            className="button button-primary"
            disabled={status?.state === 'working'}
            onClick={onOpen}
            type="button"
          >
            <GitPullRequest size={16} /> {status?.state === 'working' ? 'Opening' : 'Open pull request'}
          </button>
        )}
        {fix.file && !canWrite && (
          <button className="button button-secondary" onClick={onCopy} type="button">
            <Copy size={16} /> Copy {fix.file.path}
          </button>
        )}
      </div>
      {fix.manual && <p className="text-muted">{fix.manual.hint}</p>}
      {status?.state === 'error' && (
        <p className="text-danger" role="alert">
          {status.message}
        </p>
      )}
      {fix.file && (
        <details>
          <summary className="cursor-pointer text-link">See the file ({fix.file.path})</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-line bg-page p-3 text-xs text-app">
            {fix.file.content}
          </pre>
        </details>
      )}
    </li>
  );
}
