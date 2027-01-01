import { ClockRotateRight, Download, Github, ShareAndroid } from 'iconoir-react';
import { formatNumber } from '../../lib/format';
import type { ProfileBundle } from '../../types';

interface ProfileCardProps {
  profile: ProfileBundle;
  onActivity: () => void;
  onExport: () => void;
  onShare: () => void;
}

/** Who the player is: the quiet half of the sidebar, under the card. */
export function ProfileCard({ profile, onActivity, onExport, onShare }: ProfileCardProps) {
  const { user } = profile;
  const meta = [user.location, user.company].filter(Boolean).join(' · ');

  return (
    <section aria-label={`${user.login} on GitHub`} className="aside-profile grid gap-4">
      <div className="flex items-center gap-3">
        <img
          alt=""
          className="size-10 rounded-full border border-line"
          height={40}
          loading="lazy"
          src={user.avatar_url}
          width={40}
        />
        <div className="min-w-0">
          <h1 className="truncate text-base font-medium text-heading">{user.name || user.login}</h1>
          <p className="truncate text-sm text-muted">@{user.login}</p>
        </div>
      </div>
      {user.bio && <p className="text-pretty text-sm text-app">{user.bio}</p>}
      <dl className="profile-facts">
        <div>
          <dt>Followers</dt>
          <dd className="num">{formatNumber(user.followers)}</dd>
        </div>
        <div>
          <dt>Following</dt>
          <dd className="num">{formatNumber(user.following)}</dd>
        </div>
        <div>
          <dt>Public repos</dt>
          <dd className="num">{formatNumber(user.public_repos)}</dd>
        </div>
      </dl>
      {meta && <p className="text-sm text-muted">{meta}</p>}
      <ul className="action-list">
        <li>
          <a href={user.html_url} rel="noopener noreferrer" target="_blank">
            <Github /> GitHub profile
          </a>
        </li>
        <li>
          <button onClick={onShare} type="button">
            <ShareAndroid /> Share
          </button>
        </li>
        <li>
          <button onClick={onExport} type="button">
            <Download /> Export JSON
          </button>
        </li>
        <li>
          <button onClick={onActivity} type="button">
            <ClockRotateRight /> Recent activity
          </button>
        </li>
      </ul>
    </section>
  );
}
