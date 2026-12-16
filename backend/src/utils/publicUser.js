/** A user as it may leave the server: no password hash and no password-reset secrets. */
export function publicUser(user) {
  if (!user) return null;
  const { password, resetToken, resetTokenExpires, ...safe } = user;
  return safe;
}
