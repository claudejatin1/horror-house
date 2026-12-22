# The House Won't Let You Die

A first-person horror brawler that runs in the browser. You are Brick Maddox: enormous, sarcastic, in pink bunny slippers, and not leaving. Ghosts are moving into your house. Evict them by hand.

Five chapters, five kinds of ghost, a three-phase final boss, 15 documents, 6 eviction notices and four endings (one of them secret).

## Run it

**Quickest:** build the single file once, then double click it. No server needed.

```
npm install
npm run build        # writes dist/the-house-wont-let-you-die.html
```

**From source:** needs Node 18 or newer and nothing else.

```
npm start            # http://localhost:8080
```

Use a current Chrome, Edge, Firefox or Safari with hardware acceleration on. Headphones help. If it runs slowly, set Graphics to Low in Settings.

## Controls

| Input | Action |
| --- | --- |
| W A S D, mouse | Move and look (arrow keys also turn) |
| Shift, Space | Run, jump |
| Left click | Punch. Every fourth hit is an uppercut. Hold and release for a haymaker |
| Right click | Pick up furniture, again to throw. Later also grabs ghosts (unlocked in chapter two) |
| E | Use, read, open, and finish a staggered ghost |
| Q | Intimidate. Weak ghosts flee |
| F | House Smash (unlocked in chapter two) |
| R | Rage Mode when the meter is full (unlocked in chapter three) |
| V | Ground yourself. Hallucinations fade, real ghosts stay |
| L | Flashlight |
| G | Drink something. It never helps |
| Tab, Esc | Journal and pockets, pause |

J and K stand in for the mouse buttons. Gamepads and touch screens work too.

## Endings (spoilers)

<details><summary>How to get each one</summary>

- **The Landlord:** beat the final boss, then take the keys.
- **The Possession:** beat the boss and sit down, or let the house claim you by dying too often.
- **The Truth:** after the attic, use Nan's brass key behind the study bookcase and read what is in the hidden room. Beat the boss and tear up the Promise. There are two versions.
- **No Refunds:** collect all six eviction notices, frighten off at least eight ghosts with Q, then roar at the boss three times before the fight starts.

</details>

## About the character

Brick has schizophrenia. The haunting is a separate thing and the story says so plainly: his illness does not make him violent and is not a power. Grounding himself (V) separates what is his from what is the house's. His evening pills make false alarms rarer and do nothing to ghosts, because ghosts are real. Drinking blurs the screen and gives no advantage, and the game can be finished without it.

## How it is built

Three.js with plain ES modules. There are no image, model or sound files: textures, bodies, furniture, music and voices are all generated in code when the game loads.

| File | What is in it |
| --- | --- |
| `src/main.js` | Boot, input, frame loop |
| `src/story.js`, `src/lore.js`, `src/dialogue.js` | Chapters, endings, documents, lines |
| `src/player.js` | Movement, fists, grabbing, finishers, the mirror body |
| `src/ghosts.js`, `src/boss.js` | Enemy behaviour |
| `src/horror.js` | The director that picks scares, real and imagined |
| `src/layout.js`, `src/house.js`, `src/furniture.js`, `src/kit.js`, `src/props.js` | The house |
| `src/render.js`, `src/fx.js`, `src/textures.js`, `src/sculpt.js` | Lighting, effects, materials, bodies |
| `src/audio.js` | All sound |
| `src/ui.js` | Menus, HUD, journal |

Fonts: IM Fell English SC, Special Elite and Barlow Condensed (SIL Open Font License / Apache 2.0). Three.js is MIT licensed; see `vendor/three.LICENSE`.
