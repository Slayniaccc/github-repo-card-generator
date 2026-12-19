export function ProfileSkeleton() {
  return (
    <div className="card mb-6 animate-pulse p-8" aria-live="polite" aria-label="Loading profile">
      <div className="mx-auto mb-5 size-28 rounded-full bg-soft" />
      <div className="mx-auto mb-3 h-6 w-48 rounded bg-soft" />
      <div className="mx-auto h-4 w-72 max-w-full rounded bg-soft" />
    </div>
  );
}
