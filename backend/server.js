import admin from './routes/admin.js'
import {adminPage,adminSession,csrfToken,csrf,reason} from './middleware/admin.js'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { publicAuth, privateAuth } from './routes/auth.js'
import users from './routes/users.js'
import { authenticate, authorize } from './middleware/auth.js'
import { actions } from './config/permissions.js'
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

export const app = express()
const port = Number(process.env.PORT || 3001)
if (process.env.NODE_ENV==='production' && !process.env.CORS_ORIGINS) throw new Error('Configure CORS_ORIGINS for production.')
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)
if (process.env.NODE_ENV !== 'production') {
  for (const host of ['localhost','127.0.0.1']) allowedOrigins.add('http://' + host + ':' + port)
}
const frontendDirectory = path.resolve(backendDirectory, '..', 'frontend', 'dist')

app.disable('x-powered-by')
const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true)
    return callback(Object.assign(new Error('Origin not allowed.'),{status:403}))
  },
}
app.use(helmet({contentSecurityPolicy:{directives:{'upgrade-insecure-requests':process.env.NODE_ENV==='production'?[]:null}}}))
app.use(cookieParser())
app.use('/api',cors(corsOptions))
app.use(['/api/auth','/api/admin/login','/api/admin/auth'],rateLimit({windowMs: 15*60*1000,limit:100,standardHeaders:true,legacyHeaders:false,
  message:{error:'Too many attempts. Please try again later.'}}))
app.use(express.json({ limit: '1mb' }))
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use((req, res, next) => {
  const started = Date.now()
  res.once('finish', () => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`)
  })
  next()
})
app.get('/api/auth/csrf',csrfToken)
app.use('/api', attachRequestContext(pool))
app.post('/api/admin/login',csrf,(req,res,next)=>{req.adminLogin=true;req.url='/login';publicAuth(req,res,next)})
app.post(['/api/auth/refresh','/api/admin/auth/refresh'],csrf)
app.post('/api/admin/auth/refresh',(req,res,next)=>{req.url='/refresh';publicAuth(req,res,next)})
app.use('/api/auth', publicAuth)
app.use('/api', authenticate,adminSession)
app.use('/api/admin',authorize('Admin'))
app.use('/api/admin/auth',privateAuth)
app.use('/api/admin/users',reason,users)
app.use('/api/admin',admin,notFound)
app.use('/api/auth', privateAuth)
app.use('/api/users',authorize(...actions.users),reason,users)
app.use('/api',(req,res,next)=>req.user.role==='Admin'?reason(req,res,next):next())
app.use('/api',api)
app.use('/api', notFound)
app.use('/admin',adminPage)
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
    console.log(`CAPSTONE listening on http://localhost:${port}`)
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

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) start().catch(async (error) => {
  console.error('Unable to start CAPSTONE. Check database availability and backend/.env.', error.code)
  await pool.close().catch(() => {})
  process.exitCode = 1
})
