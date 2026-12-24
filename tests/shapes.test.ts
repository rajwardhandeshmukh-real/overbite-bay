// Every drawn shape must have a usable surface direction at every corner. One missing direction shows up in the game as a glaring white spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import { NPCS, PROP, PROJ, SPECIES, LURES, RODS } from '../src/shared/content.ts';
import { hatOn, lookWear, npcWear, personGeo } from '../src/client/gfx/body.ts';
import { Geo, lighter } from '../src/client/gfx/geo.ts';
import { bobber, gear, projGeo } from '../src/client/gfx/gear.ts';
import { fishShape } from '../src/client/gfx/fish.ts';
import { dentureGeo, propGeo } from '../src/client/gfx/props.ts';

/** How many corners have no surface direction, or one that is not a number. */
function broken(g: THREE.BufferGeometry | Geo): number { const n = g instanceof Geo ? g.nor : g.getAttribute('normal').array; let k = 0; for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!); if (!(l > .9 && l < 1.1)) k++; } return k; }
const all = (l: [string, () => THREE.BufferGeometry | Geo][]) => { const bad = l.map(([n, f]) => [n, broken(f())] as const).filter(([, k]) => k); assert.deepEqual(bad, []); };
test('islanders and crew', () => all([...NPCS.map((n, i) => [n.name, () => personGeo(npcWear(i))] as [string, () => Geo]), ...NPCS.map((n, i) => [n.name + ' far off', () => lighter(() => personGeo(npcWear(i)))] as [string, () => Geo]), ...[0, 1, 2, 3].map(i => ['crew ' + i, () => personGeo(lookWear({ name: '', skin: i, shirt: i, tie: i, hat: 0 }, i))] as [string, () => Geo])]));
test('hats', () => all(Array.from({ length: 12 }, (_, i) => ['hat ' + i, () => { const g = new Geo(); hatOn(g, i, 1.47); return g; }])));
test('things you hold, throw and find', () => all([...RODS.map((r, i) => [r.name, () => gear(0, i).g] as [string, () => Geo]), ...[1, 2, 3, 4, 5, 6].map(i => ['item ' + i, () => gear(i).g] as [string, () => Geo]), ...LURES.map((r, i) => [r.name, () => bobber(i)] as [string, () => Geo]), ...Object.entries(PROP).map(([n, i]) => [n, () => propGeo(i)] as [string, () => Geo]), ...Object.entries(PROJ).map(([n, i]) => [n, () => projGeo(i)] as [string, () => Geo]), ['dentures up', () => dentureGeo().top], ['dentures low', () => dentureGeo().low]]));
test('fish', () => all(SPECIES.flatMap((s, i) => [[s.name, () => fishShape(i, false).geo], [s.name + ' far off', () => fishShape(i, false).lo]] as [string, () => THREE.BufferGeometry][])));
