import { MANIFESTS, parseManifest, type Manifest } from '../../shared/jobs/manifests';
import type { RepoEvidence } from '../../shared/jobs/match';
import type { GitHubRepo } from '../../types';
import { githubFetch, mapWithConcurrency } from '../api/client';
import { GitHubError } from '../api/errors';
import type { ScoutingResult } from '../scouting/fetchScouting';

/** Reads the build files of each rated repo (one request per file, cached) and gathers what the matcher needs. */
export async function fetchRepoEvidence(
  login: string,
  repos: GitHubRepo[],
  result: ScoutingResult,
  signal?: AbortSignal,
): Promise<RepoEvidence[]> {
  const byName = new Map(repos.map((repo) => [repo.name, repo]));
  return mapWithConcurrency(result.repos, 4, async (score) => {
    const repo = byName.get(score.name);
    const manifests = score.signals.rootFiles.filter((file): file is Manifest =>
      (MANIFESTS as readonly string[]).includes(file),
    );
    const dependencies = (
      await Promise.all(
        manifests.map((file) =>
          githubFetch<string>(
            `/repos/${encodeURIComponent(login)}/${encodeURIComponent(score.name)}/contents/${file}`,
            {
              signal,
              accept: 'application/vnd.github.raw+json',
              raw: true,
            },
          )
            .then((text) => parseManifest(file, text))
            .catch((reason: unknown) => {
              // Only a missing file means "no dependencies": a rate limit would look like a skill gap.
              if (reason instanceof GitHubError && reason.kind === 'not-found') return [] as string[];
              throw reason;
            }),
        ),
      )
    ).flat();
    return {
      name: score.name,
      url: repo?.html_url ?? `https://github.com/${login}/${score.name}`,
      languages: result.languagesByRepo[score.name] ?? {},
      dependencies,
      rootFiles: score.signals.rootFiles,
      hasTests: score.checks.tests,
      hasCi: score.checks.ci,
    };
  });
}
