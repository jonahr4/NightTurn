# NightTurn

The app is called NightTurn. The repo, directories, bundle ID (`com.jonahrothman.marginalia`), iCloud container and internal identifiers keep the old name Marginalia on purpose.

A private reading stopwatch for iPhone. Expo and React Native, SQLite on the device.

    npm install
    npm test                 # Jest: reading logic, database, sync, catalogue
    npm run typecheck
    npx expo start --go      # on an iPhone with Expo Go
    npm run preview:app      # the app in a browser, for development only
    npm run export:web       # the public website

| Where | What |
|---|---|
| `app/` | routes only |
| `screens/`, `components/`, `hooks/`, `theme/` | the interface |
| `lib/` | reading logic; `lib/db/` schema, migrations, reads and writes |
| `web/` | the public website |
| `seed/` | first-run library, left out of production builds |

See `TO-MACKY.md` for status, `BUILD-LOG.md` for decisions and `MOBILE-DESIGN.md` for style.
