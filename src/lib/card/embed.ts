import type { CardOptions } from './options';

/**
 * Where /api/card lives. Set VITE_EMBED_ORIGIN when the app and the function are on different
 * hosts (say the app on GitHub Pages and the function on Vercel). On *.vercel.app it's this site.
 */
export function embedOrigin(
  configured: string | undefined = import.meta.env.VITE_EMBED_ORIGIN,
  location: Pick<Location, 'hostname' | 'origin'> = window.location,
): string | null {
  if (configured) return configured.replace(/\/+$/, '');
  return location.hostname.endsWith('.vercel.app') ? location.origin : null;
}

export type EmbedSubject = { kind: 'profile' } | { kind: 'repo'; name: string };

/** The card's address, with only the options that differ from the defaults. */
export function embedUrl(origin: string, login: string, subject: EmbedSubject, options: CardOptions): string {
  const url = new URL('/api/card', origin);
  url.searchParams.set('user', login);
  if (subject.kind === 'repo') url.searchParams.set('repo', subject.name);
  if (options.kit !== 'pitch') url.searchParams.set('kit', options.kit);
  if (subject.kind === 'repo') {
    if (!options.showChecks) url.searchParams.set('checks', '0');
    if (!options.showDescription) url.searchParams.set('description', '0');
  } else {
    if (!options.showFace) url.searchParams.set('face', '0');
    if (!options.showPosition) url.searchParams.set('position', '0');
  }
  return url.toString();
}

/** Markdown for a README: the card, linking to the full report. */
export function embedMarkdown(imageUrl: string, alt: string, linkTo: string): string {
  const safeAlt = alt.replace(/[[\]\\]/g, '');
  return `[![${safeAlt}](${imageUrl})](${linkTo})`;
}
