import { Key } from '@phosphor-icons/react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { githubRequest } from '../lib/api/client';
import { errorMessage } from '../lib/api/errors';
import { clearToken, isTokenRemembered, setToken } from '../lib/api/token';
import { useToken } from '../hooks/useApi';
import { useToast } from './Toaster';

export const TOKEN_HELP_URL = 'https://github.com/settings/personal-access-tokens/new';

interface RateLimitResponse {
  resources: { core: { limit: number; remaining: number } };
}

export function TokenSettings() {
  const token = useToken();
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState('');
  const [remember, setRemember] = useState(isTokenRemembered);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const inputId = useId();
  const statusId = useId();

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!value.trim()) {
      setStatus({ tone: 'error', text: 'Paste a token first.' });
      return;
    }
    const previous = token;
    setToken(value, remember);
    setChecking(true);
    try {
      // /rate_limit doesn't count against the limit.
      const { data } = await githubRequest<RateLimitResponse>('/rate_limit', { noCache: true });
      setStatus({ tone: 'ok', text: `Token works: ${data.resources.core.limit.toLocaleString()} requests an hour.` });
      setValue('');
      toast('Token saved');
    } catch (reason) {
      if (previous) setToken(previous, remember);
      else clearToken();
      setStatus({ tone: 'error', text: errorMessage(reason, 'GitHub rejected that token.') });
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <button
        aria-label={token ? 'GitHub token: added' : 'Add a GitHub token'}
        className="icon-button"
        onClick={() => {
          setStatus(null);
          dialog.current?.showModal();
        }}
        type="button"
      >
        <Key size={20} weight={token ? 'fill' : 'regular'} />
      </button>
      <dialog aria-labelledby={`${inputId}-title`} className="sheet" ref={dialog}>
        <form className="grid gap-4 p-6" onSubmit={(event) => void save(event)}>
          <h2 className="text-lg font-medium text-heading" id={`${inputId}-title`}>
            GitHub token
          </h2>
          <p className="text-sm text-muted">
            Without a token GitHub allows 60 requests an hour, enough to scout about six repos. A token raises that to
            5,000. Create a{' '}
            <a className="text-link underline" href={TOKEN_HELP_URL} rel="noopener noreferrer" target="_blank">
              fine-grained token
            </a>{' '}
            with public repository access only. For one-click fixes, also give it Contents and Pull requests write
            access on the repos you want fixed.
          </p>
          <div className="grid gap-1.5">
            <label className="text-sm text-app" htmlFor={inputId}>
              {token ? 'Replace token' : 'Token'}
            </label>
            <input
              aria-describedby={statusId}
              autoComplete="off"
              className="field"
              id={inputId}
              onChange={(event) => {
                setValue(event.target.value);
                setStatus(null);
              }}
              spellCheck={false}
              type="password"
              value={value}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-app">
            <input
              checked={remember}
              className="size-4 accent-accent"
              onChange={(event) => setRemember(event.target.checked)}
              type="checkbox"
            />
            Remember on this device
          </label>
          {remember && <p className="text-sm text-muted">Anyone who uses this browser can read a remembered token.</p>}
          <p
            aria-live="polite"
            className={status?.tone === 'error' ? 'text-sm text-danger' : 'text-sm text-app'}
            id={statusId}
          >
            {status?.text}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            {token && (
              <button
                className="button button-secondary mr-auto"
                onClick={() => {
                  clearToken();
                  setStatus({ tone: 'ok', text: 'Token removed.' });
                }}
                type="button"
              >
                Remove token
              </button>
            )}
            <button className="button button-secondary" onClick={() => dialog.current?.close()} type="button">
              Close
            </button>
            <button className="button button-primary" disabled={checking} type="submit">
              {checking ? 'Checking' : 'Save token'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
