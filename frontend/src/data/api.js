export async function apiRequest(path, { role, ...options } = {}) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      cache: 'no-store',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(role ? { 'X-User-Role': role } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    throw new Error('Cannot reach the CAPSTONE server. Check that SQL Server and the backend are running.')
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
