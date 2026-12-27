# The House Won't Let You Die

A first-person horror brawler that runs in the browser. You are Brick Maddox: enormous, sarcastic, in pink bunny slippers, and not leaving. Ghosts are moving into your house. Evict them by hand.

Five chapters, five kinds of ghost, a three-phase final boss, 15 documents, 6 eviction notices and four endings (one of them secret).

## Play it

- Computer: https://claudejatin1.github.io/horror-house/
- Phone or tablet: https://claudejatin1.github.io/horror-house/mobile.html

Phones that open the first link are sent to the mobile page. Add `?desktop` to stay on the computer version.

## Install it

On the [live page](https://claudejatin1.github.io/horror-house/), choose **Install app** or **Add to Home screen** in the browser menu. On an iPhone use Share, then *Add to Home Screen*. The game gets its own icon, opens full screen and works offline.

`manifest.webmanifest`, `icons/` and `sw.js` make this work. `sw.js` fetches new files whenever there is a connection, so it needs no change when the game is updated.

## Run it yourself

**Quickest:** build the single file once, then double click it. No server needed.

```
npm install
npm run build        # writes one file for computers and one for phones to dist/
```

**From source:** needs Node 18 or newer and nothing else.

```
npm start            # http://localhost:8080 and http://localhost:8080/mobile.html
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

J and K stand in for the mouse buttons. Gamepads work too.

### Touch controls (mobile page)

| Touch | Action |
| --- | --- |
| Left thumb | Move. Push past the ring to run |
| Right thumb | Drag anywhere to look, including from the Punch button |
| Punch | Punch. Hold and let go for a haymaker |
| Grab | Pick up and throw furniture, later ghosts |
| The button in the middle | Appears when there is something to open, read, take or finish |
| Roar, Jump, Ground, Smash, Rage, Drink | As on the keyboard. Smash and Rage appear once unlocked, Drink when you carry a bottle |
| Top corner | Flashlight, journal, pause |

Settings has aim assist, vibration and a left-handed layout. The picture is always widescreen: hold the phone sideways, whether or not auto-rotate is on.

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

Three.js with plain ES modules. Textures, bodies, furniture, music and most sounds are generated in code when the game loads. The two exceptions are the ghosts' face and voice, which come from `assets/ghosts`. To change them, replace `face.jpg` or `voice.mp3` there and run `npm run assets`.

| File | What is in it |
| --- | --- |
| `src/main.js` | Boot, input, frame loop |
| `src/story.js`, `src/lore.js`, `src/dialogue.js` | Chapters, endings, documents, lines |
| `src/player.js` | Movement, fists, grabbing, finishers, the mirror body |
| `src/ghosts.js`, `src/boss.js` | Enemy behaviour |
| `src/ghostface.js`, `src/ghostmedia.js` | The ghosts' block face, and the packed picture and recording (generated) |
| `src/horror.js` | The director that picks scares, real and imagined |
| `src/layout.js`, `src/house.js`, `src/furniture.js`, `src/kit.js`, `src/props.js` | The house |
| `src/render.js`, `src/fx.js`, `src/textures.js`, `src/sculpt.js` | Lighting, effects, materials, bodies |
| `src/audio.js` | All sound |
| `src/ui.js` | Menus, HUD, journal |
| `mobile.html`, `mobile.css`, `src/mobile.js` | The phone page: touch controls and layout |

Fonts: IM Fell English SC, Special Elite and Barlow Condensed (SIL Open Font License / Apache 2.0). Three.js is MIT licensed; see `vendor/three.LICENSE`.
