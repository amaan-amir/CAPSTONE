import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import sql from 'mssql'

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
dotenv.config({ path: path.join(backendDirectory, '.env') })

const instanceName = process.env.DB_INSTANCE?.trim()
const connectionConfig = {
  server: process.env.DB_SERVER || 'localhost',
  ...(instanceName ? {} : { port: Number(process.env.DB_PORT || 1433) }),
  user: process.env.DB_USER || '',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'buildsync',
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: String(process.env.DB_ENCRYPT || 'true').toLowerCase() === 'true',
    trustServerCertificate: String(process.env.DB_TRUST_SERVER_CERT || 'true').toLowerCase() === 'true',
    enableArithAbort: true,
    ...(instanceName ? { instanceName } : {}),
  },
}

export { sql }
export const pool = new sql.ConnectionPool(connectionConfig)
export default pool
