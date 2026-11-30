# PaisaPlan

PaisaPlan is a high-fidelity personal budgeting demo for students and working adults in Pakistan. The web showcase runs the interactive app inside a simulated phone.

## Run locally

Use Node.js 22.12 or later. The unit test command uses Node's TypeScript support, so use Node.js 22.18 or later for the full checks.

```sh
npm ci
npm run dev -- --port 4173 --strictPort
```

Open [the local preview](http://127.0.0.1:4173/). Choose **Unlock**, then tap **PaisaPlan** to start. The **Add mockup** control opens additional device previews with shared demo data and independent navigation.

## Demo scope

Expenses, budgets, savings goals, reports and preferences use seeded local data and browser storage. Voice entry and phone notifications are simulated. The app has no server or bank integration.

## Verify

```sh
npm run build
npm test
npm run test:browser
node qa/refinement.mjs
```

Run the two browser checks with the preview running and Google Chrome installed. The optional Python artwork scripts require the original source artwork or recording. The app uses the optimized assets included in this repository.
