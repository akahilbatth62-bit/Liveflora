// Shape database rows before sending them to the client.
// Most importantly: NEVER leak passwordHash in an API response.

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

module.exports = { publicUser };
