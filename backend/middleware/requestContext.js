import { sql } from '../config/db.js'

function requestFor(transaction) {
  return new sql.Request(transaction)
}

export function attachRequestContext(pool) {
  return async (req, res, next) => {
    const transaction = new sql.Transaction(pool)
    try {
      await transaction.begin(sql.ISOLATION_LEVEL.READ_COMMITTED)
      req.setActor = async (user) => {
        await requestFor(transaction)
          .input('user_role', sql.NVarChar(50), user?.role || null)
          .input('actor', sql.Int, user?.user_id || null)
          .query("EXEC sys.sp_set_session_context @key=N'change_reason', @value=NULL; EXEC sys.sp_set_session_context @key=N'app_user_role', @value=@user_role; EXEC sys.sp_set_session_context @key=N'user_id', @value=@actor;")
      }
      await req.setActor(null)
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
            if (successful || req.commitFailure) {
              await req.setActor(null)
              await transaction.commit()
              req.afterCommit?.()
              originalJson(payload)
              return
            }

            await req.setActor(null).catch(()=>{})
            await transaction.rollback()
            originalJson(payload)
          } catch (error) {
            console.error('Unable to finalize CAPSTONE database request.', error.code)
            if (!successful && !req.commitFailure) {
              originalJson(payload)
              return
            }
            try {
              await transaction.rollback()
            } catch (rollbackError) {
              console.error('Unable to roll back failed CAPSTONE database request.', rollbackError.code)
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
          req.setActor(null).catch(()=>{}).then(()=>transaction.rollback()).catch((error) => {
            console.error('Unable to roll back disconnected CAPSTONE request.', error.code)
          })
        }
      })

      next()
    } catch (error) {
      try {
        await transaction.rollback()
      } catch (rollbackError) {
        console.error('Unable to roll back CAPSTONE request setup.', rollbackError.code)
      }
      next(error)
    }
  }
}
