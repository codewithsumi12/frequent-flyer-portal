# Frequent Flyer Portal

A fullstack frequent-flyer programme portal for airline floor staff.
Staff sign in with Google and manage members, credit flight miles,
redeem rewards and track every mile in a history ledger. Data is stored
in a Cloudflare D1 database behind a serverless API, so it is shared
across devices.

## How to use

1. Open the live site and sign in with Google (staff login). Demo
   members with miles and flight history are loaded the first time.
2. **Members tab** — add a member with an optional phone number and
   opening miles. Each member gets a boarding-pass style card showing
   their tier (Blue, Silver, Gold, Platinum), miles balance and a
   progress bar to the next tier. Search by name, ID or phone, or
   filter by tier. Edit any member, or delete one (a member who still
   has miles cannot be deleted).
3. **Earn & Redeem tab** — credit miles for a flight (route + miles)
   or redeem miles from a member's account. Redeeming more than the
   balance is blocked automatically.
4. **Rewards tab** — pick a member and redeem catalogue rewards such
   as award tickets, lounge access and upgrades.
5. **History tab** — every earn/redeem entry with date, member, route
   and miles, plus a CSV download of the full ledger.

The top summary bar always shows members, miles in accounts, miles
earned, miles redeemed and Platinum member counts.

## Business rules

- Miles cannot be redeemed beyond the member's balance.
- A member with miles in the account cannot be deleted.
- Tier is calculated from the balance: Blue from 0, Silver from
  10,000, Gold from 30,000 and Platinum from 75,000 miles.
- Invalid inputs are highlighted in red with helpful error text.
- Empty lists show "No data found" instead of a blank screen.

## How data is stored

Members and transactions live in a Cloudflare D1 database. The React
frontend (hosted on Vercel) calls the serverless API in `functions/`
(hosted on Cloudflare Pages); every API request is verified with the
staff member's Firebase Google sign-in token before touching the
database. Demo data is seeded automatically on first use. An Express
version of the same API is in `backend/` for local development.

## Tech stack

- React + Vite, plain CSS
- Cloudflare Pages Functions API + D1 database
- Firebase Google staff login (token verified on every API request)
- Express backend in `backend/` mirroring the same API contract
- Frontend deployed on Vercel, API on Cloudflare Pages (both free)

## Run locally

```bash
npm install
npm run dev
```

For the Express backend:

```bash
cd backend
npm install
npm start
```

## Notes

- Inputs are sanitized against XSS before saving.
- Interactive elements have ARIA labels and are keyboard navigable.
- Empty lists show "No data found"; invalid fields are highlighted in
  red with helpful error text; a loading indicator is shown during
  async operations.
- A simulated analytics ping is logged on primary actions:
  `[Analytics] User interacted with End-to-End Frequent Flyer Portal`.
