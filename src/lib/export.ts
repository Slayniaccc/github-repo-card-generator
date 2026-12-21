import type { ComparisonBundle, GitHubUser, ProfileBundle, RepoAnalysis } from '../types';
import { formatNumber } from './format';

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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load the profile avatar.'));
    image.src = src;
  });
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): void {
  let line = '';
  let lineCount = 0;
  for (const word of text.split(' ')) {
    const nextLine = line ? `${line} ${word}` : word;
    if (context.measureText(nextLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        context.fillText(`${line.replace(/,?\s*$/, '')}…`, x, y);
        return;
      }
      context.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = nextLine;
    }
  }
  if (line) context.fillText(line, x, y);
}

export interface CardContext {
  /** Whether the analysed repos include forks; changes the repo stat's label. */
  includesForks: boolean;
}

export async function downloadCard(
  user: GitHubUser,
  analysis: RepoAnalysis,
  { includesForks }: CardContext,
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 300;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not create the profile card.');

  const background = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, '#0d1117');
  background.addColorStop(1, '#161b22');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#30363d';
  context.lineWidth = 2;
  context.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

  const avatarX = 30;
  const avatarY = 30;
  const avatarSize = 90;
  try {
    const avatar = await loadImage(user.avatar_url);
    context.save();
    context.beginPath();
    context.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
    context.restore();
    context.strokeStyle = '#238636';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    context.stroke();
  } catch {
    // Keep exporting the card when an avatar is unavailable or blocks canvas access.
  }

  const textX = avatarX + avatarSize + 24;
  context.fillStyle = '#ffffff';
  context.font = 'bold 24px -apple-system, "Segoe UI", sans-serif';
  context.fillText(user.name || user.login, textX, 58);
  context.fillStyle = '#8b949e';
  context.font = '15px -apple-system, "Segoe UI", sans-serif';
  context.fillText(`@${user.login}`, textX, 82);
  context.fillStyle = '#c9d1d9';
  context.font = '13px -apple-system, "Segoe UI", sans-serif';
  wrapText(context, user.bio || 'No bio available', textX, 104, canvas.width - textX - 24, 18, 2);

  const topLanguage = Object.entries(analysis.languages).sort((a, b) => b[1] - a[1])[0];
  const stats = [
    ['Followers', formatNumber(user.followers)],
    [includesForks ? 'Repos (incl. forks)' : 'Repos', formatNumber(analysis.repoCount)],
    ['Stars', formatNumber(analysis.totalStars)],
    ['Top language', topLanguage?.[0] ?? '—'],
  ];
  const statY = 200;
  const statWidth = (canvas.width - 60) / stats.length;
  stats.forEach(([label, value], index) => {
    const x = 30 + index * statWidth;
    context.fillStyle = '#ffffff';
    context.font = 'bold 18px -apple-system, "Segoe UI", sans-serif';
    context.fillText(value, x, statY);
    context.fillStyle = '#8b949e';
    context.font = '12px -apple-system, "Segoe UI", sans-serif';
    context.fillText(label, x, statY + 20);
  });

  context.fillStyle = '#8b949e';
  context.font = '11px -apple-system, "Segoe UI", sans-serif';
  context.textAlign = 'right';
  context.fillText('Generated with GitHub Repo Card Generator', canvas.width - 20, canvas.height - 16);
  context.textAlign = 'left';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Your browser could not generate the profile card image.'));
    }, 'image/png');
  });
  downloadBlob(blob, `github_${user.login}_card.png`);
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
