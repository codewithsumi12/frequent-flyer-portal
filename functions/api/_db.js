// Shared helpers for the frequent flyer API.

export async function ensureTables(db) {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        miles INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        member_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        route TEXT NOT NULL DEFAULT '',
        miles INTEGER NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
    ),
  ])

  const count = await db.prepare('SELECT COUNT(*) AS total FROM members').first()
  if (count && count.total === 0) {
    const now = new Date().toISOString()
    const demoMembers = [
      ['FF-DEMO1', 'Aarav Mehta', '9812345670', 48200],
      ['FF-DEMO2', 'Meera Nair', '9812345671', 18750],
      ['FF-DEMO3', 'Rohan Singh', '9812345672', 6400],
      ['FF-DEMO4', 'Sana Khan', '9812345673', 92300],
    ]
    const demoTx = [
      ['TX-DEMO1', 'FF-DEMO1', 'earn', 'DEL to BOM', 1400, 'Flight AI-864'],
      ['TX-DEMO2', 'FF-DEMO1', 'earn', 'BOM to BLR', 980, 'Flight AI-639'],
      ['TX-DEMO3', 'FF-DEMO2', 'earn', 'DEL to HYD', 1250, 'Flight 6E-512'],
      ['TX-DEMO4', 'FF-DEMO4', 'redeem', 'DEL to DXB', -25000, 'Award ticket'],
      ['TX-DEMO5', 'FF-DEMO3', 'earn', 'PAT to DEL', 850, 'Flight 6E-204'],
      ['TX-DEMO6', 'FF-DEMO4', 'earn', 'DXB to DEL', 3200, 'Flight EK-512'],
    ]
    await db.batch([
      ...demoMembers.map(([id, name, phone, miles]) =>
        db
          .prepare('INSERT INTO members (id, name, phone, miles, created_at) VALUES (?, ?, ?, ?, ?)')
          .bind(id, name, phone, miles, now),
      ),
      ...demoTx.map(([id, memberId, kind, route, miles, note]) =>
        db
          .prepare(
            'INSERT INTO transactions (id, member_id, kind, route, miles, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(id, memberId, kind, route, miles, note, now),
      ),
    ])
  }
}

export function clean(value, max = 120) {
  return String(value || '')
    .replace(/[<>"'`]/g, '')
    .trim()
    .slice(0, max)
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    },
  })
}

export function newId(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 8).toUpperCase()
}
