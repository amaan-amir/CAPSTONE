let csrf
async function token() {
  csrf ??= fetch('/api/auth/csrf',{cache:'no-store'}).then(r=>r.json()).then(r=>r.token).catch(e=>{csrf=null;throw e})
  return csrf
}
let refreshing
export async function apiRequest(path, options = {}, retry = true) {
  const method = (options.method || 'GET').toUpperCase()
  const header = ['GET','HEAD','OPTIONS'].includes(method) ? {} : { 'X-CSRF-Token': await token() }
  let response
  try {
    response = await fetch(`/api${path}`, {
      cache: 'no-store', credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...header,...options.headers,
      },
    })
  } catch (error) {
    throw new Error('Cannot reach the CAPSTONE server. Check that SQL Server and the backend are running.')
  }

  if (response.status === 401 && !['/admin/login','/admin/auth/refresh'].includes(path) && !['/auth/login','/auth/signup','/auth/refresh'].includes(path)) {
    if (retry) {
      refreshing ||= apiRequest(location.pathname.startsWith('/admin')?'/admin/auth/refresh':'/auth/refresh',{method:'POST'},false).finally(()=>{ refreshing = null })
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
    if(payload.code==='CSRF') csrf=null
    const failure = new Error(payload.error || `Request failed (${response.status}).`)
    failure.code = payload.code
    failure.status = response.status
    throw failure
  }
  return payload
}

export const toJson = (value) => JSON.stringify(value)
