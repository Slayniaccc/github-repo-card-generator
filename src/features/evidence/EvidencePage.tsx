import { ArrowLeft, Link, Printer } from 'iconoir-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useToast } from '../../components/Toaster';
import { evidenceUrl, type Role } from '../../lib/evidence/url';
import { fetchRepoEvidence } from '../../lib/jobs/fetchEvidence';
import { matchSkills, skillsById, type SkillMatch } from '../../shared/jobs/match';
import { Requirement } from '../jobs/Requirement';
import { formatDate } from '../../lib/format';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import {
  ATTRIBUTE_INFO,
  ATTRIBUTE_ORDER,
  CHECK_INFO,
  CHECK_ORDER,
  SCOUTING_RULES,
  type AttributeKey,
  type CheckKey,
  type RepoScore,
} from '../../shared/scouting';
import type { GitHubRepo, GitHubUser } from '../../types';

interface EvidencePageProps {
  user: GitHubUser;
  repos: GitHubRepo[];
  result: ScoutingResult;
  onBack: () => void;
  /** The role this page was made for, from `?skills=`. */
  role: Role | null;
}

/** Every number on the rating, each with links to what produced it. Made to be shared with a recruiter or printed. */
export function EvidencePage({ user, repos, result, onBack, role }: EvidencePageProps) {
  const toast = useToast();
  const byName = new Map(repos.map((repo) => [repo.name, repo]));
  const ratedRepos = result.repos
    .map((score) => ({ score, repo: byName.get(score.name) }))
    .filter((item): item is { score: RepoScore; repo: GitHubRepo } => Boolean(item.repo));
  const date = new Date(result.ratedAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(evidenceUrl(user.login, window.location.href, role ?? undefined));
      toast('Link copied');
    } catch {
      toast('Your browser blocked copying. Copy the address bar instead.', 'error');
    }
  }

  return (
    <article className="evidence" aria-labelledby="evidence-title">
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <button className="button button-secondary" onClick={onBack} type="button">
          <ArrowLeft /> Back to Scouted
        </button>
        <button className="button button-secondary ml-auto" onClick={() => void copyLink()} type="button">
          <Link /> Copy link
        </button>
        <button className="button button-secondary" onClick={() => window.print()} type="button">
          <Printer /> Print or save as PDF
        </button>
      </div>

      <header className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-line pb-5">
        <div className="num text-7xl text-heading">{result.overall}</div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-medium text-heading" id="evidence-title">
            Evidence for {user.name || user.login}
          </h1>
          {role?.title && <p className="text-app">For the {role.title} role</p>}
          <p className="text-muted">
            <a className="text-link underline" href={user.html_url} rel="noopener noreferrer" target="_blank">
              github.com/{user.login}
            </a>
            , rated {date} from {result.rated} of {result.eligible} public repos.
          </p>
        </div>
      </header>
      {role && <RoleSection repos={repos} result={result} role={role} user={user} />}
      <p className="mt-4 text-app">{result.summary}</p>
      <p className="mt-2 text-sm text-muted">
        The rating describes how well-kept the repos are, worked out from their files and commit history. Every figure
        below links to its source.
      </p>

      <section aria-labelledby="attributes-title" className="mt-8">
        <h2 className="section-title" id="attributes-title">
          Attributes
        </h2>
        <dl className="mt-3 grid gap-4">
          {ATTRIBUTE_ORDER.map((key) => (
            <div className="evidence-attribute" key={key}>
              <dt className="flex items-baseline gap-3">
                <span className="num w-10 text-3xl text-heading">{result.attributes[key]}</span>
                <span className="font-medium text-heading">{ATTRIBUTE_INFO[key].label}</span>
                <span className="text-sm text-muted">
                  {Math.round(SCOUTING_RULES.weights[key] * 100)}% of the rating
                </span>
              </dt>
              <dd className="mt-1 pl-[3.25rem] text-sm text-app">
                <AttributeEvidence attribute={key} result={result} rated={ratedRepos} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="repos-title" className="mt-8">
        <h2 className="section-title" id="repos-title">
          Repos
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="evidence-table">
            <thead>
              <tr>
                <th scope="col">Repo</th>
                <th scope="col">Score</th>
                {CHECK_ORDER.map((key) => (
                  <th key={key} scope="col">
                    {CHECK_INFO[key].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ratedRepos.map(({ score, repo }) => (
                <tr key={repo.name}>
                  <th scope="row">
                    <a className="text-link underline" href={repo.html_url} rel="noopener noreferrer" target="_blank">
                      {repo.name}
                    </a>
                  </th>
                  <td className="num text-xl text-heading">{score.score}</td>
                  {CHECK_ORDER.map((key) => (
                    <td key={key}>
                      <CheckEvidence check={key} repo={repo} score={score} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-8 border-t border-line pt-4 text-xs text-muted">
        Generated by Scouted from the GitHub REST API. Forks and the profile README repo aren’t rated. Checks read file
        paths only; nothing is run.
      </p>
    </article>
  );
}

function blob(repo: GitHubRepo, path: string): string {
  return `${repo.html_url}/blob/${repo.default_branch ?? 'HEAD'}/${path}`;
}

function CheckEvidence({ check, repo, score }: { check: CheckKey; repo: GitHubRepo; score: RepoScore }) {
  if (!score.checks[check]) return <span className="text-muted">No</span>;
  const { signals } = score;
  const link = (href: string, text: string) => (
    <a className="text-link underline" href={href} rel="noopener noreferrer" target="_blank">
      {text}
    </a>
  );
  switch (check) {
    case 'tests':
      return link(blob(repo, signals.tests[0]), `${signals.tests.length} file${signals.tests.length === 1 ? '' : 's'}`);
    case 'ci':
      return link(`${repo.html_url}/actions`, 'Runs');
    case 'recent':
      return link(`${repo.html_url}/commits`, formatDate(repo.pushed_at));
    case 'readme':
      return signals.readme
        ? link(blob(repo, signals.readme.path), `${signals.readme.size.toLocaleString()} bytes`)
        : 'Yes';
    case 'licence':
      return signals.licence && !signals.licence.includes(' ')
        ? link(blob(repo, signals.licence), repo.license?.spdx_id ?? 'Yes')
        : 'Yes';
    case 'descriptionAndTopic':
      return <span>Yes</span>;
  }
}

function AttributeEvidence({
  attribute,
  result,
  rated,
}: {
  attribute: AttributeKey;
  result: ScoutingResult;
  rated: Array<{ score: RepoScore; repo: GitHubRepo }>;
}) {
  const repoLink = (repo: GitHubRepo, suffix = '') => (
    <a
      className="text-link underline"
      href={`${repo.html_url}${suffix}`}
      key={repo.name}
      rel="noopener noreferrer"
      target="_blank"
    >
      {repo.name}
    </a>
  );
  const list = (items: ReactNode[]) =>
    items.length === 0 ? (
      <span className="text-muted">none</span>
    ) : (
      items.flatMap((item, index) => (index ? [', ', item] : [item]))
    );

  switch (attribute) {
    case 'quality': {
      const total = rated.reduce((sum, { score }) => sum + score.score, 0);
      return (
        <>
          Average repo score: {total} ÷ {rated.length} repos. Scores are in the table below.
        </>
      );
    }
    case 'consistency': {
      const weeks = result.weeklyCommits?.slice(-SCOUTING_RULES.consistencyWeeks) ?? [];
      const active = weeks.filter((commits) => commits > 0).length;
      const busiest = rated
        .map(({ repo }) => ({
          repo,
          commits: (result.weeksByRepo[repo.name] ?? [])
            .slice(-SCOUTING_RULES.consistencyWeeks)
            .reduce((a, b) => a + b, 0),
        }))
        .filter((item) => item.commits > 0)
        .sort((a, b) => b.commits - a.commits)
        .slice(0, 4);
      return result.weeklyCommits ? (
        <>
          Commits in {active} of the last {SCOUTING_RULES.consistencyWeeks} weeks. Most active:{' '}
          {list(
            busiest.map(({ repo, commits }) => (
              <span key={repo.name}>
                {repoLink(repo, '/commits')} ({commits})
              </span>
            )),
          )}
          .
        </>
      ) : (
        <>GitHub was still counting commits when this was rated.</>
      );
    }
    case 'docs': {
      const readmes = rated.filter(({ score }) => score.checks.readme);
      const about = rated.filter(({ score }) => score.checks.descriptionAndTopic);
      return (
        <>
          README of {SCOUTING_RULES.readmeMinBytes}+ bytes in {readmes.length} of {rated.length} repos; description and
          topics in {about.length}.
        </>
      );
    }
    case 'shipping': {
      const shipped = rated.filter(({ score }) => score.ships);
      return (
        <>
          {shipped.length} of {rated.length} repos deploy or have a homepage:{' '}
          {list(
            shipped.map(({ repo, score }) =>
              repo.homepage ? (
                <a
                  className="text-link underline"
                  href={repo.homepage}
                  key={repo.name}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {repo.name}
                </a>
              ) : (
                <a
                  className="text-link underline"
                  href={blob(repo, score.signals.deploy[0] ?? '')}
                  key={repo.name}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {repo.name}
                </a>
              ),
            ),
          )}
          .
        </>
      );
    }
    case 'range': {
      const total = Object.values(result.languageBytes).reduce((a, b) => a + b, 0) || 1;
      const shares = Object.entries(result.languageBytes)
        .sort((a, b) => b[1] - a[1])
        .filter(([, bytes]) => bytes / total >= SCOUTING_RULES.rangeShareThreshold);
      return (
        <>
          Languages above {SCOUTING_RULES.rangeShareThreshold * 100}% of the code:{' '}
          {list(
            shares.map(([language, bytes]) => (
              <span key={language}>
                {language} {Math.round((bytes / total) * 100)}%
              </span>
            )),
          )}
          .
        </>
      );
    }
    case 'impact':
      return (
        <>
          {result.stars} stars and {result.forks} forks across public repos (not just rated ones).
        </>
      );
  }
}

type RoleState = { status: 'loading' } | { status: 'ready'; requirements: SkillMatch[] } | { status: 'error' };

/** The skills a role asks for that these repos show, each with links to the repos. Comes first on a role link. */
function RoleSection({
  role,
  user,
  repos,
  result,
}: {
  role: Role;
  user: GitHubUser;
  repos: GitHubRepo[];
  result: ScoutingResult;
}) {
  const [state, setState] = useState<RoleState>({ status: 'loading' });
  const key = role.skills.join(',');

  useEffect(() => {
    const controller = new AbortController();
    fetchRepoEvidence(user.login, repos, result, controller.signal)
      .then((evidence) => {
        if (!controller.signal.aborted)
          setState({ status: 'ready', requirements: matchSkills(skillsById(role.skills), evidence) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the skills are the key
  }, [key, user.login, result]);

  return (
    <section aria-labelledby="role-title" className="mt-6 border-b border-line pb-6">
      <h2 className="section-title" id="role-title">
        {role.title ? `What the ${role.title} role asks for` : 'What the role asks for'}
      </h2>
      {state.status === 'loading' && (
        <p aria-live="polite" className="mt-2 text-sm text-muted">
          Reading the repos’ build files…
        </p>
      )}
      {state.status === 'error' && (
        <p className="mt-2 text-sm text-muted">
          Couldn’t read the repos’ build files just now. The rating below still stands.
        </p>
      )}
      {state.status === 'ready' && (
        <ul className="mt-3 grid gap-2">
          {state.requirements.map((item) => (
            <Requirement item={item} key={item.skill.id} />
          ))}
        </ul>
      )}
    </section>
  );
}
