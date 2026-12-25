import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json, newId } from './_db.js'

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const body = await context.request.json().catch(() => ({}))
  const name = clean(body.name)
  const phone = clean(body.phone, 20)
  const miles = Number(body.miles || 0)

  if (!name) return json({ message: 'Member name is required.' }, 400)
  if (!Number.isFinite(miles) || miles < 0) {
    return json({ message: 'Opening miles cannot be negative.' }, 400)
  }

  const id = newId('FF')
  await context.env.DB.prepare(
    'INSERT INTO members (id, name, phone, miles, created_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, name, phone, Math.round(miles), new Date().toISOString())
    .run()
  return json({ id, name, phone, miles: Math.round(miles) }, 201)
}
