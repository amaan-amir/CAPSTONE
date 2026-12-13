let refreshing
export async function apiRequest(path, options = {}, retry = true) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      cache: 'no-store', credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    throw new Error('Cannot reach the CAPSTONE server. Check that SQL Server and the backend are running.')
  }

  if (response.status === 401 && !['/auth/login','/auth/signup','/auth/refresh'].includes(path)) {
    if (retry) {
      refreshing ||= apiRequest('/auth/refresh',{method:'POST'},false).finally(()=>{ refreshing = null })
      try {
        await refreshing
        return apiRequest(path,options,false)
      } catch (error) {
        if (error.status !== 401) throw error
      }
    }
    window.dispatchEvent(new Event('session-expired'))
  }
  let payload
  try {
    payload = await response.json()
  } catch (error) {
    throw new Error(`The server returned an invalid response (${response.status}).`)
  }
  if (!response.ok) {
    const failure = new Error(payload.error || `Request failed (${response.status}).`)
    failure.code = payload.code
    failure.status = response.status
    throw failure
  }
  return payload
}

export const toJson = (value) => JSON.stringify(value)
