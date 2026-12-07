import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import pool from './config/db.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { attachRequestContext } from './middleware/requestContext.js'
import api from './routes/api.js'

const backendDirectory = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(backendDirectory, '.env') })

const app = express()
const port = Number(process.env.PORT || 3001)
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)
const frontendDirectory = path.resolve(backendDirectory, '..', 'frontend', 'dist')

app.disable('x-powered-by')
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true)
    return callback(new Error(`CORS origin is not allowed: ${origin}`))
  },
}
app.use(express.json({ limit: '1mb' }))
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use((req, res, next) => {
  const started = Date.now()
  res.once('finish', () => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms`)
  })
  next()
})
app.use('/api', cors(corsOptions), attachRequestContext(pool), api)
app.use('/api', notFound)
app.use(express.static(frontendDirectory, { index: false }))
app.get('*', (req, res, next) => {
  res.sendFile(path.join(frontendDirectory, 'index.html'), (error) => {
    if (error) next(error)
  })
})
app.use(errorHandler)

async function start() {
  await pool.connect()
  const { recordset } = await pool.request().query(
    'SELECT @@VERSION AS sql_server_version, DB_NAME() AS database_name',
  )
  console.log(`Connected to ${recordset[0].sql_server_version.split('\n')[0]} (${recordset[0].database_name}).`)

  const server = app.listen(port, () => {
    console.log(`BuildSync listening on http://localhost:${port}`)
    console.log(`Frontend build: ${frontendDirectory}`)
  })

  const shutdown = () => {
    server.close(async () => {
      await pool.close().catch(() => {})
      process.exit(0)
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

start().catch(async (error) => {
  console.error('Unable to start BuildSync. Check database availability and backend/.env.', error)
  await pool.close().catch(() => {})
  process.exitCode = 1
})
