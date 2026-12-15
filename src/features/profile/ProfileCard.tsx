import {
  Buildings,
  ClockCounterClockwise,
  Code,
  DownloadSimple,
  GithubLogo,
  Image,
  MapPin,
  ShareNetwork,
  User,
  Users,
} from '@phosphor-icons/react';
import { formatNumber } from '../../lib/format';
import type { ProfileBundle } from '../../types';
import { Stat } from '../../components/Stat';

interface ProfileCardProps {
  profile: ProfileBundle;
  onActivity: () => void;
  onDownloadCard: () => void;
  onExport: () => void;
  onShare: () => void;
}

export function ProfileCard({
  profile,
  onActivity,
  onDownloadCard,
  onExport,
  onShare,
}: ProfileCardProps) {
  const { user } = profile;

  return (
    <section
      className="card mb-6 p-6 text-center sm:p-8"
      aria-label={`${user.login} GitHub profile`}
    >
      <img
        className="mx-auto mb-5 size-32 rounded-full border-4 border-accent shadow-lg transition-transform hover:scale-105"
        src={user.avatar_url}
        alt={`${user.login}'s avatar`}
        loading="lazy"
      />
      <h2 className="text-3xl font-semibold text-heading">{user.name || user.login}</h2>
      <p className="mt-1 text-muted">@{user.login}</p>
      <p className="mx-auto mt-4 max-w-2xl text-pretty text-app">
        {user.bio || 'No bio available'}
      </p>

      <div className="my-6 flex flex-wrap justify-center gap-3">
        <Stat icon={<Users size={17} />} value={formatNumber(user.followers)} label="followers" />
        <Stat icon={<User size={17} />} value={formatNumber(user.following)} label="following" />
        <Stat icon={<Code size={17} />} value={formatNumber(user.public_repos)} label="repos" />
        {user.location && <Stat icon={<MapPin size={17} />} value={user.location} />}
        {user.company && <Stat icon={<Buildings size={17} />} value={user.company} />}
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <a
          className="button button-primary"
          href={user.html_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <GithubLogo size={18} /> View GitHub Profile
        </a>
        <button className="button button-secondary" onClick={onExport} type="button">
          <DownloadSimple size={18} /> Export JSON
        </button>
        <button className="button button-secondary" onClick={onShare} type="button">
          <ShareNetwork size={18} /> Share
        </button>
        <button className="button button-secondary" onClick={onDownloadCard} type="button">
          <Image size={18} /> Download Card
        </button>
        <button className="button button-secondary" onClick={onActivity} type="button">
          <ClockCounterClockwise size={18} /> Recent Activity
        </button>
      </div>
    </section>
  );
}
