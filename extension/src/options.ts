import { parseSettings } from './messages';

const form = document.getElementById('form') as HTMLFormElement;
const token = document.getElementById('token') as HTMLInputElement;
const appUrl = document.getElementById('appUrl') as HTMLInputElement;
const status = document.getElementById('status') as HTMLSpanElement;

void chrome.storage.local.get('settings').then((stored) => {
  const settings = parseSettings(stored.settings);
  token.value = settings.token;
  appUrl.value = settings.appUrl;
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const settings = parseSettings({ token: token.value, appUrl: appUrl.value });
  appUrl.value = settings.appUrl;
  void chrome.storage.local.set({ settings }).then(() => {
    status.textContent = 'Saved.';
    window.setTimeout(() => (status.textContent = ''), 2000);
  });
});
