# Prompt Vault v4 (faner, kategorier, flere prompts + søgning)

## Sådan bruges
1) Upload mappen til et GitHub-repo.
2) Åbn i StackBlitz: https://stackblitz.com/github/<brugernavn>/<repo>
3) Kør `npm i` (hvis den spørger) og derefter `npm run dev`.
4) Indsæt dit Google Sheets 'Publish to the web' CSV-link og klik 'Hent faner'.
5) Vælg fane (rigtige navne), vælg kategori (kolonne A), kopier prompts (kolonne B).

## PWA
Manifest + service worker giver offline-fallback og installation på mobil.
