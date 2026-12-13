export function notFound(req, res, next) {
  if (req.originalUrl.split('?')[0].startsWith('/api/')) {
    return res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` })
  }
  next()
}

export function errorHandler(error, req, res, _next) {
  if (!error.status) console.error(req.method, req.path, error.number || error.code || 'Request error')
  if (res.headersSent) return

  const number = Number(error.number || error.originalError?.info?.number)
  const status = error instanceof SyntaxError && error.body ? 400
    : error.type === 'entity.too.large' ? 413
      : number === 51003 ? 403 : number === 51004 ? 404 : number >= 50000 ? 409
        : [2601, 2627, 547].includes(number) ? 409
          : [515, 8114, 8115, 245, 242, 241].includes(number) ? 400
            : error.status || 500

  const message = number === 2601 || number === 2627
    ? 'A record with the same unique value already exists.'
    : number === 547
      ? 'A selected record is linked to other data, or one or more values violate a database rule.'
      : number >= 50000
        ? error.message
        : error.type === 'entity.parse.failed' ? 'Invalid JSON.'
        : status >= 500
          ? 'The server could not complete the request.'
          : error.message

  res.status(status).json({
    error: message,
    code: number || error.code || 'INTERNAL_ERROR',
  })
}
