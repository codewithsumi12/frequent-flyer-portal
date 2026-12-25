import { verifyStaff } from '../../_auth.js'
import { clean, ensureTables, json } from '../_db.js'

export async function onRequestPatch(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id
  const body = await context.request.json().catch(() => ({}))

  const member = await db.prepare('SELECT * FROM members WHERE id = ?').bind(id).first()
  if (!member) return json({ message: 'Member not found.' }, 404)

  const name = body.name !== undefined ? clean(body.name) : member.name
  const phone = body.phone !== undefined ? clean(body.phone, 20) : member.phone
  if (!name) return json({ message: 'Member name is required.' }, 400)

  await db
    .prepare('UPDATE members SET name = ?, phone = ? WHERE id = ?')
    .bind(name, phone, id)
    .run()
  return json({ id, name, phone, miles: member.miles })
}

export async function onRequestDelete(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const id = context.params.id

  const member = await db.prepare('SELECT * FROM members WHERE id = ?').bind(id).first()
  if (!member) return json({ message: 'Member not found.' }, 404)
  if (member.miles > 0) {
    return json(
      { message: 'This member still has miles in the account and cannot be deleted.' },
      409,
    )
  }

  await db.prepare('DELETE FROM transactions WHERE member_id = ?').bind(id).run()
  await db.prepare('DELETE FROM members WHERE id = ?').bind(id).run()
  return json({ deleted: id })
}
