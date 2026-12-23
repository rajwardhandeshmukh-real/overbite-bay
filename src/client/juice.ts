// What each world effect looks and feels like: particles, squash, shake and floating words.
import { BA, CLOUD_Y, FX, SPECIES, STYLE } from '../shared/content.ts';
import type { Effects } from './effects.ts';
import type { Hud } from './hud.ts';
import type { Stage } from './scene.ts';
import type { WorldView } from './view.ts';

const PUFF = '#fff1e2', INK = '#4a3b66', SPARK = ['#ffe58a', '#ffffff', '#ff9a4d'];
export function juice(code: number, x: number, y: number, z: number, a: number, b: number, me: number, at: { x: number; y: number; z: number }, W: WorldView, E: Effects, H: Hud, S: Stage) {
  const mine = a === me, d = Math.hypot(x - at.x, y - at.y, z - at.z), near = (k: number, r = 9) => E.kick(k * Math.max(0, 1 - d / r)), col = (sp: number) => [SPECIES[sp]?.color ?? '#fff', SPECIES[sp]?.belly ?? '#fff'];
  switch (code) {
    case FX.bonk: E.burst(x, y, z, 12, SPARK, 6, .1, 2.5, .45); E.ring(x, y - .1, z, 1.1, '#fff6c8', .26); W.squash(x, y, z, 9 * b); W.swingPlayer(a); if (mine) { E.kick(.42); W.hitStop = .045; } else near(.2, 5); break;
    case FX.bonkMiss: if (b === 0) { W.swingPlayer(a); } break;
    case FX.stun: E.word(x, y + .5, z, b ? 'MID-AIR!' : ['BONK!', 'NIGHT NIGHT', 'DOINK!', 'NAP TIME'][Math.floor(Math.random() * 4)]!, b ? 'gold' : '', 1); E.burst(x, y, z, 10, ['#ffe15a'], 3.5, .1, 3, .7); break;
    case FX.wake: E.word(x, y + .6, z, 'AWAKE!', 'red', .9); break;
    case FX.impact: if (a > .25) { E.puff(x, y - .2, z, Math.ceil(a * 6), PUFF, 1.6 + a * 2, .14 + a * .1, .7, .45); W.squash(x, y, z, a * 7); if (b === 8 || b === 3) near(.6 * a, 8); } break;
    case FX.splash: case FX.hookIn: E.puff(x, y + .3, z, 7, PUFF, 2.4, .4, 2, .8); E.ring(x, CLOUD_Y + .8, z, 1.8, '#ffffff', .7); break;
    case FX.cast: if (mine) { W.swing = 1; } W.swingPlayer(a); break;
    case FX.bite: E.puff(x, y + .4, z, 6, '#ffffff', 2, .3, 3, .6); E.ring(x, CLOUD_Y + .9, z, 2.4, '#ffe15a', .5); E.word(x, y + 2.2, z, '!', 'gold', .9); if (mine) E.kick(.2); break;
    case FX.hooked: E.puff(x, y + .5, z, 10, PUFF, 4, .45, 3, .8); if (mine) { E.kick(.3); } break;
    case FX.snap: if (mine) { H.toast('Snap! The line was too tight', 'hot', 2000); E.kick(.5); W.recoil = 1; } break;
    case FX.slack: if (mine && b === 0) H.toast('It slipped the hook. Keep the line tight', '', 2200); else if (mine && b === 2) H.toast('Missed the tug. It may come back', '', 1900); break;
    case FX.launch: E.puff(x, y + .6, z, 16, '#ffffff', 5, .6, 6, 1); E.burst(x, y + 1, z, 20, b ? ['#ffe58a', '#f5b82e'] : col(a), 7, .13, 7, 1); E.ring(x, CLOUD_Y + .9, z, 4, b ? '#ffd23f' : '#ffffff', .8); near(.35, 26); if (b) { E.word(x, y + 3, z, 'GILDED!', 'gold', 1.8); H.toast(`A gilded ${SPECIES[a]!.name}! Worth three times as much`, 'yay', 3800); } break;
    case FX.grab: W.squash(x, y, z, 5); if (mine) W.recoil = .5; break;
    case FX.throw: W.swingPlayer(a); E.puff(x, y, z, 3, PUFF, 1.2, .14, .4, .35); if (mine) { W.swing = .6; E.kick(.08 + b * .1); } break;
    case FX.wriggle: W.squash(x, y, z, 6); E.word(x, y + .5, z, 'wriggle', 'dim', .6); if (mine) E.kick(.15); break;
    case FX.serve: W.serveDish(b, a); E.puff(0, 1.5, -8.2, 10, '#ffffff', 1.4, .32, 2.6, 1); E.burst(0, 1.4, -8.2, 14, ['#e98a3c', '#ffd08a'], 3, .1, 4, .7); break;
    case FX.served: E.word(x, y + .9, z, '+' + a, 'gold', 1.6); near(.18, 14); break;
    case FX.wrong: E.word(x, y + .9, z, `+${a}  nobody ordered that`, 'dim', 1.7); break;
    case FX.coins: if (a > 0) E.word(x, y + .4, z, '+' + a, 'gold', 1); E.burst(x, y, z, 10, ['#ffd23f', '#fff2b0'], 3.4, .1, 4, .8); break;
    case FX.plunger: if (mine) { W.recoil = 1; E.kick(.16); } E.puff(x, y, z, 3, PUFF, 1.4, .13, .3, .3); W.swingPlayer(a); break;
    case FX.plungerHit: if (a === 9) { E.word(x, y + .4, z, 'POP!', '', .7); E.burst(x, y, z, 6, ['#c2452f'], 4, .09, 3, .5); } else { E.ring(x, y, z, .8, '#ffffff', .3); E.puff(x, y, z, 4, PUFF, 1.5, .12, .4, .35); W.squash(x, y, z, 7); if (a === 1) E.word(x, y + .5, z, 'STUCK!', '', .8); } break;
    case FX.sauce: if (mine) { W.recoil = .7; E.kick(.07); } E.burst(x, y, z, 4, ['#d8361f'], 2.5, .08, .5, .35); break;
    case FX.splat: E.burst(x, y, z, 14, ['#d8361f', '#f0573d'], 4, .12, 2.5, .6); W.squash(x, y, z, 4); break;
    case FX.mitt: if (mine) W.recoil = .9; W.swingPlayer(a); break;
    case FX.mittHit: E.puff(x, y, z, 5, PUFF, 1.8, .16, .5, .4); W.squash(x, y, z, 8); break;
    case FX.pepper: if (mine) W.swing = .7; W.swingPlayer(a); break;
    case FX.boom: E.puff(x, y + .3, z, 16, '#6d5f78', 6, .75, 3, .9); E.burst(x, y + .3, z, 30, ['#3c3145', '#ffb04d', '#fff0d4'], 10, .13, 5, .8); E.ring(x, y, z, a, '#ffb04d', .45); near(.9, 17); if (a > 3) { E.word(x, y + 1.4, z, 'ACHOO!', 'gold', 1.1); W.hitStop = d < 9 ? .05 : 0; } break;
    case FX.zapWarn: E.word(x, y + .7, z, 'hmmmMMM', 'dim', .9); break;
    case FX.zap: E.burst(x, y, z, 26, ['#fff59a', '#ffffff', '#35c7b8'], 10, .1, 1, .4); E.ring(x, y - .2, z, a, '#fff04a', .35); near(.5, 9); break;
    case FX.stomp: E.puff(x, y + .2, z, 14, '#f1d9bd', 5, .45, 1.4, .7); E.ring(x, y, z, a, '#ffe9c4', .5); near(.95, 14); break;
    case FX.split: E.puff(x, y, z, 8, '#ffffff', 3, .3, 1.5, .5); E.burst(x, y, z, 14, col(a), 6, .1, 3, .6); E.word(x, y + .7, z, 'SPLIT!', '', .9); break;
    case FX.deflate: E.puff(x, y, z, 10, '#ffe3ec', 3, .25, .5, .8); break;
    case FX.steal: E.word(x, y + .6, z, a > 0 ? `-${a}` : 'YOINK!', 'red', 1.3); if (a > 0) H.toast(`A Magpike pinched ${a} coins. Bonk it to get them back`, 'hot', 3200); break;
    case FX.playerFall: E.puff(x, CLOUD_Y + .4, z, 12, '#ffffff', 3, .6, 4, 1); if (mine) E.kick(.3); break;
    case FX.playerBack: E.puff(x, y + .2, z, 8, PUFF, 2.5, .25, 1, .5); W.squashPlayer(a, 6); break;
    case FX.playerHit: E.burst(x, y, z, 12, ['#ffffff', '#ffe15a', '#ff9d8a'], 5, .1, 2, .5); W.squashPlayer(a, 9); if (mine) { E.kick(.85); H.washT = .75; W.hitStop = .04; } break;
    case FX.strikeWarn: E.ring(x, y, z, a, '#fff59a', .5); break;
    case FX.strike: S.flash = Math.max(S.flash, .85); E.burst(x, y + .3, z, 26, ['#ffffff', '#fff59a', '#d9b8ff'], 9, .12, 4, .6); E.puff(x, y + .1, z, 10, '#5a4b66', 3, .4, 2, .9); E.ring(x, y, z, a * 1.4, '#ffffff', .4); near(.9, 16); W.strikes.push({ x, y, z, t: .28, seed: Math.random() * 9 }); break;
    case FX.gustWarn: H.toast('Gust coming! Keep off the edges', 'hot', 1700); break;
    case FX.tideWarn: H.toast('The bell! The cloud tide is rising. Leave the low jetties', 'hot', 3600); break;
    case FX.winchOn: W.winching = true; H.once('winch', 'The winch takes its time. Keep the fish asleep while it hauls'); break; case FX.winchOff: W.winching = false; break;
    case FX.bossTell: case FX.bossAttack: if (a === BA.slam) near(.2, 30); break;
    case FX.bossHit: E.burst(x, y, z, 12, SPARK, 6, .13, 2, .5); if (a >= 1) E.word(x, y + .8, z, String(Math.round(a)), b >= 1 ? 'gold' : 'dim', .8); W.bossFlash = 1; near(.25, 12); break;
    case FX.bossPhase: E.kick(.8); E.burst(x, y, z - 2, 30, ['#ff7a5e', '#ffe15a'], 11, .2, 4, 1); H.toast(a === 1 ? 'It is getting cross' : 'Now it is furious', 'hot', 2600); break;
    case FX.bossDown: E.kick(1); W.hitStop = .16; S.flash = .5; E.burst(x, y, z - 2, 60, ['#ffe58a', '#ff7a5e', '#ffffff'], 15, .24, 8, 1.6); H.toast('Off you go, then!', 'yay', 4200); break;
    case FX.bossRoar: E.kick(.9); break;
    case FX.style: { if (a === STYLE.air || a === STYLE.pass) { if (a === STYLE.pass) E.word(x, y + .3, z, 'PASS!', 'style', .9); break; } const n = [[STYLE.long, 'Long throw'], [STYLE.bounce, 'Bank shot'], [STYLE.air, 'Mid-air stun'], [STYLE.pass, 'Pass'], [STYLE.sauce, 'Saucy'], [STYLE.gilded, 'Gilded']].filter(([k]) => a & (k as number)).map(k => k[1]); if (n.length) E.word(x, y + 1.7, z, `${n.join(' + ')}${b ? `  +${b}` : ''}`, 'style', 2); break; }
    case FX.orderNew: H.once('orders', 'A customer! Orders are on the right. Any matching fish will do'); break;
    case FX.orderLate: H.toast('A customer gave up waiting', '', 2000); break;
    case FX.mystery: if (a === 0) H.toast('A mystery order has arrived at the lilac post box', '', 3600); else if (a === 1) H.toast(`Bet placed: ${b} coins. Check the purple ticket`, 'yay', 3000); else if (a === 2) H.toast(`Mystery order done! ${b} coins`, 'yay', 3400); else H.toast('Mystery order missed. The stake is gone', 'hot', 3000); break;
    case FX.bounce: E.puff(x, y - .2, z, 4, PUFF, 1.8, .14, .6, .35); W.squash(x, y, z, 6); break;
    case FX.spitOut: E.puff(x, y, z, 8, '#ffffff', 3, .25, 2, .5); if (a !== 99) H.once('spit', 'The pot only takes stunned fish'); break;
    case FX.lost: E.puff(x, y + .4, z, 6, PUFF, 2, .35, 2, .7); break;
    case FX.jumpPad: E.ring(x, y, z, 1.6, '#ff7f50', .4); E.puff(x, y + .1, z, 6, '#ffd7c2', 2.4, .2, 1.6, .45); break;
    case FX.emote: E.word(x, y + .5, z, ['Pop!', 'Toot!', 'Whirr!', 'Ding!'][W.crewKind(a)]!, '', .9); break;
    case FX.bolt: E.burst(x, y + .4, z, 18, a ? SPARK : ['#e3a93b', INK], 7, .12, 5, .7); H.toast(a ? 'Claw knocked loose!' : 'He got a bolt!', a ? 'yay' : 'hot', 2200); near(.5, 14); break;
    case FX.ding: if (a === 1) H.toast('The Skyhook is open!', 'yay', 2600); else if (a === 2) H.toast('Closing time!', 'yay', 2600); break;
    default: break;
  }
}
