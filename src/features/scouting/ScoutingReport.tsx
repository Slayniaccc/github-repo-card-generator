import { useState } from 'react';
import { TOKEN_HELP_URL } from '../../components/TokenSettings';
import type { ScoutingResult } from '../../lib/scouting/fetchScouting';
import {
  ATTRIBUTE_INFO,
  ATTRIBUTE_ORDER,
  CHECK_INFO,
  CHECK_ORDER,
  SCOUTING_RULES,
  type AttributeKey,
} from '../../shared/scouting';
import { ActivityStrip } from './ActivityStrip';
import { AttributeRadar } from './AttributeRadar';

export function ScoutingReport({ result, onEvidence }: { result: ScoutingResult; onEvidence?: () => void }) {
  const [active, setActive] = useState<AttributeKey | null>(null);
  const strongest = ATTRIBUTE_ORDER.reduce((best, key) =>
    result.attributes[key] > result.attributes[best] ? key : best,
  );

  return (
    <section aria-labelledby="report-title" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-medium text-heading" id="report-title">
          Scouting report
        </h2>
        <span className="text-sm text-muted">
          {result.rated} of {result.eligible} repos rated
          {onEvidence && (
            <>
              {', '}
              <button className="text-link underline" onClick={onEvidence} type="button">
                see the evidence
              </button>
            </>
          )}
        </span>
      </div>
      <p className="mt-2 text-app">{result.summary}</p>

      <div className="mt-5 grid items-center gap-6 sm:grid-cols-[240px_minmax(0,1fr)]">
        <AttributeRadar active={active} attributes={result.attributes} onActivate={setActive} />
        <ul className="grid">
          {ATTRIBUTE_ORDER.map((key) => (
            <li
              className={`attribute-row ${active === key ? 'is-active' : ''}`}
              key={key}
              onMouseEnter={() => setActive(key)}
              onMouseLeave={() => setActive(null)}
            >
              <span>{ATTRIBUTE_INFO[key].label}</span>
              <span className="num text-right text-2xl text-heading">{result.attributes[key]}</span>
              <span className="attribute-track" aria-hidden="true">
                <span className={key === strongest ? 'is-lead' : ''} style={{ width: `${result.attributes[key]}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      {result.weeklyCommits ? (
        <ActivityStrip weeks={result.weeklyCommits} />
      ) : (
        <p className="mt-5 text-sm text-muted">Consistency: GitHub is still counting commits. Try again in a minute.</p>
      )}

      {result.limitedBy && (
        <p className="mt-5 rounded-lg border border-line px-4 py-3 text-sm text-app">
          Rated your {result.rated} most recently pushed repos.{' '}
          {result.limitedBy === 'low-quota' ? 'You’re low on GitHub requests. ' : ''}Checking a repo takes three
          requests, and GitHub allows 60 an hour without a token.{' '}
          <a className="text-link underline" href={TOKEN_HELP_URL} rel="noopener noreferrer" target="_blank">
            Create a token
          </a>{' '}
          and add it with the key button to rate all {result.eligible}.
        </p>
      )}
      {result.partlyChecked.length > 0 && (
        <p className="mt-3 text-sm text-muted">
          Partly checked (GitHub cut the file list short): {result.partlyChecked.join(', ')}.
        </p>
      )}

      <details className="mt-5 text-sm">
        <summary className="cursor-pointer text-link">How ratings are worked out</summary>
        <div className="mt-3 grid gap-4 text-muted">
          <p>
            The rating describes how well-kept the repos are, not how good someone is as a developer. Forks and the
            profile README repo aren’t rated.
          </p>
          <div>
            <p className="text-app">Each repo scores out of 100:</p>
            <ul className="mt-1 list-disc pl-5">
              {CHECK_ORDER.map((key) => (
                <li key={key}>
                  {CHECK_INFO[key].label}: {SCOUTING_RULES.repoPoints[key]}
                  {key === 'readme' ? ` (at least ${SCOUTING_RULES.readmeMinBytes} bytes)` : ''}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-app">The overall rating weights six attributes, each 1 to 99:</p>
            <ul className="mt-1 list-disc pl-5">
              {ATTRIBUTE_ORDER.map((key) => (
                <li key={key}>
                  {ATTRIBUTE_INFO[key].label} ({Math.round(SCOUTING_RULES.weights[key] * 100)}%):{' '}
                  {ATTRIBUTE_INFO[key].explains}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </section>
  );
}
