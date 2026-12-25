# Prompts Log — End-to-End Frequent Flyer Portal

The sequence of prompts used to guide the build, per the brief's
prompt-traceability requirement.

1. "Read the brief for the Frequent Flyer Portal first. List the exact
   requirements: user stories, edge cases, accessibility, telemetry
   text, design wording and submission fields."
2. "Design the data model before code: members with miles balance, and
   a transactions ledger for earn/redeem. Tier should be calculated
   from balance — Blue, Silver, Gold, Platinum."
3. "Write acceptance checks first: empty list shows exactly
   'No data found', invalid inputs highlighted red, loading indicator
   on async work, redeeming more than the balance is blocked, a member
   with miles cannot be deleted."
4. "Build the API: state, members create/edit/delete, transactions
   earn/redeem with balance and ledger written together. Verify the
   staff Google login token on every request."
5. "Build the interface: members as boarding-pass cards with tier
   progress, earn & redeem form, rewards catalogue, history ledger
   with CSV download, programme summary stats."
6. "Design it like a premium airline product: midnight navy, sky and
   amber, display typography, tasteful animation, plane logo. It must
   not look like the previous project."
7. "Add the exact telemetry log on primary actions, ARIA labels,
   keyboard navigation and XSS sanitization. Zero ESLint warnings."
8. "Write the README usage guide, deploy free, and verify the live
   link and repository open without login before submission."
