# MomJourney

Pregnancy and early motherhood companion built with lightweight HTML, CSS, Vanilla JavaScript ES modules, and Supabase (Auth, Postgres, Storage). It supports organization and education; it does not diagnose, interpret clinical measurements, or replace a doctor or pediatrician.

## Technology
- HTML5 + CSS3
- Vanilla JavaScript (ES modules)
- Supabase Auth, PostgreSQL, Row Level Security and private Storage
- No build step or frontend framework required

## Project structure
- `index.html` – application shell
- `css/style.css` – responsive styles
- `js/config.js` – Supabase project URL and publishable/anon key
- `js/db.js` – Supabase client
- `js/util.js` – shared state and date helpers
- `js/data.js` – educational pregnancy content
- `js/main.js` – app boot and navigation
- `js/views/` – authentication, pregnancy dashboard, appointments, records, medicines, wellness, health journal, nutrition, timeline, delivery and newborn modules
- `migration_advanced_features.sql` – additive tables, indexes and owner-only RLS policies for new modules

## Run locally
ES modules need an HTTP server; do not open the page using `file://`.

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Supabase setup
1. Configure the project URL and publishable/anon key in `js/config.js`.
2. Configure allowed redirect URLs in Supabase Authentication settings.
3. Apply the original `schema.sql` and existing migrations from your database setup, if not already applied.
4. Run `migration_advanced_features.sql` in the Supabase SQL Editor to enable Health Journal, Nutrition, Timeline, Hospital Bag, Birth Preferences, Family Tasks and Baby Journey.
5. Confirm RLS and private Storage policies for every existing table and bucket. New tables in the advanced migration have owner-only CRUD policies.

**Important:** The uploaded source bundle did not contain the original `schema.sql`, `migration_wellness.sql` or `migration_partner_access.sql` files referenced by the earlier README. The new migration is additive and assumes the original tables already exist. Keep those original database scripts with your project and apply them before this migration on a fresh Supabase project.

## Feature modules
- Pregnancy profile, due-date calculator, weekly journey and milestones
- Appointments, medical records and doctor-prescribed medicine schedule
- Daily mood, sleep, hydration and activity journal
- Symptom and health-measurement logs, consultation questions
- Meal diary and nutrition education
- Unified timeline of visits, records, journal entries and personal milestones
- Delivery checklist, hospital bag, birth discussion notes and family task list
- Postpartum resources and newborn profile/routine logs
- Partner read-only access (existing sharing scopes), privacy controls and expanded JSON backup

## Safety and privacy
- Medical and newborn information is sensitive. Test RLS using separate user accounts before real use.
- Never put a Supabase service-role key in browser code. The browser should use only the publishable/anon key with RLS.
- Keep medical documents in a private Storage bucket with object-level policies.
- Health metrics and symptoms are records only; the application does not evaluate results or recommend treatment.
- Educational pregnancy and nutrition content should be reviewed by qualified clinicians before publication.
- The JSON backup includes database data, not uploaded report file contents.

## Phase 2 – Advanced health management
Apply `migration_phase2_management.sql` in Supabase SQL Editor after the original schema/migrations and `migration_advanced_features.sql`.

This migration adds appointment status and clinician/contact metadata; medical-record date and description metadata; medicine start/end dates, status, prescriber and notes; and taken/skipped/missed dose outcomes. It also deduplicates legacy medicine log schedule keys before adding a unique index so the application can safely upsert one outcome per medicine/date/time.

The UI adds appointment editing/status changes and a monthly calendar, searchable/filterable medical records, medicine schedule editing/pause/resume/discontinue, taken/skipped/missed dose outcome logging and a 30-day adherence history. Browser appointment reminders can notify up to one hour before a visit; medicine reminders use the scheduled time. The home dashboard now shows upcoming visits, active medicine schedules and recently uploaded records.

**Reminder limitation:** browser notifications are foreground reminders only. They require MomJourney to remain open in a browser and notification permission to be granted. They are not guaranteed when the browser/device is closed. Reliable background push requires a push service and server-side scheduling, which are intentionally not added to this lightweight phase.

**Storage and RLS:** this phase continues using the existing `records` private Storage bucket. Confirm its object policies restrict access to the signed-in owner. The SQL migration adds owner-scoped policies but PostgreSQL permissive policies combine with OR; review any pre-existing broad policies and retain only the explicit partner-sharing rules your product requires. Test with two separate accounts before storing real health data.
