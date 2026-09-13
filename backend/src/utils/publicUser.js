export function publicUser(user) {
  if (!user) return null;
  const { password, ...safe } = user;
  return safe;
}
