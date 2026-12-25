// Express backend for the Frequent Flyer Portal.
// The deployed site serves the same routes through Cloudflare Pages
// Functions backed by a D1 database; this server is for local development
// and shows the API contract.

const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

let members = [
  { id: 'FF-DEMO1', name: 'Aarav Mehta', phone: '9812345670', miles: 48200 },
  { id: 'FF-DEMO2', name: 'Meera Nair', phone: '9812345671', miles: 18750 },
  { id: 'FF-DEMO4', name: 'Sana Khan', phone: '9812345673', miles: 92300 },
]
let transactions = []

function clean(value, max = 120) {
  return String(value || '').replace(/[<>\"'`]/g, '').trim().slice(0, max)
}

function makeId(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 8).toUpperCase()
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Frequent Flyer Portal API', time: new Date().toISOString() })
})

app.get('/api/state', (req, res) => {
  res.json({ members, transactions })
})

app.post('/api/members', (req, res) => {
  const name = clean(req.body.name)
  const miles = Number(req.body.miles || 0)
  if (!name) return res.status(400).json({ message: 'Member name is required.' })
  if (!Number.isFinite(miles) || miles < 0) {
    return res.status(400).json({ message: 'Opening miles cannot be negative.' })
  }
  const member = { id: makeId('FF'), name, phone: clean(req.body.phone, 20), miles: Math.round(miles) }
  members = [member, ...members]
  res.status(201).json(member)
})

app.patch('/api/members/:id', (req, res) => {
  const member = members.find((item) => item.id === req.params.id)
  if (!member) return res.status(404).json({ message: 'Member not found.' })
  if (req.body.name !== undefined) {
    const name = clean(req.body.name)
    if (!name) return res.status(400).json({ message: 'Member name is required.' })
    member.name = name
  }
  if (req.body.phone !== undefined) member.phone = clean(req.body.phone, 20)
  res.json(member)
})

app.delete('/api/members/:id', (req, res) => {
  const member = members.find((item) => item.id === req.params.id)
  if (!member) return res.status(404).json({ message: 'Member not found.' })
  if (member.miles > 0) {
    return res.status(409).json({ message: 'This member still has miles in the account and cannot be deleted.' })
  }
  members = members.filter((item) => item.id !== member.id)
  transactions = transactions.filter((tx) => tx.member_id !== member.id)
  res.json({ deleted: member.id })
})

// Earn or redeem miles, keeping the balance and ledger in step.
app.post('/api/transactions', (req, res) => {
  const member = members.find((item) => item.id === req.body.member_id)
  const kind = req.body.kind === 'redeem' ? 'redeem' : 'earn'
  const miles = Number(req.body.miles)
  if (!member) return res.status(404).json({ message: 'Member not found.' })
  if (!Number.isFinite(miles) || miles < 1) {
    return res.status(400).json({ message: 'Miles must be at least 1.' })
  }
  const amount = Math.round(miles)
  if (kind === 'redeem' && member.miles < amount) {
    return res.status(409).json({ message: 'Not enough miles. Balance is ' + member.miles + ' miles.' })
  }
  const signed = kind === 'redeem' ? -amount : amount
  member.miles += signed
  const tx = {
    id: makeId('TX'),
    member_id: member.id,
    kind,
    route: clean(req.body.route, 60),
    miles: signed,
    note: clean(req.body.note, 80),
    created_at: new Date().toISOString(),
  }
  transactions = [tx, ...transactions]
  res.status(201).json(tx)
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log('Frequent Flyer Portal API running on port ' + PORT)
})
