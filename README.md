<div align="center">
  <img src="assets/gully-strike-banner.png" alt="Gully Strike" width="100%" />
</div>

# Gully Strike

A browser 3D first-person shooter. Five weapons that each play differently, two maps, and four
bots that hunt you. Built with Next.js and Three.js, exported as static files so it runs on
GitHub Pages.

Play it: https://sohailmulla.github.io/gully-strike/

![Gully Strike, Godown No. 4, AK-47 in hand](assets/gully-strike-shot.png)

## Run it

    npm install
    npm run dev            # http://localhost:3000

Static build (what Pages serves):

    npm run build          # writes ./out
    npm run preview        # serves ./out from a subfolder, http://localhost:4000/gully-strike/

`npm run build` with `NEXT_BASE_PATH=/gully-strike` produces a build whose asset paths already
include the subfolder, which is what the Pages workflow does. `npm run preview` exists so you can
check that the subfolder build actually loads, instead of finding out on the live site.

## Controls

Desktop: WASD move, mouse look (pointer lock, or drag if the browser refuses the lock), left
click fire, right click aim, R reload, 1-5 weapons, wheel or Q to cycle, Shift sprint, Space jump,
C crouch, Tab scoreboard, Esc pause, M mute.

Phone: left stick moves (push it all the way to sprint), drag anywhere on the right to look,
FIRE holds automatic fire, AIM is right-click, RELOAD, JUMP and LOW do what they say. Weapon
chips along the bottom switch guns.

## The weapons

| # | Gun | Damage | Rate | Why it exists |
|---|-----|--------|------|----------------|
| 1 | AK-47 | 34 | 600 rpm | Hits hardest of the rifles, walks off target if you hold the trigger |
| 2 | M4 | 26 | 780 rpm | Fast and flat, four hits but they land |
| 3 | PSR-50 | 118 | 45 rpm | One shot kills anywhere. Miss and you are standing still |
| 4 | Eagle Dagger | 62 | 220 rpm | Two taps to the chest, seven rounds, huge kick |
| 5 | Knife | 62 | 130 rpm | Fastest move speed. Two swings, close range |

Ammo is unlimited: the gun never runs dry and there is nothing to reload, so the fight is about
positioning and weapon choice rather than scavenging.

Headshots multiply damage (2.4x to 3x depending on the gun). Damage falls off with distance, so
range is a real stat: the sniper still kills at 60 m, the pistol does not.

## The maps

**Godown No. 4** (30x26 m, indoor): a warehouse with two rooms, a spine wall with two doorways,
pillars, crates, shelves, a parked tempo. Tight enough that the knife is a real choice.

**Bypass Yard** (70x70 m, open): containers, jersey barriers, a shed and a watchtower, with a long
central lane. The sniper owns the lane if you can stand still.

## The bots

Four bots, free-for-all against you. They patrol on a navigation grid, hear gunfire and come to
look, hunt your last known position, break line of sight and take cover when they are hurt, and
shoot in bursts. Easy / Normal / Hard change reaction time, accuracy, damage, health and armour.

Round: 3 minutes or 20 kills. Health 100 plus 50 armour (armour soaks 62% of a hit). Health
regenerates after six seconds out of contact.

## Project layout

    app/                 Next.js app router page + styles
    components/          menu, HUD, touch controls, the React shell
    game/engine.js       renderer, player movement and collision, hitscan, round loop
    game/weapons.js      weapon table
    game/maps.js         both maps as box lists (rendered, collided and navigated from one list)
    game/bots.js         bot AI and difficulty
    game/nav.js          grid navigation and A*
    game/viewmodel.js    first-person gun models and animation
    game/audio.js        every sound, synthesised at runtime (no audio assets)
    game/net/            wire format + transport interface for online rooms

## Online rooms (not in this build)

Invite-code rooms need a realtime server, and GitHub Pages only serves static files. This build
does not fake it: there is no online button.

What is in place is the shape the netcode needs, so a Supabase Realtime transport drops in without
touching the game loop:

- `game/net/protocol.js`: plain-data wire format (player state, shot events, scores) with a version
  field. Nothing THREE-shaped goes over the wire.
- `game/net/transport.js`: the transport interface (`connect`, `publishState`, `publishShot`,
  `onEvent`, `leave`) plus `LocalTransport`, the loopback single player runs on. Room and player
  ids are passed in, never generated inside the loop.
- The engine already publishes a 10 Hz state snapshot and a shot event through it.

Mapping to Supabase: one channel per room (`room:<CODE>`), `broadcast` for shots, `presence` for
who is in the room, and a `rooms` table for `{code, host, map, created_at, expires_at}`. Hits stay
client-authoritative in that first pass, which is fine for playing with friends and not fine for
anything competitive.

## Deploy

`.github/workflows/deploy.yml` builds the static export with `NEXT_BASE_PATH` set to the repository
name and publishes `./out` to Pages. `public/.nojekyll` is included so the `_next` folder is served.
