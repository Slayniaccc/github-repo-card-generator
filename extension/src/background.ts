import { parseSettings, type ScoutReply, type ScoutRequest, type ScoutSummary } from './messages';
import { rate, type CacheStore } from './rate';

const cache: CacheStore = {
  async get(key) {
    const stored = await chrome.storage.local.get(key);
    return stored[key] as ScoutSummary | undefined;
  },
  async set(key, value) {
    await chrome.storage.local.set({ [key]: value });
  },
};

// One rating at a time per login, so two tabs on the same profile share the requests.
const inFlight = new Map<string, Promise<ScoutReply>>();

chrome.runtime.onMessage.addListener((message: ScoutRequest, sender, sendResponse: (reply: ScoutReply) => void) => {
  // Only our own content script, on github.com, may ask.
  if (sender.id !== chrome.runtime.id || message.type !== 'scout') return false;
  const key = message.login.toLowerCase();
  let pending = message.fresh ? undefined : inFlight.get(key);
  if (!pending) {
    pending = chrome.storage.local
      .get('settings')
      .then((stored) => parseSettings(stored.settings))
      .then((settings) =>
        rate(message.login, {
          fetch: (input, init) => fetch(input, init),
          token: settings.token,
          cache,
          now: new Date(),
          fresh: message.fresh,
        }),
      )
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  void pending.then(sendResponse);
  return true;
});
