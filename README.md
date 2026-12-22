# Log Kya Kahenge?

At an Indian wedding, a question about your job can turn into a family announcement before you reach the buffet. In this browser game, dodge relatives, decide what to tell them and reach Dadi’s paneer before 10 PM with social battery left.

**Live game** https://log-kya-kahenge-kappa.vercel.app · **Video** https://youtu.be/Msm7MNSQNu4?si=xifheXo0hj3vroKg

## How to survive the wedding

Read your fictional truth card first. Move with the arrow keys, WASD, a click or a tap. The buffet opens at 9:15 PM. Expect questions about the latest Family Group rumour if its topic is still open.

| What you do at a wedding | What happens in the game |
| --- | --- |
| Take the long way round | Stay outside the golden sight cones to avoid questions. |
| Hide in the washroom | You get 15 seconds before someone knocks. The clock keeps running. |
| Fake a call | Leave one conversation for free. Relatives can then see 25% farther. |
| Crack a joke or change the subject | Spend 5 battery. A relative may ask again. |
| Tell the truth or ask for privacy | Spend 10 and close the topic. Only an admission clears lies. Coming clean costs 15. |
| Use the same joke, deflection or honesty tactic twice in a row | Pay 15 instead of the usual cost. |
| Make up a story | Each open lie costs 25 at Bua ji. A conflicting claim costs another 15 immediately. |
| Snap or give a meaningless answer | Lose 20 for rudeness or 5 for nonsense. |

## Who does what

Each typed reply makes one request to `/api/reply`. Normally one model call interprets English or Hinglish, classifies your tactic and writes the reaction, rumour and next question together. The server validates the answer. TypeScript controls the clock, battery, penalties and endings.

```mermaid
flowchart LR
  A[Typed reply] --> B[Next.js server]
  B --> C[Model]
  C --> D[Validated dialogue]
  B -->|Unavailable| E[Four written replies]
  D --> F[Game rules]
  E --> F
```

The server tries Groq’s GPT-OSS 120B, Qwen 3.8 27B and GPT-OSS 20B in order, switching only on failure or timeout. OpenRouter’s Gemma 4 31B is the last AI backup. Free API quotas can run out. Backup mode keeps your draft. The AI sometimes misreads a joke. Use fictional details because providers receive dialogue and recent claims.

I chose the problem and coping strategies, made the game decisions, deployed it and ran the playtest. Claude in Claude Code helped brainstorm, plan, write build prompts, review code and test the live game. Codex built the game, created the artwork and wrote and ran automated tests.

## Run locally

With Node.js 24 installed, run `npm ci` then `npm run dev` in the repository. Open [localhost:3000](http://localhost:3000). Written replies work without keys. For AI dialogue, copy `.env.example` to `.env.local`, set the provider keys and `OPENROUTER_MODEL` to `google/gemma-4-31b-it:free`, then restart.
