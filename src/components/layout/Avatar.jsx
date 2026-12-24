export function Avatar({ profile, size = 36 }) {
  const initials = profile.name.trim().split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {profile.avatar ? <img src={profile.avatar} alt="" /> : initials}
    </span>
  );
}
