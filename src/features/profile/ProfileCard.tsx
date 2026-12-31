import {
  Building,
  ClockRotateRight,
  Code,
  Download,
  Github,
  Group,
  MapPin,
  MediaImage,
  ShareAndroid,
  User,
} from 'iconoir-react';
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

export function ProfileCard({ profile, onActivity, onDownloadCard, onExport, onShare }: ProfileCardProps) {
  const { user } = profile;

  return (
    <section className="card mb-6 p-6 text-center sm:p-8" aria-label={`${user.login} GitHub profile`}>
      <img
        className="mx-auto mb-5 size-32 rounded-full border-4 border-accent shadow-lg transition-transform hover:scale-105"
        src={user.avatar_url}
        alt={`${user.login}'s avatar`}
        loading="lazy"
      />
      <h2 className="text-3xl font-semibold text-heading">{user.name || user.login}</h2>
      <p className="mt-1 text-muted">@{user.login}</p>
      <p className="mx-auto mt-4 max-w-2xl text-pretty text-app">{user.bio || 'No bio available'}</p>

      <div className="my-6 flex flex-wrap justify-center gap-3">
        <Stat icon={<Group />} value={formatNumber(user.followers)} label="followers" />
        <Stat icon={<User />} value={formatNumber(user.following)} label="following" />
        <Stat icon={<Code />} value={formatNumber(user.public_repos)} label="repos" />
        {user.location && <Stat icon={<MapPin />} value={user.location} />}
        {user.company && <Stat icon={<Building />} value={user.company} />}
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <a className="button button-primary" href={user.html_url} target="_blank" rel="noopener noreferrer">
          <Github /> View GitHub Profile
        </a>
        <button className="button button-secondary" onClick={onExport} type="button">
          <Download /> Export JSON
        </button>
        <button className="button button-secondary" onClick={onShare} type="button">
          <ShareAndroid /> Share
        </button>
        <button className="button button-secondary" onClick={onDownloadCard} type="button">
          <MediaImage /> Make card
        </button>
        <button className="button button-secondary" onClick={onActivity} type="button">
          <ClockRotateRight /> Recent Activity
        </button>
      </div>
    </section>
  );
}
