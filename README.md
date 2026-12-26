# Kille

Card games in the browser: the Swedish game **Kille** (Enkortskille) with its own deck,
**Chase the Ace** (Esskille) with a standard deck, and the trick-taking game **Hearts**. No
sign-up, no install: open the page and play with others online, or against bots.

**Play:** https://thohig.github.io/kille/

| Kille | Hearts |
|---|---|
| ![A round of Kille against four bots, with the rules panel open](docs/bilder/kille.png) | ![A trick in Hearts against three bots](docs/bilder/hjarter.png) |

The game is in English and Swedish. It starts in Swedish when your browser's main language is
Swedish and in English otherwise; switch at the bottom of the start page.

## The games

| Game | Players | In short |
|---|---|---|
| Kille (Enkortskille) | 2–10 | One hidden card each. Keep it or swap with your neighbour; the lowest card loses a life. |
| Chase the Ace (Esskille) | 2–10 | Kille with a standard deck: aces are low, and the king refuses a swap. |
| Hearts | 4 | Avoid hearts (1 point) and the queen of spades (13); lowest score wins. |
| Klondike (parked) | 1 | Solitaire: build four foundations from ace to king. |
| Spider (parked) | 1 | Solitaire with two decks: build eight king-to-ace runs in one suit. |
| Pyramid (parked) | 1 | Solitaire: remove pairs of cards that add up to 13. |

The solitaire games are parked: the code is still there, but they only show under `npm run dev`.
All rules and the default house rules: [docs/regler.md](docs/regler.md) (Swedish). The rules
for the game being played are also in the game, behind the **?** button.

## Features

- **Quick play** is the only mode on the start page. When the server answers, it seats you at a
  table with others who are waiting. You vote on when to start (more than half is enough) and on
  how many bots join; bots have no vote. Below the button are games you can watch. If the server
  does not answer, or is full, you get a game against bots in the tab instead, with the same
  number of players, standard rules and 30 seconds per move. At open tables everyone gets a
  random name, and a spectator can take a bot's seat when the game is over
  ([docs/oppna-bord.md](docs/oppna-bord.md)).
- **Tables on the server** via the link `…/#bord=CODE`. The game goes on even when the person who
  created the table closes the tab: hosting passes to the next player, and tables survive a
  restart of the service. Available when the page is built with `VITE_BORD_URL`
  ([docs/server.md](docs/server.md)).
- **Play against bots** (`#botar`) and **on one device** (`#samma-enhet`) still work at their
  addresses but have no buttons on the start page. The bots have three personalities: careful,
  random and calculating, and they only see what a player would see. On one device, a
  "Hand over to …" screen shows between turns.
- **Rooms in the tab** via the link `…/#rum=CODE`, with WebRTC directly between browsers. This is
  a fallback: Create room (`#skapa-rum`, no button on the start page) only makes a room when the
  server does not answer or is full. A player who loses the connection gets their seat back
  through the same link. The host can fill empty seats with bots, both in rooms and at tables.
- **Time per move** (15, 30 or 60 seconds), and **AI takes over** when a player is inactive in
  rooms and at tables.
- **Card decks:** Middle Ages (default) and Swedish 18th century in engraving style, and Classic
  in the old Swedish playing-card style. Cards can show how high they rank ("17 of 21"). The
  choice only applies to your screen. Five older decks are parked but kept in the code.
- **Rules panel** next to the game, **The cards explained** from the start page, and **sound
  effects** generated in the browser.
- **Larger cards on large screens**, opponents in an arc, your hand as a fan, and a zoomed card
  when the pointer rests on it.
- Games in progress are saved in the browser and continue after a reload.

## Run locally

Requires Node 22 or later.

```bash
npm install
npm run dev        # http://localhost:5173/kille/
npm test           # all tests
npm run build      # type check and build to dist/
```

With tables on the server, in two terminals:

```bash
KILLE_ORIGINS=http://localhost:5173 npm run bord
VITE_BORD_URL=ws://localhost:8787/kille npm run dev
```

`npm run bord` sets `KILLE_PARKERADE=tillat`, so the local server also allows the parked games,
as `npm run dev` does. The deployed service refuses them.

Every push to `main` is tested, built and published to GitHub Pages by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). More on development, deployment
and TURN: [docs/utveckling.md](docs/utveckling.md).

## Documentation

The documentation is in Swedish.

| Page | Contents |
|---|---|
| [docs/regler.md](docs/regler.md) | The rules of every game and the default house rules |
| [docs/arkitektur.md](docs/arkitektur.md) | The rules engine, `GameDef`, hosts, timer and AI, bots, tests |
| [docs/natverk.md](docs/natverk.md) | The protocol, rooms, tables, WebRTC and reconnecting |
| [docs/server.md](docs/server.md) | The table service: how it is built, limits, security and deployment |
| [docs/oppna-bord.md](docs/oppna-bord.md) | Open tables, quick play, random names and taking a bot's seat |
| [docs/kortlekar.md](docs/kortlekar.md) | The card decks, the engraving script and the standard deck |
| [docs/granssnitt.md](docs/granssnitt.md) | Screens, game tables, card sizes, sound and storage |
| [docs/utveckling.md](docs/utveckling.md) | Running locally, deployment, ways of working and known limitations |
| [docs/gemensam-server.md](docs/gemensam-server.md) | The server shared with other games, and what belongs to the server's own repository |
| [docs/beslut.md](docs/beslut.md) | Decisions that are hard to change or that have been settled |

## Project layout

```
src/
  engine/   Rules engine for Kille and Chase the Ace, the card decks and seeded randomness
  games/    One GameDef per game: kille.ts (Kille, Chase the Ace) and hjarter/ (Hearts)
  bots/     The bots for Kille and Chase the Ace
  i18n/     English translations, keyed by the Swedish text
  net/      Host, client, protocol and transports: local, WebRTC (Trystero) and WebSocket
  themes/   How the card decks look (used only by ui/)
  ui/       Preact components, sound, storage and navigation
server/     The table service (Node): tables, WebSocket and storage per table
deploy/     The systemd unit and scripts that deploy the table service
design/     Source files for the engraved decks
public/     Files served as they are, such as the social preview image
scripts/    gravyr.mjs turns design/gravyr/ into code
docs/       The documentation
```

## License

[MIT](LICENSE)
