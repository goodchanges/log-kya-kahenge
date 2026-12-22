# Log Kya Kahenge?

Every wedding comes with questions about jobs, marks, marriage and what comes next. Can you get through the family and reach Dadi’s paneer before 10 PM?

Type a reply in English or Hinglish. The relative answers in English and remembers earlier claims. The browser applies all game rules. When AI is unavailable, the game switches to four written replies for that conversation.

## Play

Enter a name or leave it blank for Beta. Sharma Aunty meets you at the entrance at 8:30 PM. Food opens at 9:15 PM and closes at 10 PM. An early visit to Bua ji costs nothing. Each completed ordinary conversation advances the clock by 10 minutes, and 3 seconds of walking advance it by one minute.

- Use WASD, arrow keys, or tap or click a spot to walk. The player follows a path around the tables and stage.
- Avoid the sight cones. The washroom hides you while the clock keeps ticking. After 15 seconds someone knocks and you step outside. The washroom then needs 10 seconds before you can go back in.
- Press Enter or select Send. In backup mode, pick a reply with a click, a tap or keys 1–4. The tactic and battery change appear after your choice. Repeating some tactics costs extra.
- At the end of the conversation you have 3 seconds to read the last line, the battery change and the new rumour together. The hall and clock pause. Press **Enter** or choose **Continue** to resume early.
- A playful dodge is a joke even when it is literally true. A polite refusal closes the topic at the normal honest cost. An honest admission clears lies on the current topic and any single earlier lie it directly contradicts. A typed reply needs an explicit `admitsTruth` flag from the model. A missing flag leaves the lies open. Coming clean costs 15 battery once.
- Use **T** for your truth card and **Esc** to close it. Opening a dialog pauses the whole hall. **F** fakes a call once during an ordinary conversation. After that, relatives can see 25% farther.
- The next relative you meet, including Bua ji, picks up the most recent Family Group story if its topic is still open. Every open lie costs 25 battery when you meet Bua ji.
- After 3 safe seconds, the nearest relative you haven’t met comes looking unless you finished with an honest answer. Watch for **!** and keep moving. The search ends after 12 seconds or when you hide in the washroom.
- The Sharma Parivar chat shows who passed on each rumour. On a phone, tap the latest message to open the conversation history. Walking and the clock pause while it is open.
- Reach Dadi with battery left. The clock stops once Bua ji lets you through. The results card compares your words with the family’s version. Copying puts the text on your clipboard without sending it anywhere.
- Sound is off by default. The speaker button enables short synthesized sounds for being spotted, a new message and winning. The game follows the device’s reduced motion setting.

## Run in Windows PowerShell

Use Node.js 24 LTS with npm. For a fresh checkout, run these commands from a parent folder.

```powershell
git clone https://github.com/goodchanges/log-kya-kahenge.git
Set-Location -LiteralPath '.\log-kya-kahenge'
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). Stop the server with Ctrl+C before switching to the production build.

## Configure AI dialogue

The game is playable without credentials. For typed conversations, create `.env.local` using the names in `.env.example`. Keep the values private. Groq tries GPT-OSS 120B, Qwen `qwen/qwen3.8-27b` and GPT-OSS 20B in order. The selected OpenRouter model is the final backup. Set `GROQ_API_KEY` for Groq, or both `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` for OpenRouter. Restart the server after changes.

The model supplies the dialogue. If it reacts without asking a question on the first turn, the original question stays above the reply box. The game keeps written responses separate for backup mode.

Each reply sends the name, text, current conversation, up to eight earlier claims and four rumours to the configured providers. Use fictional details. During local development, `LLM_CACHE=1` enables reuse of successful responses in the ignored `.llm-cache/` directory. Leave it unset to avoid saving local responses. Production never uses this cache.

Requests are limited to 8 KB and 15 per IP per rolling minute per running server instance. The IP limit and model cooldowns are in memory. Separate server instances do not share these counters. After a 429 the server follows Retry-After, defaulting to 60 seconds. The server allows up to 4 seconds per model and 10 seconds overall. The browser updates the thinking message after 4 seconds. If the request fails or 12 seconds pass without an answer, the unsent draft stays visible while you choose a written reply. The next conversation tries AI again.

## Check classification with live providers

Use Node 24 LTS. Each selected case makes at most one provider request, with no retries. The runner waits 15 seconds between cases, bypasses the development cache and prints the response, rumour, next question and totals for correct, misclassified and unavailable cases. Use a subset to conserve quota.

```powershell
npm run eval -- 3 4 18
```

Run `npm run eval` for all 25 cases. Cases 21–25 cover playful answers, a privacy request and a correction. The runner requires 85% correct with no missed lies, so a ten-case check needs at least nine correct. An unavailable answer never counts as a misclassification.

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

The browser suite disables provider keys and intercepts dialogue requests with fixed fixtures. It plays a complete win and four-lie loss and checks the real words in both recaps. It checks both losses, keyboard and 375 px touch wins, the truth card, replay, fake calls, the early gate, cross-relative gossip, the timed closing panel, pauses, double sends, fallback and keyboard focus in text fields. Playwright controls the clock to test the deadline. The application has no shortcuts for tests.

## Deploy to Vercel

1. Sign in to [Vercel](https://vercel.com/new) with access to the GitHub repository.
2. Import **goodchanges/log-kya-kahenge** and use **main** as the production branch.
3. Leave the root at the repository root and keep the **Next.js** preset and default build settings. Set the provider variables in the Vercel project settings for live dialogue, or leave them empty for backup mode.
4. Select **Deploy**, open the generated production URL, and press **Enter the wedding**. Try a reply, check the Family Group and play through to Dadi.

See [Vercel’s GitHub deployment guide](https://vercel.com/docs/git/vercel-for-github) for repository access and automatic deployments.

## Project map

| File | Responsibility |
| --- | --- |
| `lib/rules.ts` | Pure game reducer, settings, time, costs, open lies, gossip and endings |
| `lib/relatives.ts` | Truth card, characters, dialogue, exaggerated retellings and ending lines |
| `lib/llm.ts`, `app/api/reply/route.ts` | Server prompt, providers, timeouts, cache and request limits |
| `lib/reply.ts` | Bounded context, answer validation and field repairs |
| `lib/dialogue.ts` | Sentence limits, initial pronoun agreement and neutral text for unusable gossip |
| `scripts/eval.mts` | Numbered classification checks against live providers |
| `lib/hall.ts` | Coordinates, navigation, patrols, visibility and encounters |
| `lib/draw.ts`, `lib/portraits.ts` | Canvas 2D hall and original SVG portraits shared with conversations and chat |
| `app/Family.tsx`, `app/Ending.tsx` | Family chat, Dadi’s plate and the results card |
| `lib/results.ts`, `lib/sounds.ts` | Recap, battery titles and Web Audio cues |
| `app/page.tsx` | Screens, input, animation frames and document visibility |
| `app/Decoration.tsx`, `app/style.css` | Original lettering, decorations and responsive layout |
| `tests/`, `e2e/` | Vitest and Playwright checks |

The reducer supports the full set of tactics. The written version offers joke, deflect, honest and lie in shuffled order. Bua ji always asks a question when battery remains, including when every topic is closed. Only the other four relatives give a free greeting in that case.

## Fonts

The game uses [Nunito](https://fontsource.org/fonts/nunito) and [Fraunces](https://fontsource.org/fonts/fraunces) through `next/font/local`. The Latin variable WOFF2 files from Fontsource and their SIL Open Font Licences are in `app/fonts`. The canvas waits for these fonts and its SVG portraits before painting.
