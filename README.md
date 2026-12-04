<p align="center"><img src="public/nk-icon-192.png" width="128" alt="" /></p>

<h1 align="center">NIKKE: Commander's Log</h1>

<p align="center"><b>An AI-narrated RPG set in the world of <i>Goddess of Victory: NIKKE</i>.</b><br />
You are a new Commander of the Ark. Lead a squad of Nikkes against the Raptures, find your way through the Ark's politics, and decide what humanity's weapons mean to you.</p>

<p align="center"><b>▶ Play in your browser or on your phone: <a href="https://rhayne1488.github.io/nikke-commanders-log/">rhayne1488.github.io/nikke-commanders-log</a></b></p>

## What you can do

- **Create your Commander.** Roll your stats (command, tactics, charm, grit), pick a background and a difficulty, then rise from Rookie Commander through the ranks with merit.
- **Play a story the AI writes for you.** An AI Game Master narrates every turn, voices each character in her own personality, and offers 3–4 suggested actions. You can also type anything you want to do. Actions queue up until you press Send.
- **Build a squad.** Meet and recruit Nikkes from the full roster: Counters, Triangle, Unlimited and more. Each has her real manufacturer, class, weapon, Burst stage and element. Bonds, morale and Corruption change with what you do. Nikkes grow stronger and unlock new forms (Rapi → Rapi: Red Hood).
- **Fight the Raptures.** In turn-based squad battles, the enemy shows its next move before you order: a heavy shot, a sweep, an exposed core or a shield. Each has an answer: Take Cover, Target the Core, Burst through it, or Retreat. Chain Burst I → II → III for a Full Burst, with each Nikke's Burst cut-in art.
- **Explore the surface.** The map covers the Ark, the Outpost and the surface wasteland. You can travel anywhere on foot, by vehicle, by aircraft or by ship, and the trip time depends on the distance and how you go. You may be ambushed on the way. Missions mark danger zones where vehicles drop you at the edge and you go the rest on foot.
- **Take missions.** The Mission Board fills with random surface missions, from Easy to Deadly, sized to your squad's strength. Finishing them pays credits and merit.
- **Live in the world.** Factions, news, a shop, a Codex of characters and places, and squads that run their own missions while you're away.
- **Mature mode (optional, 18+).** Off by default and only for adult characters. It has to be switched on when you create your Commander.

Saves are kept in several slots in your browser or app, and you can export and import them as `.json` files. The game has its own music and sound effects, and an Undo button that takes back the last change.

## AI

The game needs an AI model to narrate. Open **AI Settings** on the title screen and choose a provider:

- **Gemini, OpenAI or Anthropic:** paste your own API key.
- **OpenAI-compatible or Anthropic-compatible:** any endpoint that speaks those APIs, such as a local [Ollama](https://ollama.com) server on the desktop app. For local models, a 12B role-play model with a context of at least 16k tokens works best.

Your key is stored only on your device.

## Install on your phone

Open the link above in Chrome (Android) or Safari (iPhone). Then use **⋮ → Add to Home screen** in Chrome, or **Share → Add to Home Screen** in Safari. It installs as an app with its own icon.

## Run the desktop app

```sh
npm install
npm run build
npm run electron
```

`npm run dev` starts a development server at `http://localhost:5173`, and `npm test` runs the tests.

## Project layout

| Path | What it holds |
|---|---|
| `src/Nikke/` | The game: UI (`NikkeGame.jsx`), game rules (`state.js`), combat (`combat.js`), AI prompts (`engine.js`) |
| `src/Nikke/data/` | The Nikke roster, personalities, world map and duties |
| `public/` | Icons, the logo and the web app manifest |
| `.github/workflows/pages.yml` | Builds and deploys the site to GitHub Pages on every push to `main` |

Character pictures, battle poses and Burst cut-ins are loaded when they're shown, from the [NIKKE wiki](https://nikke-goddess-of-victory-international.fandom.com). No game images are stored in this repository.

## Credits and license

A private, non-commercial fan project. *GODDESS OF VICTORY: NIKKE* © SHIFT UP / Level Infinite. This project isn't affiliated with or endorsed by them.

Built on [Open Historia](https://github.com/Open-Historia/open-historia) (MIT License, © 2026 the Open-Historia Organization; portions © 2026 Nicholas Krol). See [LICENSE](LICENSE).
