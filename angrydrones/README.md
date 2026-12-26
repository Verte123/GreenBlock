# Angry Drones

A two-player tower battle for two iPhones held sideways, with a solo mode against the computer. Open `angrydrones/` on the GreenBlock site.

**A round:** both players get the same parts, build a tower and place five men, the TNT and the oil jars. A shake test checks that it stands. Players then launch one drone each in turn, five drones each. All five men out wins the round; otherwise the side with more men left wins. Five rounds, each in a new place. Players swap who fires first each round. Most rounds wins; if level, most men saved.

**Files**
- `sim.js` - parts, drones, power-ups, the five rounds, building rules, physics and the computer player. Change game balance here.
- `art.js` - all pictures (SVG). `game.js` - screens, touch, drawing, sound, the link between phones.
- `planck.min.js` - Planck.js 1.4.2 physics (MIT). `fonts/` - Lilita One and Nunito (SIL Open Font License).

**Linking phones:** uses the GreenBlock room server (`../server`), unchanged. The phone taking the shot works out the physics and streams it to the other, which then takes the final result, so both always agree. If a phone drops off, the battle resumes from where it was; it is saved on each phone for 12 hours.

**Testing on one computer:** open `index.html?local` in two tabs of one browser.

Fact sources: UNESCO, Petra Development and Tourism Region Authority, Wikipedia (Great Pyramid, Galata Tower), Cuadernos de Turismo 55 (Wadi Rum). Checked December 2026.
