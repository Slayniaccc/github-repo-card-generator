export function ProfileSkeleton() {
  return (
    <div aria-label="Loading profile" aria-live="polite" className="profile-layout">
      <div className="grid content-start gap-4">
        <div className="skeleton h-[440px] rounded-[18px]" />
        <div className="skeleton h-5 w-40 rounded" />
        <div className="skeleton h-4 w-56 rounded" />
      </div>
      <div className="grid content-start gap-4">
        <div className="skeleton h-9 w-full max-w-xl rounded-lg" />
        <div className="skeleton h-72 rounded-[14px]" />
      </div>
    </div>
  );
}
