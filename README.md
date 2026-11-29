# Life OS

Carole's personal and business command centre. Notion is the database; this app is the front end.

## How it works
- `app/api/data` reads the Notion databases (goals, milestones, projects, tasks, clients, funds, transactions of the last 6 months, moving-out plan, business ideas, vision board).
- `app/api/action` writes back: tick tasks, add tasks, transactions, clients, projects and ideas, change client and idea status, edit the moving-out plan, save calculator revenue to an idea.
- Progress, EUR amounts, scores and the moving-out results are Notion formulas. The app shows them; it does not recalculate them.
- `public/app.js` is the interface. `middleware.js` puts everything behind one password.
- The Notion token stays on the server. The browser never sees it.

## Environment variables (Vercel → Settings → Environment Variables)
| Name | Value |
|---|---|
| `NOTION_TOKEN` | Secret of the "Life OS" Notion integration |
| `APP_PASSWORD` | The password you sign in with |
| `SESSION_SECRET` | Optional. Any long random text. Changing it signs every device out |

The integration must have access to the **System Databases** page in Notion (••• → Connections → Life OS).

## Kept on the device, not in Notion
Monthly income target, venture profit goal, default USD rate, calculator inputs and light/dark choice.

## Local development
```
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```
