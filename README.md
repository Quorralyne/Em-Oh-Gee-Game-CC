# Em-Oh-Gee Game 🏇🏜️🏞️🏖️🛤️🏁

> Built from emoji-only prompts. The first one was: 🎮🏁🏇🏜️🏞️🏖️🛤️

A first-person 3D horse race in one file. You sit in the saddle of a dapple grey Arabian, hands on the reins, and race five rivals one level at a time.

## ▶️ Play

Open `index.html` in a browser. No build, no install, no network.

The original 2D side-scrolling version is kept as `classic.html`.

## 🏆 Cups and levels

Each level is its own short race: countdown, sprint to that level's finish line, then a results card with your place, time and a 🥇🥈🥉 medal. The next level starts when you say so.

| Cup | Levels |
|---|---|
| 1 | 🏜️ desert → 🏞️ park → 🏖️ beach → 🛤️ railway |
| 2 | 🏔️ snow pass → 🌴 jungle → 🌋 volcano → 🌃 city |

Places score 10, 7, 5, 3, 2, 1 points. The best total over a cup's four levels wins its 🏆. Cup 2's levels unlock as you reach them.

## 🫏🦓🐎🦄 Mounts

Pick a donkey, zebra, horse or unicorn on the menu. The choice changes what you see from the saddle, not how fast you go.

🦄✨ The unicorn's horn is magic: it glows as your kick charges and throws sparkles when you kick. It is for show only.

## 🕹️ Controls

| | ⌨️ Keyboard | 📱 Touch |
|---|---|---|
| ⬆️ Jump (again in the air = double jump) | `Space` / `↑` / `W` | tap anywhere |
| ⬇️ Duck | `↓` / `S` | hold ⬇️ |
| ⚡ Sprint | hold `→` / `D` / `Shift` | hold ⚡ |
| Next level / retry / menu | `Enter` or `N` / `R` / `Esc` | buttons on the results card |
| Pause / mute | `P` / `M` | ⏸️ / 🔊 |
| Choose mount / cup | `1`–`4` or `←` `→` / `↑` `↓` | tap |

## 💡 Tips

- 🚀 **Start:** press sprint right as the lights go green.
- 💨 **Tuck and kick:** let go of sprint while close behind a rival. You get pulled along and a kick charges; press sprint again to surge past.
- 🥵 **Don't burn out:** empty the stamina bar and you slow down, and sprint stays locked until the bar is half full.
- ⚠️ **Watch the chip:** when a fast rival charges up behind you, a chip at the bottom left fills, flashes, and then they kick.
- 🚂 **Train and tram:** on the railway and in the city, double-jump onto the roof for a fast ride, and duck the gantries.

## 🔧 Source

`index.html` is generated from the files in `src/` by `build.sh`. Everything is hand-written WebGL2 and procedural: no libraries, images, models or sound files.
