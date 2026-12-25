# OVERBITE BAY - design

**One line.** First-person, 1-4 player physics fishing with weapons: hook it, launch it, shoot it out of the air, sell it.

**Why this and not a copy.** The owner pointed at a commercial Steam game (How to Fish) and asked for the same kind of fun.
Genre and mechanics are shared by many games; its name, characters, art, maps, creatures, text and music are not ours to copy.
Everything here is original: premise, cast, islands, creatures, bosses, writing, models, textures, sound.

**Premise.** A cargo ship carrying 40,000 dentures sank in the bay. The fish found them. Now everything bites.
Bay Mutual Insurance sends its four worst claims adjusters (shirt, tie, snorkel mask, flippers) to settle the claim.

**Tone (2.2.0).** For grown-ups: deadpan, dark office and insurance humour, never crude. Nobody in the bay is surprised by any of it. Mr. Gums is dead on paper,
the scale is under investigation, and head office writes to you while you are lying on your back. Instructions stay plain: the joke is never in the way of what to press.
**Look (2.2.0).** Overcast, washed out and dim. Tall, long-legged people with a flat mouth and two white googly eyes with a black dot. A name tag and a line under it over every head.
Menus are the drowned filing room of a claims office: steel drawers, manila slips, tobacco yellow, dried-blood stamps.
**Neon on grey (2.3.0).** The world stays dull so that a few things can shout: the slot machine, kill bonuses, muzzle flashes and gold teeth. Soft sun, shadows to the horizon,
mist that lies low over the water, a thin line of light round people, fish and weapons. Numbers, frames and small pictures on the screen are drawn in squares.
**Kill bonuses (2.3.0).** 27 badges for how a fish was finished. They multiply each other and its price. Five times or more is "Impressive!".
**Weapons (2.7.0).** Office tools no longer: a machete, a break-action flare pistol, a submachine gun, a pump shotgun, a bolt-action hunting rifle and a pineapple grenade,
with the measurements, the working parts and the handling of the real ones. The joke is in who issued them and what for, never in how they look. Markings are our own: Overbite Bay Arms.
**Light (2.7.0).** Whatever you hold reflects the place you are standing in, and sun rays fall across it. Both are strongest on weapons and rods. A fish in your arms gets neither.
**Hands (2.3.0). Everything you hold has weight: it lags, sways, sinks when you land and kicks when it fires. F turns it over for a proper look.
**Sound (2.2.0).** The menu and the first two islands play in minor keys, slower than before.

**Loop.** Cast -> bite -> physical tug of war -> fish is yanked out of the sea -> shoot/bonk it mid-air for bonus -> it lands and fights back
-> carry, throw or dunk it into the scale -> buy rods, lures, weapons and ammunition -> quests -> giant -> next island.

**Islands.** Cavity Key (a tropical beach under a grey sky), Canine Cove (pine forest, last light, mist), Wisdom Rock (black volcanic, night, lava).
**Giants.** Rent-Free Rita (hermit crab in a shipping container), The Long Goodbye (eel), The Chairman (colossal angler with gold dentures).
**15 fish**, each with its own behaviour and a gold-toothed variant. **6 weapons**, four of them with a bag of spare rounds to refill at the shop, **4 rods**, **3 lures**. Grill, slot machine (game coins or a dead fish),
hidden denture crates, quests, field guide, hats, 27 achievements.

**The game explains itself.** Eleven-step first lesson done with your own hands, one-time cards for anything new, a "how" line on every job,
a counter when something counts, prices over finished fish, seven "How to play" pages with your own keys.

**Technical targets.** 60 fps on integrated graphics, < 200 draw calls, < 250k triangles, < 60 active bodies, < 800 MB.
Host is authoritative; clients predict themselves; shots are checked against what the shooter saw (lag compensation).

**Approaches considered.** (a) Reskin Skyhook Diner: cheapest, but its flat decks and cooking loop are not what was asked for.
(b) New world, combat, look and audio on the existing network/packaging/saving code: chosen. (c) Start again in another engine: ruled out by the "no large tools" rule.
