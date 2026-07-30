# Ledger — deploy guide

Same overall process as GrowPath and Kindred: Supabase (database), GitHub (code), Vercel (hosting). One extra step this time — promoting yourself and your 4 partners to the right access level after signup.

## STEP 1 — Database

You've likely used your 2 free Supabase project slots already (Growthpath, Kindred). Easiest option: reuse the **same Growthpath Supabase project** again — its tables are named differently (`profiles`, `investors`, `payouts`) so nothing conflicts, other than one thing: **Kindred also has a `profiles` table.** If you're reusing Growthpath's project for both Kindred and Ledger, this will collide. Two ways to handle that:
- **Simplest:** run this schema in the *same* Supabase project as Kindred (since Kindred's `profiles` table can double as Ledger's — just add the `role` and `email` columns to it via a quick `alter table` if they're missing), OR
- **Cleanest:** free up a Supabase project slot by pausing/deleting one you're not actively using (Settings → General → Pause/Delete project), then create a genuinely separate project for Ledger.

Given the sensitivity of this data (real money, real people), I'd lean toward giving Ledger its own project if you can free up a slot. Either way:

1. Left sidebar → **SQL Editor** → **New query**.
2. Paste in `supabase-schema.sql`, click **Run**.
3. Left sidebar → gear icon → **API Keys** → **Legacy anon, service_role API keys** tab → copy the **anon public** key (starts `eyJ...`) and the **Project URL**.

## STEP 2 — GitHub

1. New repository, name it `ledger`.
2. Unzip this download, select **everything inside the folder**, and drag it all into GitHub's upload page in one motion.
3. Commit changes.
4. Double check `src/App.jsx`, `src/main.jsx`, `src/index.css`, `src/supabaseClient.js` landed inside a `src` folder, not loose at the root.

## STEP 3 — Vercel

1. Add New → Project → Import your `ledger` repo.
2. Add the two environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) using the values from Step 1.
3. Deploy.

## STEP 4 — Set up your team's access (important, do this first)

Every new signup automatically becomes role `investor` — that's the safe default so nobody can grant themselves admin access. You have to manually upgrade your own account and your 4 partners':

1. Sign up on the live site with your own email — you'll land on the (empty) investor view since your role defaults to `investor`.
2. Go to Supabase → **Table Editor** → `profiles` table.
3. Find your row (by email), click into the `role` cell, change it from `investor` to `admin`, save.
4. Refresh the live site — you should now see the team/investor-management view.
5. Have each of your 4 partners sign up the same way, then go back into the `profiles` table and set their `role` to `partner` (not `admin` — partners can view but not add/edit).

## STEP 5 — Add your real investors

1. As the admin, click **Add investor**, fill in their name, email, phone, amount invested, monthly payout, and investment date.
2. This automatically generates their 6-month payout schedule (6 monthly returns + 1 principal repayment).
3. When an investor signs up using the **same email** you entered, their account automatically links to their existing record — no extra step needed.

## What's not built yet

Automated email reminders for due payments. That needs a scheduled email service (like Resend or SendGrid) triggered on a timer — a different kind of setup than what we've done so far. Come back once this part is live and we'll build that next.

## A non-technical note

What this app manages — taking money from investors and paying fixed monthly returns before returning principal — can fall under investment/securities regulations depending on how it's structured and who it's offered to. That's a legal question, not a software one, and worth a conversation with a lawyer if you haven't already had one.
