import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authConfig, getValidToken, handleRedirect, login as startLogin, logout as clearToken, refreshToken } from './oauth.js'
import { AuthExpiredError, fetchUserName } from './wikiApi.js'
import { loginStatus, readCallback } from './status.js'

/** Wikimedia login state. The site works without it; editing needs it. */
export const useAuthStore = defineStore('auth', () => {
  const enabled = ref(false)
  const token = ref(null)
  const userName = ref(null)
  const error = ref(null)
  const ready = ref(false)
  const loggedIn = computed(() => !!token.value && !!userName.value)
  /** 'checking' | 'off' | 'out' | 'in' */
  const status = computed(() => loginStatus({ enabled: enabled.value, ready: ready.value, loggedIn: loggedIn.value }))

  async function loadUser(retry = true) {
    try {
      userName.value = await fetchUserName(token.value)
    } catch (e) {
      if (!(e instanceof AuthExpiredError)) throw e
      token.value = retry ? ((await refreshToken())?.accessToken ?? null) : null
      if (token.value) return loadUser(false)
      logout()
      error.value = `Wikimedia did not accept the session: ${e.message}. Please log in again.`
    }
  }

  /** On page load: finish a login redirect (?code=… or ?error=…) if there is one, then restore the session. */
  async function init(search = location.search) {
    try {
      enabled.value = (await authConfig()).enabled
      if (!enabled.value) return
      const returnTo = await handleRedirect(search)
      if (returnTo) history.replaceState(null, '', returnTo)
      token.value = (await getValidToken())?.accessToken ?? null
      if (token.value) await loadUser()
    } catch (e) {
      error.value = e.message
      // A failed callback (/oauth/wikimedia/success?code=…) must not stay in the address bar.
      if (readCallback(search)) history.replaceState(null, '', import.meta.env.BASE_URL)
    } finally {
      ready.value = true
    }
  }

  /** New access token after a 401; false when the session is gone. */
  async function refresh() {
    token.value = (await refreshToken())?.accessToken ?? null
    if (!token.value) logout()
    return !!token.value
  }

  function login() {
    error.value = null
    return startLogin().catch((e) => (error.value = e.message))
  }

  function logout() {
    error.value = null
    void clearToken()
    token.value = null
    userName.value = null
  }

  return { enabled, token, userName, error, ready, loggedIn, status, init, refresh, login, logout }
})
