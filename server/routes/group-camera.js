import { createHmac } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'
const encode = v => Buffer.from(JSON.stringify(v)).toString('base64url')
export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return
  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const body = await readJson(req, 2048)
    const id = typeof body.groupId === 'string' ? body.groupId : ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ApiError(400, 'Invalid group id.')
    const sql = getDb()
    const [member] = await sql`SELECT 1 FROM group_memberships WHERE group_id = ${id}::uuid AND user_id = ${user.id}::uuid`
    if (!member) throw new ApiError(403, 'Join this group to use its camera room.')
    const key = process.env.LIVEKIT_API_KEY, secret = process.env.LIVEKIT_API_SECRET, url = process.env.LIVEKIT_URL
    if (!key || !secret || !url || !url.startsWith('wss://')) throw new ApiError(503, 'Camera rooms are not configured yet.')
    const now = Math.floor(Date.now()/1000)
    const payload = { iss:key, sub:user.id, name:user.name, nbf:now-5, exp:now+300, video:{ roomJoin:true, room:'study-'+id, canPublish:true, canPublishSources:['camera'], canSubscribe:true, canPublishData:false } }
    const unsigned = encode({alg:'HS256',typ:'JWT'})+'.'+encode(payload)
    const token = unsigned+'.'+createHmac('sha256',secret).update(unsigned).digest('base64url')
    res.setHeader('Cache-Control','no-store')
    sendJson(res,200,{token,url})
  } catch(error) { handleApiError(res,error) }
}
