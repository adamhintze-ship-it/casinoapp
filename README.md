# Velour — After Hours

A mobile casino client built from the `Mobile casino app design` handoff. React + TypeScript + Vite,
no runtime dependencies beyond React, no image or audio assets.

> **Play money only.** Nothing here accepts, holds, wagers or pays out real money. The cashier is a
> UI with no payment processor behind it. The *game maths*, however, is real and measurable — see
> [Honest maths](#honest-maths).

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build
npm run sim        # Monte-Carlo every game engine and print measured RTP
npx tsx scripts/tune.ts   # exact closed-form RTP solver for the slot
```

---

## The idea

The handoff was a good-looking dark-and-gold casino app. So is every other casino app — dark
plus gold is the category's house style, and competing inside it means competing on nothing. Velour
keeps the handoff's bones (Instrument Serif + Manrope, the aubergine-to-black ground, the gold
ramp, the screen inventory) and adds the two things it did not have: a system that makes the app
recognisably itself, and a game nobody else is running.

### 1. HEAT — the interface is alive

One number, `--heat`, runs from 0 to 1. It rises as you play and decays when you stop, and
**everything derives from it in CSS**:

| | cold | blazing |
|---|---|---|
| accent hue | 44° gold | 11° molten |
| saturation | 52% | 88% |
| bloom radius | 10px | 44px |
| motion tempo | 1.0× | 0.62× (everything tightens) |
| ember density | ~6 particles | ~84 particles |
| grain | 0.03 | 0.08 |
| vignette | loose | closed in |

Because the whole palette is `hsl(var(--hue) var(--sat) …)`, a single number repaints the entire
app — tab bar, avatar, buttons, jackpot ticker, tile tags, the spin dial. The lobby at cold and
the lobby at blazing are the same markup and read as different rooms.

Heat is calibrated to a ~1.5s spin cycle: **Warm at 8 rounds, Hot at 15, Blazing at 22**, cooling
to nothing in about three minutes idle. `scripts/verify.mjs` drives a real session and asserts all
four bands are reached and that decay actually happens.

Heat drives a **disclosed loyalty multiplier** on club points and cashback (1× → 2.2×). It does not
touch game odds, and the Club screen says so in as many words — a meter that fills up while you
play otherwise invites exactly the opposite assumption.

### 2. THE ASCENT — the signature game

A rope climbs a velvet shaft, the multiplier rises exponentially, and you cash out before it snaps.
Live cash-out feed from the rest of the table, auto-cashout targets, a history rail.

It is **provably fair**. Each round's snap point is
`HMAC-SHA256(serverSeed, clientSeed:nonce)` mapped through `99/(1−u)`; the server seed's SHA-256 is
shown before you bet and the seed itself is revealed on rotation, so any past round can be
recomputed by hand. The in-app fairness panel does exactly that for the previous seed. SHA-256 and
HMAC are implemented synchronously in `src/engine/rng.ts` so the verifier needs no `await`.

That curve gives a **flat 99.00% return at every cash-out target** — holding for 50× is neither
better nor worse than taking 1.5×, just louder. The panel says that too.

### 3. Everything else that makes it feel expensive

- **Synthesised audio** (`src/juice/audio.ts`) — oscillators and shaped noise, no files. Reel stops
  climb in pitch across the five reels; the win fanfare adds chord tones as the tier escalates;
  the Ascent ticks track the multiplier.
- **Haptics** with distinct patterns per event, so a phone in a pocket can tell a reel stop from a win.
- **Ember canvas** with per-particle drift, additive blending, and burst support.
- **Staged reel stops** with real anticipation, coin fountains, screen shake on epic wins, and an
  easing odometer on every balance.
- Liquid-metal conic gradients, film grain, and a heat-reactive bezel glow.

---

## Honest maths

Everything the UI claims about odds is measured from the shipped code, not asserted.

| Game | Model | RTP | How it was checked |
|---|---|---|---|
| Midnight Velvet | 5×3, 20 lines, virtual reels, wild + scatter, free spins at 2× | **96.405%** | Closed-form (`tune.ts`) + 20M-spin Monte Carlo → 96.51% |
| The Ascent | Provably-fair crash, `99/(1−u)` | **99.00%** | 2M rounds → 98.94% @2×, 98.98% @1.5× |
| Lightning Roulette | European single zero, 37 pockets | **97.30%** | 5M rounds, all ten bet types → 97.0–97.5% |

The slot's RTP is *solved*, not sampled. Reel cells are drawn independently, so a payline's expected
return can be enumerated exactly over all 9⁵ = 59,049 combinations, and the scatter count is an
exact convolution of five binomials. `scripts/tune.ts` uses that to search the paytable for the
value that lands on target.

**Ace and King pay from four of a kind only.** On a 20-line game their three-of-a-kind hits are the
single largest source of "wins" that pay back less than the stake — the machine plays a win
animation while the balance goes down. Removing that tier cost hit rate (52.7% → 33.9%) and cut
sub-stake results by 4× (7.07M → 1.82M per 20M spins). Nearly every celebration now means the
balance actually went up.

Anticipation follows the same rule: the pulsing reel and rising drone fire **only when the
already-decided grid still has a live three-scatter trigger**. A dead spin never gets a fake
near-miss. The grid is decided the instant you press spin — the animation reveals a result that
already exists, and never appears to decide anything while it is running.

## Player controls that actually work

These are wired to the game loop, not decorative:

- **Weekly loss limit** — staking is blocked at the cap, in all three games.
- **Weekly deposit limit** — enforced in the cashier.
- **Tighten now, loosen in 24 hours.** A limit that can be removed in the moment you most want to
  remove it is not a limit.
- **Reality check** — full-screen, shows the real net figure, offers stopping first.
- **Take a break** — genuinely locks the app; nothing on the lock screen shortens the timer.
- **Withdrawal is the shortest flow in the app** — one screen, one tap, no "are you sure you want to
  leave all this behind" interstitial and no offer to gamble it instead.
- **Net this session** is shown plainly on the Account screen and in the lobby footer.
- Declining the deposit bonus is a first-class option, and keeps every dollar instantly withdrawable.

## Layout

```
src/
  engine/      pure maths, no React
    rng.ts       sync SHA-256 + HMAC, mulberry32, weighted pick
    slot.ts      reel weights, 20 paylines, evaluation, RTP
    ascent.ts    provably-fair crash curve + ambient table
    roulette.ts  European wheel, bet definitions, settlement
    economy.ts   heat, bands, club tiers, limit gates, formatting
  juice/       audio.ts · haptics.ts · embers.ts
  state/       store.tsx (reducer + persistence + heat loop)
  styles/      tokens.css (the heat ramp) · base · anim · ui · games
  screens/     11 screens + reality check + break lock
  components/  Frame · TabBar · HeatRail · bits
scripts/
  simulate.ts  Monte-Carlo all three engines
  tune.ts      exact RTP solver + paytable search
  shots.mjs    drives the app in Chromium, captures every screen
  verify.mjs   asserts the heat system escalates and decays
```

## Notes

- `--heat` is written to `document.documentElement` at 4Hz; every visual response is pure CSS off
  that one variable.
- A canvas is a *replaced* element, so `inset: 0` leaves it at its intrinsic size. The ember canvas
  needs explicit `width/height: 100%`, and its ResizeObserver watches the **parent** — pointing it at
  the canvas makes `canvas.width = rect.width * dpr` feed back into layout and double every frame
  until it hits Chromium's 33.5M-pixel clamp and renders as a solid white box.
- State persists to `localStorage` under `velour.v1`. Account → *Reset this demo* clears it.
- Respects `prefers-reduced-motion`: animations collapse and the ember field stops spawning.
