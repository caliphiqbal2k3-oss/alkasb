# AL KASB · الكسب

Khalifa's personal skills and career-readiness app: plan what to learn, track study, build proof for employers, and grow the pomegranate tree to job-ready by September 2027.

- **Live app:** https://caliphiqbal2k3-oss.github.io/alkasb/
- **Plan:** see the AL KASB · Final Plan doc
- **Data:** Supabase project `alkasb` (Mumbai). Run `database/01-setup.sql` once in the SQL Editor.

## How it is built
Plain HTML, CSS and JavaScript, no build step. `js/db.js` keeps a copy of all data on the phone and syncs with Supabase when online. `sw.js` makes the app open offline. Bump the version in `js/config.js`, `sw.js` and `version.json` together for every release, so the in-app Update bar appears.
