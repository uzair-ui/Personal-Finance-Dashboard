# Hisaab: Personal Finance Dashboard

Hisaab ("account" in Urdu) tracks income, expenses, budgets, savings goals, bills and subscriptions in one place. It is a React single-page app that runs entirely in the browser and starts with six months of realistic demo data in Pakistani rupees.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the address that Vite prints, usually http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build in `dist/` |
| `npm run preview` | Serve the production build |
| `npm run test:unit` | Calculation, rule and storage tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright); builds and serves the app itself |
| `npm test` | Both suites |

Before the first browser test, run `npx playwright install chromium-headless-shell`. If a server is already running on port 4173, the browser tests use it, so rebuild first after a change.

## How the numbers work

| Figure | Formula |
| --- | --- |
| Total balance | all income − all expenses |
| Available balance | total balance − money held in savings goals |
| Monthly savings | the month's income − the month's expenses |
| Remaining budget | total budget − spending in budgeted categories |
| Budget used | spending ÷ budget × 100 (warning from 80%, exceeded above 100%) |
| Goal progress | saved ÷ target × 100 |

- **Savings goals are transfers, not spending.** Adding money to a goal lowers the available balance but not the total.
- **An overall monthly limit** is optional. When a month has one, it is measured against all expenses in that month.
- **Bills are paid once per due date.** Paying creates one linked expense and moves the bill to its next date. Deleting that expense, or undoing the payment, makes the bill unpaid again.
- **Deleting a category** first moves its transactions, budgets and bills to a category you choose.
- **Changing currency** asks whether to convert existing amounts at a rate you enter or only change the symbol.
- Transactions cannot have future dates. Planned payments belong in Bills.

## Structure

```
src/
  components/   common, layout and one folder per feature
  context/      FinanceContext (data and actions), TransactionDialogsContext
  data/         constants, default categories, demo data
  hooks/        useFinance, useForm, usePeriod, useTheme
  pages/        one file per route
  services/     financeCalculations   every total, percentage and series
                financeOperations     every change, as a pure function with its rules
                storageService        load, repair, save
                exportService, transactionQuery, budgetNotices
  styles/       variables, global shell, components, pages
  utils/        dates, currency, validation, icons
tests/
  unit/         Vitest
  e2e/          functional.spec.js, layout.spec.js
```

Pages never add up money themselves. They call `financeCalculations`, so two screens cannot disagree.

### Adding a backend

Only `services/storageService.js` touches LocalStorage. Replace `loadState` and `saveState` with API calls, make `FinanceProvider` wait for the first load, and send each action's payload to the server from `run()` in `FinanceContext.jsx`. The operations can stay as optimistic updates. The server must check the same rules again.

## Known limitations

- Data lives in one browser on one device. Clearing site data deletes it, so download a backup from Settings.
- There is no login or encryption. Anyone using the same browser profile can see the records.
- Exchange rates are typed in by hand; there is no live rate service.
- Reminders appear only while the app is open.
- Date boxes show the browser's own date format. The date format setting applies everywhere else.
- If two tabs change data at the same moment, the last save wins.
- When hosting the build, send unknown paths to `index.html` so that links such as `/budgets` open directly.
