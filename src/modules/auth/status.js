// Pure helpers for the login state, kept apart from the store so they can be tested.

/** 'off' (no OAuth on this server), 'checking', 'in' or 'out'. */
export function loginStatus({ enabled, ready, loggedIn }) {
  if (!ready) return 'checking'
  if (!enabled) return 'off'
  return loggedIn ? 'in' : 'out'
}

/**
 * What Wikimedia sent back to the callback URL: { code, state }, { error }, or
 * null on an ordinary page.
 */
export function readCallback(search) {
  const params = new URLSearchParams(search)
  if (params.has('error')) return { error: params.get('error_description') || params.get('error') }
  if (params.has('code')) return { code: params.get('code'), state: params.get('state') }
  return null
}
