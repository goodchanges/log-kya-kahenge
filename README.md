# Log Kya Kahenge?

Every wedding comes with questions about jobs, marks, marriage and what comes next. Can you get through the family and reach Dadi’s paneer before 10 PM?

This version runs entirely in the browser with written conversations. It needs no account, database, API key or AI service.

## Play

Enter a name or leave it blank for Beta. Sharma Aunty meets you at the entrance.

- Use WASD, arrow keys, or tap or click a spot to walk. The player follows a path around the tables and stage.
- Avoid the sight cones. The washroom hides you while the clock keeps ticking.
- Pick a reply with a click, a tap or keys 1–4. The tactic and battery change appear after your choice. Repeating some tactics costs extra.
- Use **T** for your truth card and **Esc** to close it. **F** fakes a call once during an ordinary conversation. After that, relatives can see 25% farther.
- Watch the Family Group. Every open lie costs 25 battery when you meet Bua ji.
- Reach Dadi with battery left. The clock stops once Bua ji lets you through.

## Run in Windows PowerShell

Use Node.js 24 LTS with npm. For a fresh checkout, run these commands from a parent folder.

```powershell
git clone https://github.com/goodchanges/log-kya-kahenge.git
Set-Location -LiteralPath '.\log-kya-kahenge'
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). Stop the server with Ctrl+C before switching to the production build.

## Test a production build

From the project root, run the following in PowerShell.

```powershell
npm test
npm run build
npm run test:e2e
npm start
```

Playwright starts its own production server on port 3117 and closes it after the tests. It uses Chrome under Windows Program Files when available. Otherwise, install the Playwright browser before running the browser tests.

```powershell
npx playwright install chromium
```

The browser suite checks both losses, a keyboard win, a 375 px touch win, the truth card, replay, gossip, a fake call and the pause when the document is hidden. Playwright controls the clock to test the deadline. The application has no shortcuts for tests.

## Deploy to Vercel

1. Sign in to [Vercel](https://vercel.com/new) with access to the GitHub repository.
2. Import **goodchanges/log-kya-kahenge** and use **main** as the production branch.
3. Leave the root at the repository root and keep the **Next.js** preset and default build settings. Leave environment variables empty.
4. Select **Deploy**, open the generated production URL, and press **Enter the wedding**. Try a reply, check the Family Group and play through to Dadi.

See [Vercel’s GitHub deployment guide](https://vercel.com/docs/git/vercel-for-github) for repository access and automatic deployments.

## Project map

| File | Responsibility |
| --- | --- |
| `lib/rules.ts` | Pure game reducer, settings, time, costs, open lies, gossip and endings |
| `lib/relatives.ts` | Truth card, characters, dialogue, exaggerated retellings and ending lines |
| `lib/hall.ts` | Coordinates, navigation, patrols, visibility and encounters |
| `lib/draw.ts` | Canvas 2D floor, guests, cones and player |
| `app/page.tsx` | Screens, input, animation frames and document visibility |
| `app/Decoration.tsx`, `app/style.css` | Original lettering, decorations and responsive layout |
| `tests/`, `e2e/` | Vitest and Playwright checks |

The reducer supports the full set of tactics. The written version offers joke, deflect, honest and lie in shuffled order. Bua ji always asks a question when battery remains, including when every topic is closed. Only the other four relatives give a free greeting in that case.

`.env.example` lists blank placeholders for later use. Keep local values in the ignored `.env.local`. No variables are read by this version.
