import { renderBadge } from './badge';
import { DEFAULT_SETTINGS, parseSettings, type ScoutReply, type ScoutRequest } from './messages';

/**
 * Adds the badge under the name on GitHub profile pages. GitHub swaps pages without reloading,
 * so this checks again after each navigation.
 */
const HOST_ID = 'scouted-badge';

function profileLogin(): string | null {
  // Only personal profile pages carry this tag; orgs and repos don't.
  const meta = document.querySelector<HTMLMetaElement>('meta[property="profile:username"]');
  const login = meta?.content.trim();
  if (!login) return null;
  // Only on the profile's own page, not /login/repo.
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.toLowerCase() === `/${login.toLowerCase()}` ? login : null;
}

function anchor(): Element | null {
  return (
    document.querySelector('.vcard-names-container') ??
    document.querySelector('[itemtype="http://schema.org/Person"] .vcard-names')?.parentElement ??
    document.querySelector('[itemtype="http://schema.org/Person"]')
  );
}

let shownFor: string | null = null;

async function appUrl(): Promise<string> {
  try {
    const stored = await chrome.storage.local.get('settings');
    return parseSettings(stored.settings).appUrl;
  } catch {
    return DEFAULT_SETTINGS.appUrl;
  }
}

async function show(fresh = false): Promise<void> {
  const login = profileLogin();
  const place = anchor();
  const existing = document.getElementById(HOST_ID);
  if (!login || !place) {
    existing?.remove();
    shownFor = null;
    return;
  }
  if (!fresh && shownFor === login && existing) return;
  shownFor = login;

  const host = existing ?? Object.assign(document.createElement('div'), { id: HOST_ID });
  if (!existing) place.after(host);
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const url = await appUrl();
  const refresh = () => void show(true);

  renderBadge(root, { kind: 'loading' }, url, refresh);
  let reply: ScoutReply;
  try {
    reply = await chrome.runtime.sendMessage<ScoutRequest, ScoutReply>({ type: 'scout', login, fresh });
  } catch {
    reply = { ok: false, error: 'The extension was updated. Reload the page.' };
  }
  // The person may have moved to another profile while this one was rating.
  if (shownFor !== login) return;
  renderBadge(root, { kind: 'reply', reply }, url, refresh);
}

void show();
document.addEventListener('turbo:load', () => void show());
window.addEventListener('popstate', () => void show());
