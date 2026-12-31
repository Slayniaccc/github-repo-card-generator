import { ATTRIBUTE_INFO, ATTRIBUTE_ORDER } from '../../src/shared/scouting';
import { reportUrl, type ScoutReply } from './messages';

/** The badge's markup, built with DOM calls only: nothing from GitHub goes through innerHTML. */
export const BADGE_STYLES = `
  :host { all: initial; display: block; margin: 16px 0; }
  .card { font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; border-radius: 12px; padding: 14px 16px;
    background: #14532d; color: #eef3ec; }
  .top { display: flex; align-items: baseline; gap: 10px; }
  .overall { font: 600 40px/1 "Arial Narrow", sans-serif; letter-spacing: -0.5px; }
  .position { font-weight: 600; opacity: 0.8; }
  .brand { margin-left: auto; font-size: 12px; opacity: 0.75; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 10px; margin: 10px 0 8px; }
  .value { font: 600 18px/1.1 "Arial Narrow", sans-serif; display: block; }
  .label { font-size: 11px; opacity: 0.8; }
  .foot { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; opacity: 0.85; }
  a, button { color: inherit; font: inherit; }
  button { background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
  a:focus-visible, button:focus-visible { outline: 2px solid #eef3ec; outline-offset: 2px; }
  .muted { opacity: 0.85; }
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderBadge(
  root: ShadowRoot,
  state: { kind: 'loading' } | { kind: 'reply'; reply: ScoutReply },
  appUrl: string,
  onRefresh: () => void,
): void {
  const card = el('section', 'card');
  card.setAttribute('aria-label', 'Scouted rating');

  if (state.kind === 'loading') {
    card.append(el('span', 'muted', 'Scouting this profile…'));
  } else if (!state.reply.ok) {
    card.append(el('span', 'muted', `Scouted: ${state.reply.error}`));
  } else {
    const { data } = state.reply;
    const top = el('div', 'top');
    top.append(el('span', 'overall', String(data.overall)));
    if (data.position) top.append(el('span', 'position', data.position));
    top.append(el('span', 'brand', 'Scouted'));

    const grid = el('dl', 'grid');
    for (const key of ATTRIBUTE_ORDER) {
      const item = el('div');
      const value = el('dd', 'value', String(data.attributes[key]));
      value.style.margin = '0';
      item.append(el('dt', 'label', ATTRIBUTE_INFO[key].label), value);
      grid.append(item);
    }

    const foot = el('div', 'foot');
    const rated = el(
      'span',
      undefined,
      `${data.rated} most recent of ${data.eligible} repos, ${new Date(data.ratedAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
      })}`,
    );
    const link = el('a', undefined, 'Full report');
    link.href = reportUrl(appUrl, data.login);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const refresh = el('button', undefined, 'Refresh');
    refresh.type = 'button';
    refresh.addEventListener('click', onRefresh);
    foot.append(rated, link, refresh);

    card.title = data.summary;
    card.append(top, grid, foot);
  }

  root.replaceChildren(Object.assign(document.createElement('style'), { textContent: BADGE_STYLES }), card);
}
