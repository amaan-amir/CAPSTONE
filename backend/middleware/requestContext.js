import { sql } from '../config/db.js'

const allowedRoles = new Set([
  'Project Director',
  'Project Manager',
  'Procurement Officer',
  'Site Engineer',
  'Subcontractor',
])

function requestFor(transaction) {
  return new sql.Request(transaction)
}

export function attachRequestContext(pool) {
  return async (req, res, next) => {
    const userRole = req.get('x-user-role') || 'Site Engineer'
    if (!allowedRoles.has(userRole)) {
      return res.status(400).json({ error: 'The selected demo role is not recognized.', code: 'INVALID_ROLE' })
    }

    const transaction = new sql.Transaction(pool)
    try {
      await transaction.begin(sql.ISOLATION_LEVEL.READ_COMMITTED)
      await requestFor(transaction)
        .input('user_role', sql.NVarChar(50), userRole)
        .query("EXEC sys.sp_set_session_context @key=N'app_user_role', @value=@user_role;")

      req.userRole = userRole
      req.db = {
        request: () => requestFor(transaction),
        transaction,
      }

      let finalized = false
      const originalJson = res.json.bind(res)
      res.json = (payload) => {
        if (finalized) return originalJson(payload)
        finalized = true
        const successful = res.statusCode < 400

        void (async () => {
          try {
            if (successful) {
              await requestFor(transaction).query(
                "EXEC sys.sp_set_session_context @key=N'app_user_role', @value=NULL;",
              )
              await transaction.commit()
              originalJson(payload)
              return
            }

            await transaction.rollback()
            originalJson(payload)
          } catch (error) {
            console.error('Unable to finalize BuildSync database request.', error)
            if (!successful) {
              originalJson(payload)
              return
            }
            try {
              await transaction.rollback()
            } catch (rollbackError) {
              console.error('Unable to roll back failed BuildSync database request.', rollbackError)
            }
            res.statusCode = 500
            originalJson({ error: 'The database transaction could not be completed.', code: 'DB_FINALIZE_FAILED' })
          }
        })()
        return res
      }

      res.once('close', () => {
        if (!finalized && !res.writableEnded) {
          finalized = true
          transaction.rollback().catch((error) => {
            console.error('Unable to roll back disconnected BuildSync request.', error)
          })
        }
      })

      next()
    } catch (error) {
      try {
        await transaction.rollback()
      } catch (rollbackError) {
        console.error('Unable to roll back BuildSync request setup.', rollbackError)
      }
      next(error)
    }
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.userRole)) {
      return res.status(403).json({
        error: 'This action is not available for the selected demo role.',
        code: 'ROLE_FORBIDDEN',
      })
    }
    next()
  }
}
