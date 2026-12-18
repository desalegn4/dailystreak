import { randomUUID } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

const validId = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '')
const makeInviteCode = () => randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST', 'DELETE'])) return
  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT g.id, g.name, g.topic, g.icon, g.visibility,
          CASE WHEN g.visibility = 'private' AND g.created_by = ${user.id}::uuid THEN g.invite_code ELSE NULL END AS "inviteCode",
          COUNT(m.user_id)::integer AS members,
          BOOL_OR(m.user_id = ${user.id}::uuid) AS joined,
          (g.created_by = ${user.id}::uuid) AS "createdByMe",
          COALESCE((
            SELECT jsonb_agg(jsonb_build_object('name', member.name, 'username', member.username, 'avatarUrl', member.avatar_url))
            FROM (
              SELECT u.id, u.name, u.username, u.avatar_url
              FROM group_memberships gm
              JOIN app_users u ON u.id = gm.user_id
              WHERE gm.group_id = g.id
                AND (u.profile_visibility = 'public' OR u.id = ${user.id}::uuid
                  OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id}::uuid AND f.followed_id = u.id))
                AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                  (b.blocker_id = ${user.id}::uuid AND b.blocked_id = u.id) OR
                  (b.blocker_id = u.id AND b.blocked_id = ${user.id}::uuid))
              ORDER BY gm.joined_at ASC LIMIT 10
            ) member
          ), '[]'::jsonb) AS people
        FROM habit_groups g
        LEFT JOIN group_memberships m ON m.group_id = g.id
        WHERE g.visibility = 'public'
          OR EXISTS (SELECT 1 FROM group_memberships mine WHERE mine.group_id = g.id AND mine.user_id = ${user.id}::uuid)
        GROUP BY g.id
        ORDER BY (g.created_by = ${user.id}::uuid) DESC, g.created_at DESC
        LIMIT 100
      `
      sendJson(res, 200, { groups: rows.map(row => ({
        ...row, members: Number(row.members), joined: Boolean(row.joined),
        createdByMe: Boolean(row.createdByMe), people: Array.isArray(row.people) ? row.people : [],
      })) })
      return
    }

    assertSameOrigin(req)
    const body = await readJson(req)
    const groupId = typeof body.groupId === 'string' ? body.groupId : ''

    if (req.method === 'POST' && !groupId && typeof body.inviteCode === 'string') {
      const code = body.inviteCode.trim().toUpperCase()
      if (!/^[A-Z0-9]{8}$/.test(code)) throw new ApiError(400, 'Enter a valid 8-character invitation code.')
      const [group] = await sql`SELECT id FROM habit_groups WHERE visibility = 'private' AND invite_code = ${code}`
      if (!group) throw new ApiError(404, 'That invitation code is not valid.')
      const [membership] = await sql`SELECT 1 FROM group_memberships WHERE group_id = ${group.id} AND user_id = ${user.id}::uuid`
      if (membership) { sendJson(res, 200, { joined: true, groupId: group.id }); return }
      await sql`SELECT id FROM habit_groups WHERE id = ${group.id}::uuid FOR UPDATE`
      const [count] = await sql`SELECT COUNT(*)::integer AS members FROM group_memberships WHERE group_id = ${group.id}::uuid`
      if (Number(count.members) >= 10) throw new ApiError(409, 'This study group is full (10 members).')
      await sql`INSERT INTO group_memberships (group_id, user_id, role) VALUES (${group.id}::uuid, ${user.id}::uuid, 'member') ON CONFLICT DO NOTHING`
      sendJson(res, 200, { joined: true, groupId: group.id })
      return
    }

    if (req.method === 'POST' && !groupId) {
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      const topic = typeof body.topic === 'string' ? body.topic.trim() : ''
      const visibility = body.visibility === 'private' ? 'private' : 'public'
      if (name.length < 2 || name.length > 36) throw new ApiError(400, 'Group name must be between 2 and 36 characters.')
      if (topic.length > 60) throw new ApiError(400, 'Group description must be 60 characters or fewer.')
      const id = randomUUID()
      const inviteCode = visibility === 'private' ? makeInviteCode() : null
      const [created] = await sql`
        WITH new_group AS (
          INSERT INTO habit_groups (id, created_by, name, topic, visibility, invite_code)
          VALUES (${id}::uuid, ${user.id}::uuid, ${name}, ${topic || 'Study together'}, ${visibility}, ${inviteCode})
          RETURNING id, name, topic, icon, visibility, invite_code
        ), owner_membership AS (
          INSERT INTO group_memberships (group_id, user_id, role)
          SELECT id, ${user.id}::uuid, 'owner' FROM new_group RETURNING group_id
        )
        SELECT g.id, g.name, g.topic, g.icon, g.visibility, g.invite_code AS "inviteCode",
          1::integer AS members, true AS joined, true AS "createdByMe",
          jsonb_build_array(jsonb_build_object('name', ${user.name}::text, 'username', ${user.username || ''}::text, 'avatarUrl', ${user.avatarUrl || null}::text)) AS people
        FROM new_group g JOIN owner_membership m ON m.group_id = g.id
      `
      sendJson(res, 201, { group: { ...created, members: 1, joined: true, createdByMe: true, people: created.people || [] } })
      return
    }

    if (!validId(groupId)) throw new ApiError(400, 'Group id is invalid.')

    if (req.method === 'POST') {
      const [exists] = await sql`SELECT id FROM habit_groups WHERE id = ${groupId}::uuid AND visibility = 'public'`
      if (!exists) throw new ApiError(404, 'This public group is no longer available.')
      const [membership] = await sql`SELECT 1 FROM group_memberships WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid`
      if (membership) { sendJson(res, 200, { joined: true, groupId }); return }
      await sql`SELECT id FROM habit_groups WHERE id = ${groupId}::uuid FOR UPDATE`
      const [count] = await sql`SELECT COUNT(*)::integer AS members FROM group_memberships WHERE group_id = ${groupId}::uuid`
      if (Number(count.members) >= 10) throw new ApiError(409, 'This study group is full (10 members).')
      await sql`INSERT INTO group_memberships (group_id, user_id, role) VALUES (${groupId}::uuid, ${user.id}::uuid, 'member') ON CONFLICT DO NOTHING`
      sendJson(res, 200, { joined: true, groupId })
      return
    }

    const [membership] = await sql`SELECT role FROM group_memberships WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid`
    if (!membership) throw new ApiError(404, 'You are not a member of this group.')
    if (membership.role === 'owner') {
      const [count] = await sql`SELECT COUNT(*)::integer AS members FROM group_memberships WHERE group_id = ${groupId}::uuid`
      if (Number(count.members) > 1) {
        const [nextOwner] = await sql`
          UPDATE group_memberships SET role = 'owner'
          WHERE group_id = ${groupId}::uuid AND user_id = (
            SELECT user_id FROM group_memberships WHERE group_id = ${groupId}::uuid AND user_id <> ${user.id}::uuid
            ORDER BY joined_at ASC LIMIT 1
          ) RETURNING user_id
        `
        if (nextOwner) await sql`UPDATE habit_groups SET created_by = ${nextOwner.user_id} WHERE id = ${groupId}::uuid`
        await sql`DELETE FROM group_memberships WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid`
      } else {
        await sql`DELETE FROM habit_groups WHERE id = ${groupId}::uuid AND created_by = ${user.id}::uuid`
      }
    } else {
      await sql`DELETE FROM group_memberships WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid`
    }
    sendJson(res, 200, { joined: false, groupId })
  } catch (error) {
    if (error.code === '23514') {
      sendJson(res, 409, { error: 'This study group is full (10 members).' })
      return
    }
    if (error.code === '42P01' || error.code === '42703') {
      sendJson(res, 503, { error: 'Study groups are being updated. Please try again after the database migration is applied.' })
      return
    }
    handleApiError(res, error)
  }
}
