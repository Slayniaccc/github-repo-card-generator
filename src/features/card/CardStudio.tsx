import { Copy, DownloadSimple, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../components/Toaster';
import { embedMarkdown, embedOrigin, embedUrl } from '../../lib/card/embed';
import { canCopyImages, canvasMeasure, canvasToBlob, drawLayout, fontsReady, loadImage } from '../../lib/card/canvas';
import { DEFAULT_CARD_OPTIONS, readCardOptions, saveCardOptions, type CardOptions } from '../../lib/card/options';
import { formatDate } from '../../lib/format';
import { LANGUAGE_COLORS } from '../../lib/github';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import { KIT_ORDER, KITS, playerCardLayout, repoCardLayout, type CardLayout } from '../../shared/card/layout';
import { initialsFor, languageCode, topLanguage, type RepoScore } from '../../shared/scouting';
import type { GitHubRepo, GitHubUser } from '../../types';

export type CardSubject = { kind: 'profile' } | { kind: 'repo'; repo: GitHubRepo; score: RepoScore };

interface CardStudioProps {
  subject: CardSubject | null;
  user: GitHubUser;
  result: ScoutingResult;
  onClose: () => void;
}

function buildLayout(subject: CardSubject, user: GitHubUser, result: ScoutingResult, options: CardOptions): CardLayout {
  if (subject.kind === 'profile') {
    return playerCardLayout(
      {
        login: user.login,
        initials: initialsFor(user.name, user.login),
        overall: result.overall,
        position: languageCode(topLanguage(result.languageBytes)),
        attributes: result.attributes,
        ratedOn: new Date(result.ratedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
      },
      options,
      canvasMeasure,
    );
  }
  const { repo, score } = subject;
  return repoCardLayout(
    {
      owner: user.login,
      name: repo.name,
      description: repo.description,
      score: score.score,
      language: repo.language,
      languageColor: LANGUAGE_COLORS[repo.language ?? ''] ?? LANGUAGE_COLORS.default,
      stars: repo.stargazers_count,
      checks: score.checks,
      pushed: `Pushed ${formatDate(repo.pushed_at).toLowerCase()}`,
    },
    options,
    canvasMeasure,
  );
}

export function CardStudio({ subject, user, result, onClose }: CardStudioProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const toast = useToast();
  const [options, setOptions] = useState(readCardOptions);
  const [avatar, setAvatar] = useState<HTMLImageElement | null>(null);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  const layout = useMemo(
    () => (subject ? buildLayout(subject, user, result, options) : null),
    // Fonts change measurements, so lay out again once they've loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subject, user, result, options, fontsLoaded],
  );

  useEffect(() => {
    void fontsReady().then(() => setFontsLoaded(true));
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadImage(`${user.avatar_url}${user.avatar_url.includes('?') ? '&' : '?'}s=192`)
      .then((image) => !cancelled && setAvatar(image))
      .catch(() => !cancelled && setAvatar(null));
    return () => {
      cancelled = true;
    };
  }, [user.avatar_url]);

  useEffect(() => {
    if (subject && !dialog.current?.open) dialog.current?.showModal();
    if (!subject && dialog.current?.open) dialog.current.close();
  }, [subject]);

  useEffect(() => {
    if (layout && preview.current) drawLayout(preview.current, layout, window.devicePixelRatio || 1, avatar);
  }, [layout, avatar]);

  function update(changes: Partial<CardOptions>) {
    const next = { ...options, ...changes };
    setOptions(next);
    saveCardOptions(next);
  }

  function render(): Promise<Blob> {
    if (!layout) return Promise.reject(new Error('Nothing to draw.'));
    const canvas = document.createElement('canvas');
    drawLayout(canvas, layout, Math.max(2, Math.ceil(window.devicePixelRatio || 1)), avatar);
    return canvasToBlob(canvas).catch(() => {
      // A tainted canvas (avatar without CORS) can't export; draw again without it.
      drawLayout(canvas, layout, Math.max(2, Math.ceil(window.devicePixelRatio || 1)), null);
      return canvasToBlob(canvas);
    });
  }

  function fileName(): string {
    const base = subject?.kind === 'repo' ? `${user.login}-${subject.repo.name}` : user.login;
    return `scouted-${base}.png`.toLowerCase();
  }

  async function download() {
    try {
      const url = URL.createObjectURL(await render());
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName();
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`Saved ${fileName()}`);
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Could not save the card.', 'error');
    }
  }

  async function copy() {
    try {
      // Pass the promise straight in: Safari only allows the write inside the click.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': render() })]);
      toast('Image copied');
    } catch {
      toast('Your browser blocked copying the image. Download it instead.', 'error');
    }
  }

  const isRepo = subject?.kind === 'repo';
  const origin = embedOrigin();
  const embed =
    origin && subject && layout
      ? embedMarkdown(
          embedUrl(
            origin,
            user.login,
            isRepo ? { kind: 'repo', name: subject.repo.name } : { kind: 'profile' },
            options,
          ),
          isRepo ? `Scouted card for ${user.login}/${subject.repo.name}` : `Scouted card for ${user.login}`,
          `${origin}/?user=${encodeURIComponent(user.login)}`,
        )
      : null;

  async function copyEmbed() {
    if (!embed) return;
    try {
      await navigator.clipboard.writeText(embed);
      toast('Embed code copied');
    } catch {
      toast('Your browser blocked copying. Select the text and copy it.', 'error');
    }
  }

  const title = isRepo ? `Card for ${subject.repo.name}` : 'Player card';

  return (
    <dialog aria-labelledby="studio-title" className="sheet studio" onClose={onClose} ref={dialog}>
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <h2 className="text-lg font-medium text-heading" id="studio-title">
          {title}
        </h2>
        <button
          aria-label="Close"
          className="icon-button ml-auto"
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X size={18} />
        </button>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="flex items-start justify-center">
          <canvas
            aria-label={layout?.description}
            className="h-auto max-w-full"
            ref={preview}
            role="img"
            style={{ width: layout ? `${layout.width}px` : undefined }}
          />
        </div>
        <div className="grid content-start gap-5">
          <fieldset>
            <legend className="mb-2 text-sm text-muted">Kit</legend>
            <div className="flex flex-wrap gap-2">
              {KIT_ORDER.map((kit) => (
                <button
                  aria-pressed={options.kit === kit}
                  className="kit-option"
                  key={kit}
                  onClick={() => update({ kit })}
                  type="button"
                >
                  <span aria-hidden="true" className="kit-swatch" style={{ background: KITS[kit].background }} />
                  {KITS[kit].label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="grid gap-2 text-sm text-app">
            <legend className="mb-2 text-sm text-muted">Show</legend>
            {isRepo ? (
              <>
                <Toggle
                  checked={options.showChecks}
                  label="Checks"
                  onChange={(value) => update({ showChecks: value })}
                />
                <Toggle
                  checked={options.showDescription}
                  label="Description"
                  onChange={(value) => update({ showDescription: value })}
                />
              </>
            ) : (
              <>
                <Toggle
                  checked={options.showPosition}
                  label="Top language"
                  onChange={(value) => update({ showPosition: value })}
                />
                <Toggle checked={options.showFace} label="Avatar" onChange={(value) => update({ showFace: value })} />
              </>
            )}
          </fieldset>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4">
        <h3 className="text-sm font-medium text-heading" id="embed-title">
          Embed in a README
        </h3>
        {embed ? (
          <>
            <p className="mt-1 text-sm text-muted">
              A live SVG that re-rates every few hours, so it keeps up as your repos change.
            </p>
            <div className="mt-2 flex gap-2">
              <input
                aria-labelledby="embed-title"
                className="field min-w-0 flex-1 font-mono text-xs"
                onFocus={(event) => event.target.select()}
                readOnly
                value={embed}
              />
              <button className="button button-secondary" onClick={() => void copyEmbed()} type="button">
                <Copy size={18} /> Copy
              </button>
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">
            Live embeds need the card function, which runs on Vercel. See “Embeds” in the README to set it up, then
            build with VITE_EMBED_ORIGIN set to its address.
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
        <button className="button button-secondary mr-auto" onClick={() => update(DEFAULT_CARD_OPTIONS)} type="button">
          Reset
        </button>
        {canCopyImages() && (
          <button className="button button-secondary" onClick={() => void copy()} type="button">
            <Copy size={18} /> Copy image
          </button>
        )}
        <button className="button button-primary" onClick={() => void download()} type="button">
          <DownloadSimple size={18} /> Download PNG
        </button>
      </div>
    </dialog>
  );
}

function Toggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (value: boolean) => void }) {
  return (
    <label className="inline-flex min-h-8 cursor-pointer items-center gap-2">
      <input
        checked={checked}
        className="size-4 accent-accent"
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      {label}
    </label>
  );
}
