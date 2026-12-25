import { useCallback, useEffect, useMemo, useState } from 'react'
import { auth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from './firebase.js'

const API_BASE = window.location.hostname.endsWith('vercel.app')
  ? 'https://frequent-flyer-portal.pages.dev'
  : ''

const TIERS = [
  { name: 'Blue', min: 0, next: 10000 },
  { name: 'Silver', min: 10000, next: 30000 },
  { name: 'Gold', min: 30000, next: 75000 },
  { name: 'Platinum', min: 75000, next: null },
]

const REWARDS = [
  { id: 'R1', title: 'Domestic Award Ticket', detail: 'One-way economy on any domestic route', miles: 15000 },
  { id: 'R2', title: 'Extra Baggage 10 kg', detail: 'Add 10 kg checked baggage to a booking', miles: 6000 },
  { id: 'R3', title: 'Lounge Access Pass', detail: 'One visit to a partner airport lounge', miles: 9000 },
  { id: 'R4', title: 'Business Class Upgrade', detail: 'Upgrade one domestic sector to business', miles: 28000 },
  { id: 'R5', title: 'International Award Ticket', detail: 'One-way economy to a short-haul international city', miles: 45000 },
  { id: 'R6', title: 'Priority Boarding + Seat', detail: 'Front-row seat with priority boarding', miles: 3500 },
]

function tierFor(miles) {
  let current = TIERS[0]
  for (const tier of TIERS) {
    if (miles >= tier.min) current = tier
  }
  return current
}

function fmt(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

function cleanInput(value) {
  return String(value || '').replace(/[<>"'`]/g, '')
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [members, setMembers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('members')
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState('All')
  const [editing, setEditing] = useState(null)
  const [memberForm, setMemberForm] = useState({ name: '', phone: '', miles: '0' })
  const [txForm, setTxForm] = useState({ member_id: '', kind: 'earn', route: '', miles: '', note: '' })
  const [rewardMember, setRewardMember] = useState('')
  const [errors, setErrors] = useState({})

  useEffect(() => {
    const stop = onAuthStateChanged(auth, (current) => {
      setUser(current)
      setAuthReady(true)
    })
    return stop
  }, [])

  const api = useCallback(async (path, options = {}) => {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : ''
    const res = await fetch(API_BASE + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
        ...(options.headers || {}),
      },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'Something went wrong. Please try again.')
    return data
  }, [])

  const loadState = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api('/api/state')
      setMembers(data.members || [])
      setTransactions(data.transactions || [])
    } catch (err) {
      setToast(err.message)
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    if (user) loadState()
  }, [user, loadState])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 3600)
    return () => clearTimeout(timer)
  }, [toast])

  function track() {
    console.log('[Analytics] User interacted with End-to-End Frequent Flyer Portal')
  }

  async function run(action, successMessage) {
    setLoading(true)
    try {
      await action()
      track()
      await loadState()
      setToast(successMessage)
      return true
    } catch (err) {
      setToast(err.message)
      return false
    } finally {
      setLoading(false)
    }
  }

  const stats = useMemo(() => {
    const totalMiles = members.reduce((sum, m) => sum + Number(m.miles || 0), 0)
    const earned = transactions
      .filter((t) => t.kind === 'earn')
      .reduce((sum, t) => sum + Number(t.miles || 0), 0)
    const redeemed = transactions
      .filter((t) => t.kind === 'redeem')
      .reduce((sum, t) => sum + Math.abs(Number(t.miles || 0)), 0)
    const platinum = members.filter((m) => tierFor(m.miles).name === 'Platinum').length
    return { members: members.length, totalMiles, earned, redeemed, platinum }
  }, [members, transactions])

  const visibleMembers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return members.filter((member) => {
      const matchesSearch =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.id.toLowerCase().includes(query) ||
        String(member.phone || '').includes(query)
      const matchesTier = tierFilter === 'All' || tierFor(member.miles).name === tierFilter
      return matchesSearch && matchesTier
    })
  }, [members, search, tierFilter])

  function memberName(id) {
    const member = members.find((m) => m.id === id)
    return member ? member.name : id
  }

  async function submitMember(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!memberForm.name.trim()) nextErrors.name = 'Member name is required.'
    if (!editing && (Number(memberForm.miles) < 0 || memberForm.miles === '')) {
      nextErrors.miles = 'Opening miles cannot be negative.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const payload = {
      name: cleanInput(memberForm.name).trim(),
      phone: cleanInput(memberForm.phone).trim(),
      miles: Number(memberForm.miles || 0),
    }
    const ok = await run(
      () =>
        editing
          ? api('/api/members/' + editing, { method: 'PATCH', body: JSON.stringify(payload) })
          : api('/api/members', { method: 'POST', body: JSON.stringify(payload) }),
      editing ? 'Member updated.' : 'Welcome aboard — member added.',
    )
    if (ok) {
      setMemberForm({ name: '', phone: '', miles: '0' })
      setEditing(null)
    }
  }

  function startEdit(member) {
    setEditing(member.id)
    setMemberForm({ name: member.name, phone: member.phone || '', miles: String(member.miles) })
    setErrors({})
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteMember(member) {
    if (!window.confirm('Delete member ' + member.name + '?')) return
    await run(
      () => api('/api/members/' + member.id, { method: 'DELETE' }),
      'Member deleted.',
    )
  }

  async function submitTransaction(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!txForm.member_id) nextErrors.txMember = 'Please select a member.'
    if (!txForm.miles || Number(txForm.miles) < 1) nextErrors.txMiles = 'Miles must be at least 1.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const payload = {
      member_id: txForm.member_id,
      kind: txForm.kind,
      route: cleanInput(txForm.route).trim(),
      miles: Number(txForm.miles),
      note: cleanInput(txForm.note).trim(),
    }
    const ok = await run(
      () => api('/api/transactions', { method: 'POST', body: JSON.stringify(payload) }),
      txForm.kind === 'earn' ? 'Miles credited. Happy flying!' : 'Miles redeemed successfully.',
    )
    if (ok) setTxForm({ member_id: '', kind: 'earn', route: '', miles: '', note: '' })
  }

  async function redeemReward(reward) {
    if (!rewardMember) {
      setToast('Please select a member first.')
      return
    }
    const ok = await run(
      () =>
        api('/api/transactions', {
          method: 'POST',
          body: JSON.stringify({
            member_id: rewardMember,
            kind: 'redeem',
            route: reward.title,
            miles: reward.miles,
            note: 'Reward redemption',
          }),
        }),
      reward.title + ' redeemed for ' + memberName(rewardMember) + '.',
    )
    if (ok) setTab('history')
  }

  function exportCsv() {
    const rows = [
      ['Date', 'Member', 'Type', 'Route / Reward', 'Miles', 'Note'],
      ...transactions.map((t) => [
        new Date(t.created_at).toLocaleString('en-IN'),
        memberName(t.member_id),
        t.kind,
        t.route || '',
        t.miles,
        t.note || '',
      ]),
    ]
    const csv = rows.map((row) => row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'frequent-flyer-history.csv'
    link.click()
    URL.revokeObjectURL(url)
    track()
  }

  if (!authReady) {
    return (
      <div className="center-page">
        <div className="spinner" role="status" aria-label="Loading" />
        <p>Preparing your boarding pass...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="center-page">
        <div className="login-card">
          <div className="login-mark" aria-hidden="true">
            <svg width="38" height="38" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 15.5v-2l-8.5-5V3.2a1.2 1.2 0 0 0-2.4 0v5.3l-8.5 5v2l8.5-2.6v5l-2.3 1.7v1.5l3.5-1 3.5 1v-1.5L13 17.9v-5l8.5 2.6z" fill="#0b1e3a" /></svg>
          </div>
          <h1>Frequent Flyer Portal</h1>
          <img src="https://images.unsplash.com/photo-1474302770737-173ee21bab63?w=900&q=80" alt="Airplane taking off" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 14, marginBottom: 18, filter: 'grayscale(35%)' }} />
          <p className="muted">Every mile counts. Sign in to manage members, credit flight miles and redeem rewards in seconds.</p>
          <button
            type="button"
            className="primary"
            onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(() => setToast('Sign-in failed. Please try again.'))}
          >
            Sign in with Google
          </button>
          {toast && <p className="form-error" role="alert">{toast}</p>}
        </div>
      </div>
    )
  }

  const tabs = [
    ['members', 'Members'],
    ['miles', 'Earn & Redeem'],
    ['rewards', 'Rewards'],
    ['history', 'History'],
  ]

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 15.5v-2l-8.5-5V3.2a1.2 1.2 0 0 0-2.4 0v5.3l-8.5 5v2l8.5-2.6v5l-2.3 1.7v1.5l3.5-1 3.5 1v-1.5L13 17.9v-5l8.5 2.6z" fill="#0b1e3a" /></svg>
            </span>
            <div>
              <strong>Frequent Flyer Portal</strong>
              <span>Fly more. Earn faster. Redeem smarter.</span>
            </div>
          </div>
          <div className="topbar-user">
            <span>{user.email}</span>
            <button type="button" className="ghost" onClick={() => signOut(auth)}>Logout</button>
          </div>
        </div>
      </header>

      <section className="hero" aria-label="About the programme">
        <div className="hero-text">
          <span className="eyebrow">Loyalty Programme</span>
          <h2>Turn every journey into your next one</h2>
          <p>
            Members earn miles on every flight and redeem them for award tickets,
            lounge access, upgrades and extra baggage. Floor staff manage the
            whole programme from this portal — no paper, no spreadsheets.
          </p>
          <div className="hero-points">
            <div><strong>4 tiers</strong><span>Blue to Platinum</span></div>
            <div><strong>Instant</strong><span>Miles credit</span></div>
            <div><strong>6 rewards</strong><span>In catalogue</span></div>
          </div>
        </div>
        <div className="hero-img">
          <img
            src="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=1400&q=80"
            alt="Airplane wing above the clouds at sunset"
            loading="lazy"
          />
        </div>
      </section>

      <section className="stats-bar" aria-label="Programme summary">
        <div><strong>{fmt(stats.members)}</strong><span>Members</span></div>
        <div><strong>{fmt(stats.totalMiles)}</strong><span>Miles in Accounts</span></div>
        <div><strong>{fmt(stats.earned)}</strong><span>Miles Earned</span></div>
        <div><strong>{fmt(stats.redeemed)}</strong><span>Miles Redeemed</span></div>
        <div><strong>{fmt(stats.platinum)}</strong><span>Platinum Members</span></div>
      </section>

      <nav className="tabs" aria-label="Sections">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'tab active' : 'tab'}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 'members' && (
          <>
            <section className="panel" aria-labelledby="member-form-heading">
              <h2 id="member-form-heading">{editing ? 'Edit Member' : 'Add a Member'}</h2>
              <form className="form-grid" onSubmit={submitMember} noValidate>
                <label>
                  Full name
                  <input
                    value={memberForm.name}
                    onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                    className={errors.name ? 'invalid' : ''}
                    placeholder="e.g. Aarav Mehta"
                    aria-label="Member full name"
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </label>
                <label>
                  Phone
                  <input
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                    placeholder="Optional"
                    aria-label="Member phone"
                  />
                </label>
                {!editing && (
                  <label>
                    Opening miles
                    <input
                      type="number"
                      min="0"
                      value={memberForm.miles}
                      onChange={(e) => setMemberForm({ ...memberForm, miles: e.target.value })}
                      className={errors.miles ? 'invalid' : ''}
                      aria-label="Opening miles"
                    />
                    {errors.miles && <span className="field-error">{errors.miles}</span>}
                  </label>
                )}
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={loading}>
                    {loading ? 'Please wait...' : editing ? 'Save Changes' : 'Add Member'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => {
                        setEditing(null)
                        setMemberForm({ name: '', phone: '', miles: '0' })
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="panel" aria-labelledby="members-heading">
              <div className="panel-head">
                <h2 id="members-heading">Member Directory</h2>
                <div className="filters">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, ID or phone"
                    aria-label="Search members"
                  />
                  <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} aria-label="Filter by tier">
                    <option>All</option>
                    {TIERS.map((tier) => (
                      <option key={tier.name}>{tier.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {loading && members.length === 0 ? (
                <div className="loading-box">
                  <div className="spinner" role="status" aria-label="Loading members" />
                  <p>Loading members...</p>
                </div>
              ) : visibleMembers.length === 0 ? (
                <div className="empty">
                  <p>No data found</p>
                  <span>Try a different search, or add the first member above.</span>
                </div>
              ) : (
                <ul className="member-grid">
                  {visibleMembers.map((member) => {
                    const tier = tierFor(member.miles)
                    const progress = tier.next
                      ? Math.min(100, Math.round(((member.miles - tier.min) / (tier.next - tier.min)) * 100))
                      : 100
                    return (
                      <li key={member.id} className={'pass tier-' + tier.name.toLowerCase()}>
                        <div className="pass-top">
                          <div>
                            <strong>{member.name}</strong>
                            <span>{member.id}{member.phone ? ' · ' + member.phone : ''}</span>
                          </div>
                          <span className="tier-badge">{tier.name}</span>
                        </div>
                        <div className="pass-miles">
                          <strong>{fmt(member.miles)}</strong>
                          <span>miles</span>
                        </div>
                        <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100" aria-label={'Progress to next tier for ' + member.name}>
                          <div style={{ width: progress + '%' }} />
                        </div>
                        <p className="pass-note">
                          {tier.next
                            ? fmt(tier.next - member.miles) + ' miles to ' + TIERS[TIERS.indexOf(tier) + 1].name
                            : 'Top tier reached — enjoy every perk'}
                        </p>
                        <div className="row-actions">
                          <button type="button" className="small" onClick={() => startEdit(member)}>Edit</button>
                          <button type="button" className="small danger" onClick={() => deleteMember(member)}>Delete</button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === 'miles' && (
          <section className="panel" aria-labelledby="miles-heading">
            <h2 id="miles-heading">Earn or Redeem Miles</h2>
            <form className="form-grid" onSubmit={submitTransaction} noValidate>
              <label>
                Member
                <select
                  value={txForm.member_id}
                  onChange={(e) => setTxForm({ ...txForm, member_id: e.target.value })}
                  className={errors.txMember ? 'invalid' : ''}
                  aria-label="Select member"
                >
                  <option value="">Select member</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} — {fmt(member.miles)} miles
                    </option>
                  ))}
                </select>
                {errors.txMember && <span className="field-error">{errors.txMember}</span>}
              </label>
              <label>
                Type
                <select
                  value={txForm.kind}
                  onChange={(e) => setTxForm({ ...txForm, kind: e.target.value })}
                  aria-label="Transaction type"
                >
                  <option value="earn">Earn miles</option>
                  <option value="redeem">Redeem miles</option>
                </select>
              </label>
              <label>
                Route
                <input
                  value={txForm.route}
                  onChange={(e) => setTxForm({ ...txForm, route: e.target.value })}
                  placeholder="e.g. DEL to BOM"
                  aria-label="Flight route"
                />
              </label>
              <label>
                Miles
                <input
                  type="number"
                  min="1"
                  value={txForm.miles}
                  onChange={(e) => setTxForm({ ...txForm, miles: e.target.value })}
                  className={errors.txMiles ? 'invalid' : ''}
                  placeholder="e.g. 1400"
                  aria-label="Miles amount"
                />
                {errors.txMiles && <span className="field-error">{errors.txMiles}</span>}
              </label>
              <label>
                Note
                <input
                  value={txForm.note}
                  onChange={(e) => setTxForm({ ...txForm, note: e.target.value })}
                  placeholder="Flight number or reason"
                  aria-label="Transaction note"
                />
              </label>
              <div className="form-actions">
                <button type="submit" className="primary" disabled={loading}>
                  {loading ? 'Please wait...' : txForm.kind === 'earn' ? 'Credit Miles' : 'Redeem Miles'}
                </button>
              </div>
            </form>
            <p className="muted">
              Redeeming more miles than the member's balance is blocked automatically, and every
              entry is written to the history ledger.
            </p>
          </section>
        )}

        {tab === 'rewards' && (
          <section className="panel" aria-labelledby="rewards-heading">
            <div className="panel-head">
              <h2 id="rewards-heading">Rewards Catalogue</h2>
              <div className="filters">
                <select
                  value={rewardMember}
                  onChange={(e) => setRewardMember(e.target.value)}
                  aria-label="Select member for redemption"
                >
                  <option value="">Select member</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} — {fmt(member.miles)} miles
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <ul className="reward-grid">
              {REWARDS.map((reward) => (
                <li key={reward.id} className="reward-card">
                  <strong>{reward.title}</strong>
                  <span>{reward.detail}</span>
                  <div className="reward-foot">
                    <span className="reward-miles">{fmt(reward.miles)} miles</span>
                    <button type="button" className="small" disabled={loading} onClick={() => redeemReward(reward)}>
                      Redeem
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === 'history' && (
          <section className="panel" aria-labelledby="history-heading">
            <div className="panel-head">
              <h2 id="history-heading">Miles History</h2>
              <button type="button" className="ghost" onClick={exportCsv} disabled={transactions.length === 0}>
                Download CSV
              </button>
            </div>
            {loading && transactions.length === 0 ? (
              <div className="loading-box">
                <div className="spinner" role="status" aria-label="Loading history" />
                <p>Loading history...</p>
              </div>
            ) : transactions.length === 0 ? (
              <div className="empty">
                <p>No data found</p>
                <span>Credit the first flight miles from the Earn &amp; Redeem tab.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Member</th>
                      <th>Route / Reward</th>
                      <th>Note</th>
                      <th>Miles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{new Date(tx.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td><strong>{memberName(tx.member_id)}</strong><span className="sub">{tx.member_id}</span></td>
                        <td>{tx.route || '—'}</td>
                        <td>{tx.note || '—'}</td>
                        <td>
                          <span className={tx.kind === 'earn' ? 'pill ok' : 'pill out'}>
                            {tx.miles > 0 ? '+' : ''}{fmt(tx.miles)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <p><strong>Frequent Flyer Portal</strong> · Built by Suman Kumar Paswan · Software Trainee @ Prodesk IT</p>
      </footer>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
