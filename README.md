# MomJourney

Pregnancy companion web app. Vanilla JS (ES modules) + Supabase (Auth, Postgres, Storage). It supports mothers; it does not diagnose or replace doctors.

## Structure
    index.html          page shell, loads Supabase + js/main.js
    css/style.css       styles (light and dark)
    js/config.js        Supabase URL + anon key (edit this)
    js/db.js            Supabase client
    js/util.js          shared state, helpers, pregnancy calculator
    js/data.js          trimester, weekly journey, nutrition and postpartum content
    js/main.js          boot, tab navigation
    js/views/           landing, auth, setup, home, profile, appts, records, meds, journal, list, shared, privacy
    schema.sql          tables, RLS, storage bucket and current fields
    migration_wellness.sql additive activity-tracking and record-category migration
    migration_partner_access.sql read-only partner sharing and RLS policies

## Run locally
ES modules need a server, not file://:

    python3 -m http.server 8000     # then open http://localhost:8000

## Deploy to GitHub Pages
1. Put your Supabase URL and anon key in js/config.js.
2. Supabase > Authentication > URL Configuration: add http://localhost:8000 and your Pages URL.
3. Push to GitHub, then Settings > Pages > deploy from main branch (root).

For an existing database, run `migration_wellness.sql` and
`migration_partner_access.sql` in the Supabase SQL Editor before using the latest
app. New databases can use the updated `schema.sql`. Educational pregnancy,
nutrition, and postpartum content is general information and should be reviewed
by a clinician before publication.

Partner access is read-only and granted by the account owner using the partner's
MomJourney account ID. Partners can receive browser medicine reminders only while
the app is open. JSON backups include database records and sharing settings, but
not uploaded report files; download those separately from Reports.
