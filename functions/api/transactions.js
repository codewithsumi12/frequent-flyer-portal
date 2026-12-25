import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json, newId } from './_db.js'

// Earn or redeem miles. The balance update and the ledger entry are
// written together so the account can never drift from its history.
export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const body = await context.request.json().catch(() => ({}))
  const memberId = clean(body.member_id, 40)
  const kind = body.kind === 'redeem' ? 'redeem' : 'earn'
  const route = clean(body.route, 60)
  const note = clean(body.note, 80)
  const miles = Number(body.miles)

  if (!memberId) return json({ message: 'Please select a member.' }, 400)
  if (!Number.isFinite(miles) || miles < 1) {
    return json({ message: 'Miles must be at least 1.' }, 400)
  }
  const amount = Math.round(miles)

  const member = await db.prepare('SELECT * FROM members WHERE id = ?').bind(memberId).first()
  if (!member) return json({ message: 'Member not found.' }, 404)
  if (kind === 'redeem' && member.miles < amount) {
    return json(
      { message: 'Not enough miles. Balance is ' + member.miles.toLocaleString('en-IN') + ' miles.' },
      409,
    )
  }

  const signed = kind === 'redeem' ? -amount : amount
  const id = newId('TX')
  await db.batch([
    db
      .prepare('UPDATE members SET miles = miles + ? WHERE id = ?')
      .bind(signed, memberId),
    db
      .prepare(
        'INSERT INTO transactions (id, member_id, kind, route, miles, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, memberId, kind, route, signed, note, new Date().toISOString()),
  ])
  return json({ id, member_id: memberId, kind, route, miles: signed, note }, 201)
}
