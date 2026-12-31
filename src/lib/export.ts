import type { ComparisonBundle, ProfileBundle } from '../types';

export function exportData(data: ProfileBundle): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `github_${data.user.login}_data.json`);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function shareProfile(username: string): Promise<'shared' | 'copied'> {
  const url = new URL(window.location.href);
  url.searchParams.set('user', username);
  if (navigator.share) {
    await navigator.share({
      title: `GitHub Profile: ${username}`,
      text: `Check out ${username}'s GitHub profile!`,
      url: url.toString(),
    });
    return 'shared';
  }
  await navigator.clipboard.writeText(url.toString());
  return 'copied';
}

export function compareBundles(a: ComparisonBundle, b: ComparisonBundle): Array<[string, number, number]> {
  return [
    ['Followers', a.user.followers, b.user.followers],
    ['Repos', a.analysis.repoCount, b.analysis.repoCount],
    ['Total stars', a.analysis.totalStars, b.analysis.totalStars],
    ['Total forks', a.analysis.totalForks, b.analysis.totalForks],
  ];
}
