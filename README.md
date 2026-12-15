# Life OS

Carole's personal and business command centre. Notion is the database; this app is the front end.

## How it works
- `app/api/data` reads the Notion databases (goals, milestones, projects, tasks, clients, funds, transactions of the last 6 months, moving-out plan, businesses, business ideas, bucket list, vision board).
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

## Businesses and ideas
Tasks, projects, goals, milestones and transactions each have a **Business** and a **Business Idea** link. Business & Ideas shows every business that is Active or in Validation, and every idea that is Testing or Pursuing, with what is linked to it. A milestone with a **Revenue Target (EUR)** is a revenue milestone: *Monthly revenue* compares this month's linked income, *Total revenue* compares all linked income (the Revenue roll-up in Notion).

## Money goals
Give a goal a **Money target (EUR)** to track profit towards it. Progress is income minus costs between the goal's start date (or 90 days before its target date) and its target date, so a project that only cost money pulls the number below zero. **What counts towards it** is either all business money or only work linked to the goal (its milestones, their projects, businesses, ideas and clients). **Manual correction** adds or removes an amount by hand and can be negative. The goal card shows time left, whether you are ahead of or behind pace, and how much you need per day; this is recalculated every day. Transactions have a **Project** field so costs and income can be tied to a project. A milestone measured as **Net profit** uses the same numbers. Under the goals there are project ideas, and each can be saved to Business Ideas.

## Hourly rate after fees
On a client, set **Platform fee (%)** (10 for Upwork) and **VAT on the platform fee (%)** (23 in Portugal). The app then works out what you keep per hour: rate × (1 − fee × (1 + VAT)) × Rate to EUR. For $15/h at 0.92 that is €12.10/h. It uses this for the billable hours you need and for expected monthly income. It also shows what your logged payments work out at per hour, so wrong hours on an entry stand out.

## Client tasks
Tasks have a **Client** field. On the Freelance page each client card lists its tasks, with an **Add task** button that fills in the client and the Freelance Career life area. You can also pick the client in any task form.

## Time log
The **Time Log** Notion database records hours by category: client work, business projects, Life OS, Claude skills, learning, admin or other, optionally with a client and a project. On the Overview, **Log time** (quick actions) or the category buttons on the **Time this week** card open a short form with today and 1 hour filled in. The card shows hours this week, compared with last week, plus this month, a day-by-day bar and the split by category. The app loads the last three months.

**Timer:** tap a category on the card to start a timer; Stop logs the hours. A running timer is a Time Log entry with a start and no end, so it keeps running after closing the app and shows on any device. While it runs, a clock with a Stop button sits in the top bar on every page. Starting another category stops the current timer first. Discard deletes it. **Recent entries** at the bottom of the card lists the last eight; tap one to change the hours, category, date or client, or to delete it. Client cards on the Freelance page show hours logged for that client this week and this month, roughly what that earned, and a running timer.

## Appointments
Meetings and appointments live in the Notion database "Appointments" (under System Databases). Each one has a start time, an optional end time, Personal or Business, a kind, who it is with, where, a call link, and an optional link to a business or idea. They are separate from tasks. The Overview shows the next two weeks, Personal Life shows personal ones, and Business & Ideas shows business meetings. The assistant reads out today's appointments with their times in the morning briefing.

## Assistant hologram and voice
The Overview assistant reads out a greeting with your tasks and deadlines. It speaks with the browser's built-in voice, choosing a British female voice where the device has one (Microsoft Sonia or Libby in Edge, Google UK English Female in Chrome, Serena or Kate on Apple devices). Browsers only allow speech after a tap or click, so the morning greeting plays on your first tap of the day. The hologram image is `public/hologram.png`: a portrait on a black background works best. Without it, the orb shows instead.

## Kept on the device, not in Notion
Monthly income target, venture profit goal, default USD rate, calculator inputs, morning voice on or off and light/dark choice.

## Local development
```
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

## House chores

The Overview and Personal Life pages have a **Chores today** card. Tap a chore tile each time you do it (dishwasher, set the table, kitchen, toilet, living room, stairs, laundry); the badge shows how many times today, and the small − undoes one. Taps are batched and saved to the **Chores Log** database in Notion (one row per chore per day, with a Count). Personal Life also shows the week as a grid; tap a filled day to add minutes or notes. Use **+ Other** for anything not on the list. To add a new chore type, add an option to the Chore select in Notion and to `CHORES` in `public/app.js` and `lib/schema.js`.
