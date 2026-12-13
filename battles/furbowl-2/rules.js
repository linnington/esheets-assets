/* Furbowl 2 rules. No DOM: the board, odds preview and the computer coach use this API. */
(function (root, factory) {
  const rules = factory();
  if (typeof module === 'object' && module.exports) module.exports = rules;
  root.FurbowlRules = rules;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const COLS = 15, ROWS = 10, PLAYS = 3;
  const STATS = Object.freeze({
    Rabbit: { emoji: '🐇', move: 6, speed: 3, str: 0, skill: 1, trait: 'Sprint' },
    Fox: { emoji: '🦊', move: 5, speed: 2, str: 1, skill: 3, trait: 'Sneaky' },
    Bear: { emoji: '🐻', move: 3, speed: 0, str: 4, skill: 0, trait: 'Maul' },
    Tortoise: { emoji: '🐢', move: 3, speed: 0, str: 3, skill: 0, trait: 'Shell' },
    Cat: { emoji: '🐈', move: 5, speed: 3, str: 1, skill: 2, trait: 'Nine Lives' },
    Bee: { emoji: '🐝', move: 5, speed: 3, str: 0, skill: 0, trait: 'Pester' }
  });
  const TRAITS = Object.freeze({
    Rabbit: 'Sprint: once per match, add 2 squares to one Move.',
    Fox: 'Sneaky: add 1 to a dodge roll.',
    Bear: 'Maul: add 1 to an Ouch roll Bear causes.',
    Tortoise: 'Shell: subtract 2 from an Ouch roll against Tortoise.',
    Cat: 'Nine Lives: an Out result becomes Knocked Out.',
    Bee: 'Pester: rivals starting beside Bee must dodge. Flight lets Bee fly over players.'
  });
  const FORMATIONS = {
    Balanced: { Rabbit: [2, 4], Fox: [3, 6], Bear: [3, 8], Tortoise: [2, 7], Cat: [3, 3] },
    Wide: { Rabbit: [3, 2], Fox: [2, 8], Bear: [4, 5], Tortoise: [2, 5], Cat: [3, 9] },
    Central: { Rabbit: [4, 5], Fox: [3, 4], Bear: [5, 6], Tortoise: [3, 7], Cat: [4, 3] },
    Defensive: { Rabbit: [2, 3], Fox: [2, 7], Bear: [3, 5], Tortoise: [1, 6], Cat: [3, 8] },
    Aggressive: { Rabbit: [5, 3], Fox: [4, 7], Bear: [5, 5], Tortoise: [4, 6], Cat: [5, 8] }
  };
  const directions = [-1, 0, 1].flatMap(dc => [-1, 0, 1].filter(dr => dc || dr).map(dr => [dc, dr]));
  const name = a => `${a.team[0].toUpperCase()}${a.team.slice(1)} ${a.type}`;
  const inBounds = (c, r) => c >= 1 && c <= COLS && r >= 1 && r <= ROWS;
  const distance = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
  const other = team => team === 'purple' ? 'green' : 'purple';
  const byId = (s, id) => s.animals.find(a => a.id === id);
  const at = (s, c, r) => s.animals.find(a => a.c === c && a.r === r && (a.status === 'normal' || a.status === 'stunned'));
  const carrier = s => byId(s, s.ball.carrierId);
  const inGoal = (a, c = a.c) => c === (a.team === 'purple' ? COLS : 1);
  const scoreTeam = s => { const a = carrier(s); return a && inGoal(a) ? a.team : null; };
  // The same 36 pairs are inspected many times during route comparisons.
  const sums = Array.from({length:36},(_,i)=>2+Math.floor(i/6)+i%6);
  const odds = Array.from({length:13},(_,n)=>sums.filter(sum=>sum>=n).length/36);
  const diceChance = needed => needed<=2 ? 1 : needed>12 ? 0 : odds[Math.ceil(needed)];
  const rollSpec = (label, target, modifier = 0) => ({ label, target, modifier, needed: target - modifier, chance: diceChance(target - modifier) });
  const pickupSpec = type => rollSpec('Pickup', 8, STATS[type].skill);
  const pickupFor = (a, c = a.c, surprise = false) => ({ ...pickupSpec(a.type), actorId:a.id, c, surprise });
  const PASS_BANDS = [
    { type:'Hand-off', min:1, max:1, target:7, scatter:0 },
    { type:'Short pass', min:2, max:4, target:8, scatter:1 },
    { type:'Medium pass', min:5, max:6, target:9, scatter:2 },
    { type:'Long pass', min:7, max:8, target:10, scatter:3 }
  ];
  function passPreview(s, passerId, receiverId) {
    const passer = byId(s, passerId), receiver = byId(s, receiverId);
    if (!passer || !receiver || passer.id === receiver.id || passer.team !== receiver.team || receiver.status !== 'normal' || s.ball.carrierId !== passer.id) return null;
    const d = distance(passer, receiver);
    const band = PASS_BANDS.find(b => d >= b.min && d <= b.max);
    if (!band) return null;
    const throwRoll = d > 1 ? { ...rollSpec('Throw', band.target, STATS[passer.type].skill), actorId:passerId, receiverId } : null;
    const catchRoll = rollSpec('Catch', band.target, STATS[receiver.type].skill);
    return { passerId, receiverId, distance: d, type: band.type, throwRoll, catchRoll: { ...catchRoll, receiverId, passType: band.type }, scatter: band.scatter, chance: (throwRoll ? throwRoll.chance : 1) * catchRoll.chance, receiverCanMove: receiver.team === s.turn && !receiver.acted && receiver.status === 'normal' && s.plays > 1, receiverActed: receiver.acted, scoresOnCatch: inGoal(receiver) };
  }
  // Five fixed slots per formation. Picking one reserve uniquely specifies the five starters.
  function newGame(random = Math.random, { purple = 'Bee', green = 'Bee' } = {}) {
    const reserves = { purple, green };
    for (const type of Object.values(reserves)) {
      if (!Object.keys(STATS).includes(type)) throw new RangeError('Unknown reserve');
    }
    const keys = Object.keys(FORMATIONS), formation = keys[Math.floor(random() * keys.length)];
    const animals = [];
    for (const [slot, [c, r]] of Object.entries(FORMATIONS[formation])) {
      for (const team of ['purple', 'green']) {
        const type = reserves[team] === slot ? 'Bee' : slot;
        animals.push({ id: `${team}-${type}`, team, type, c: team === 'purple' ? c : COLS+1-c, r,
          status: 'normal', acted: false, sprintUsed: false, stunWaited: false });
      }
    }
    const opening = `${formation} formation. Purple scores at column 15; Green scores at column 1.`;
    return { animals, formation, reserves, ball: { c: 8, r: random() < .5 ? 5 : 6, carrierId: null }, lastScatter: null, turn: random() < .5 ? 'purple' : 'green', plays: PLAYS, activeId: null, moved: false, actedAction: false, selectedId: null, previewId: null, mode: null, pending: [], lastRoll: null, resultNote: '', log: [opening], story: [{ group: 0, text: opening }], storyGroup: 0, playNumber: 0, winner: null };
  }
  function addLog(s, message) { s.log.unshift(message); if (s.log.length > 70) s.log.length = 70; s.story ||= []; s.story.push({ group: s.storyGroup || 0, text: message }); if (s.story.length > 90) s.story.shift(); }
  function legalActor(s, id) { const a = byId(s, id); return a && !s.winner && !s.pending.length && a.team === s.turn && a.status === 'normal' && !a.acted && s.plays > 0 && (!s.activeId || s.activeId === id) ? a : null; }
  function select(s, id) {
    if (s.pending.length || s.winner) return false;
    const a = byId(s, id);
    if (!a || (s.activeId && s.activeId !== id)) return false;
    s.selectedId = id; s.previewId = null; s.mode = null; return true;
  }
  function availableReceivers(s, id) { return s.animals.filter(a => passPreview(s, id, a.id)); }
  function canMove(s, id) { return !!legalActor(s, id) && !s.moved; }
  function canAct(s, id) { return !!legalActor(s, id) && !s.actedAction; }
  function reachable(s, id, bonus = 0) {
    const a = byId(s, id); if (!a || !canMove(s, id)) return [];
    const limit = STATS[a.type].move + (a.sprintActive ? 2 : bonus), found = new Set([`${a.c},${a.r}`]), queue = [{ c: a.c, r: a.r, steps: 0 }], out = [];
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i]; if (p.steps >= limit) continue;
      for (const [dc, dr] of directions) {
        const c = p.c + dc, r = p.r + dr, key = `${c},${r}`;
        if (!inBounds(c, r) || found.has(key)) continue;
        const occupied = at(s, c, r);
        const looseBall = !s.ball.carrierId && s.ball.c === c && s.ball.r === r;
        found.add(key);
        if (!occupied && !(looseBall && s.actedAction)) out.push({ c, r });
        if (a.type === 'Bee' || (!occupied && !looseBall)) queue.push({ c, r, steps: p.steps + 1 });
      }
    }
    return out;
  }
  function adjacentEnemies(s, a) { return s.animals.filter(b => b.team !== a.team && (b.status === 'normal' || b.status === 'stunned') && distance(a, b) === 1); }
  function dodgeAtStart(s, a) {
    // Stunned neighbours still occupy squares and can be tackled, but cannot mark.
    const enemies = adjacentEnemies(s, a).filter(b => b.status === 'normal');
    const bee = enemies.find(b => b.type === 'Bee');
    if (!bee && enemies.length < 2) return null;
    const speed = STATS[a.type].speed;
    const sneaky = a.type === 'Fox' ? 1 : 0;
    return { ...rollSpec('Dodge', 8, speed + sneaky), speed, sneaky, pesterId: bee?.id,
      reason: bee ? `Bee is pestering ${a.type}!` : `${enemies.length} opponents nearby.` };
  }
  function movePreview(s, id, c, r, bonus = 0) {
    const a = byId(s, id);
    if (!a || !reachable(s, id, bonus).some(p => p.c === c && p.r === r)) return null;
    const risk = dodgeAtStart(s, a);
    const dodge = risk && { ...risk, actorId:id, c, r };
    const pickupRoll = !s.ball.carrierId && s.ball.c === c && s.ball.r === r ? pickupFor(a,c) : null;
    return { c, r, dodge, pickupRoll, needsConfirmation: !!(dodge || pickupRoll), scores: (s.ball.carrierId === id || !!pickupRoll) && inGoal(a,c) };
  }

  // A legal scoring route now, including any resources or roll it still requires.
  function scoringRun(s, id) {
    const a = byId(s,id);
    if (s.ball.carrierId !== id || !canMove(s,id)) return null;
    const goal = p => inGoal(a,p.c);
    let destination = reachable(s,id).find(goal);
    const sprint = !destination;
    if (sprint && a.type === 'Rabbit' && !a.sprintUsed) destination = reachable(s,id,2).find(goal);
    return destination ? { destination, sprint, dodge:dodgeAtStart(s,a) } : null;
  }

  // Only use a legal preview or queued task. Never inspect a previous or future die.
  function rollStakes(s, spec = s.pending[0]?.spec) {
    const ordinary = { level:'ordinary' };
    if (!spec || s.winner) return ordinary;
    const actor = byId(s,spec.actorId || spec.receiverId);
    if (!actor || actor.status !== 'normal') return ordinary;
    const info = { actorId:actor.id, team:actor.team, label:spec.label, needed:spec.needed };
    const win = { ...info, level:'match' }, chance = { ...info, level:'critical' };
    switch (spec.label) {
      case 'Throw': {
        const receiver = byId(s,spec.receiverId);
        if (inGoal(receiver)) return { ...chance, receiverId:receiver.id };
        break;
      }
      case 'Catch': {
        if (inGoal(actor)) return win;
        // Assume a catch and finish the passer's play without moving another piece.
        const next = { ...s, ball:{carrierId:actor.id}, plays:s.plays-1, activeId:null,
          pending:[], moved:false, actedAction:false };
        const run = scoringRun(next,actor.id);
        if (run) return { ...chance, run };
        break;
      }
      case 'Dodge':
        if (!inGoal(actor,spec.c)) break;
        if (s.ball.carrierId === actor.id) return win;
        if (!s.ball.carrierId && s.ball.c === spec.c && s.ball.r === spec.r) return chance;
        break;
      case 'Pickup':
        if (inGoal(actor,spec.c)) return { ...win, surprise:spec.surprise };
        break;
    }
    return ordinary;
  }
  function startPlay(s, id) { if (!s.activeId) { s.activeId = id; s.playNumber = (s.playNumber || 0) + 1; s.storyGroup = (s.storyGroup || 0) + 1; addLog(s, `Play ${s.playNumber}: ${name(byId(s, id))}`); } s.selectedId = id; s.previewId = null; s.mode = null; }
  function finish(s) {
    if (!s.activeId || s.pending.length || s.winner) return false;
    byId(s, s.activeId).acted = true; s.plays--; s.activeId = null; s.selectedId = null; s.previewId = null; s.moved = false; s.actedAction = false; s.mode = null;
    if (s.plays <= 0) endTurn(s); else addLog(s, `${s.turn} has ${s.plays} plays left.`);
    return true;
  }
  function maybeFinish(s) {
    if (s.winner || s.pending.length || !s.activeId) return;
    const a = byId(s, s.activeId);
    if (a.status !== 'normal' || (s.moved && (s.actedAction || (!adjacentEnemies(s, a).length && (s.ball.carrierId !== a.id || !availableReceivers(s, a.id).length))))) finish(s);
  }
  function setScore(s, cause) { const team = scoreTeam(s); if (team) { s.winner = team; s.scoreCause = cause; s.pending.length = 0; addLog(s, `${team.toUpperCase()} SCORES! ${name(carrier(s))} reaches the scoring column.`); } return !!team; }
  function queueRoll(s, title, spec, effect) { s.pending.push({ title, spec, effect }); }
  function roll(s, d1, d2, random = Math.random) {
    if (!s.pending.length) return false;
    d1 ??= 1 + Math.floor(random() * 6); d2 ??= 1 + Math.floor(random() * 6);
    if (![d1, d2].every(d => Number.isInteger(d) && d >= 1 && d <= 6)) return false;
    const task = s.pending.shift(), total = d1 + d2, success = task.spec.target === null ? null : total + task.spec.modifier >= task.spec.target;
    s.lastRoll = { ...task.spec, title: task.title, d1, d2, total, success };
    s.resultNote = '';
    addLog(s, `${task.title}: ${d1} + ${d2}${task.spec.modifier ? ` ${task.spec.modifier >= 0 ? '+' : '−'} ${Math.abs(task.spec.modifier)}` : ''} = ${total + task.spec.modifier}${task.spec.target === null ? '.' : `; needs ${task.spec.target}+. ${success ? 'Success' : 'Miss'}.`}`);
    task.effect({ d1, d2, total, success }, random);
    return true;
  }
  function scatterSpots(c,r,radius) {
    const spots = [];
    for (let x = c - radius; x <= c + radius; x++) for (let y = r - radius; y <= r + radius; y++) if (inBounds(x, y) && (x !== c || y !== r)) spots.push({ c: x, r: y });
    return spots;
  }
  function scatter(s, c, r, radius, random = Math.random, after = () => {}) {
    s.ball.carrierId = null;
    const spots = scatterSpots(c,r,radius);
    const first = spots[Math.floor(random() * spots.length)] || { c, r };
    let dest = first;
    const firstOccupant = at(s, first.c, first.r);
    if (firstOccupant?.status === 'stunned') {
      const eligible = spots.filter(p => at(s, p.c, p.r)?.status !== 'stunned');
      if (eligible.length) dest = eligible[Math.floor(random() * eligible.length)];
      else {
        const open = [];
        for (let x = 1; x <= COLS; x++) for (let y = 1; y <= ROWS; y++) if (!at(s, x, y)) open.push({ c: x, r: y });
        open.sort((a, b) => Math.max(Math.abs(a.c - c), Math.abs(a.r - r)) - Math.max(Math.abs(b.c - c), Math.abs(b.r - r)));
        dest = open[0] || { c, r };
      }
      addLog(s, `The ball bounces off stunned ${name(firstOccupant)}. They cannot pick it up.`);
    }
    s.ball.c = dest.c; s.ball.r = dest.r;
    const direction = dest.c === c && dest.r === r ? 'back' : dest.c > c ? 'right' : dest.c < c ? 'left' : dest.r > r ? 'upfield' : 'downfield';
    s.lastScatter = { from: { c, r }, to: { c: dest.c, r: dest.r }, direction };
    addLog(s, `The ball bounces ${direction === 'back' ? 'back' : direction} to (${dest.c}, ${dest.r}). Look for the glowing ball on the pitch.`);
    const hit = at(s, dest.c, dest.r);
    if (hit && hit.status === 'normal') pickup(s, hit, true, after, random); else after();
  }
  function pickup(s, a, surprise, after = () => {}, random = Math.random) {
    if (a.status === 'stunned') {
      addLog(s, `The ball bounces off stunned ${name(a)}. They cannot pick it up.`);
      scatter(s, a.c, a.r, 1, random, after);
      return;
    }
    queueRoll(s, `${name(a)} ${surprise ? 'surprise pickup' : 'pickup'}`, pickupFor(a,a.c,surprise), (result, rng) => {
      if (result.success) {
        s.ball.carrierId = a.id; s.lastScatter = null; addLog(s, `${name(a)} has the ball${surprise ? ' from a surprise pickup' : ''}.`);
        s.resultNote = `${a.type} has the ball!`;
        if (setScore(s, 'pickup')) return;
        after();
      } else {
        s.resultNote = `${a.type} fumbles! The ball scatters${result.d1 === 1 && result.d2 === 1 ? ' up to two squares' : ''}.`;
        if (result.d1 === 1 && result.d2 === 1) addLog(s, `${name(a)} bends down with all the grace of a wardrobe. Double one!`);
        if (!surprise) s.actedAction = true;
        scatter(s, a.c, a.r, result.d1 === 1 && result.d2 === 1 ? 2 : 1, rng, () => { if (!surprise) finish(s); after(); });
      }
    });
  }
  function move(s, id, c, r) {
    const a = legalActor(s, id);
    const preview = a && movePreview(s, id, c, r);
    if (!preview) return false;
    startPlay(s, id);
    const arrive = () => {
      a.c = c; a.r = r; s.moved = true; addLog(s, `${name(a)} moves to (${c}, ${r}).`);
      if (setScore(s, 'run')) return;
      if (!s.ball.carrierId && s.ball.c === c && s.ball.r === r) pickup(s, a, false, () => maybeFinish(s)); else maybeFinish(s);
    };
    if (preview.dodge) {
      addLog(s, preview.dodge.reason);
      queueRoll(s, `${name(a)} dodge`, preview.dodge, (result, rng) => {
        if (result.success) { s.resultNote = `${a.type} dodges clear!`; arrive(); } else { s.resultNote = `${a.type} fails the dodge and is stunned.`; addLog(s, `${name(a)} trips while dodging.`); stun(s, a, rng, () => maybeFinish(s)); }
      });
    } else arrive();
    return true;
  }
  function stun(s, a, random, after = () => {}) { s.lastRoll.injury = 'stunned'; a.status = 'stunned'; a.stunWaited = false; addLog(s, `${name(a)} is Stunned.`); if (s.ball.carrierId === a.id) scatter(s, a.c, a.r, 1, random, after); else after(); }
  function previewPass(s, receiverId) {
    const a = legalActor(s, s.selectedId), p = a && canAct(s, a.id) && passPreview(s, a.id, receiverId);
    if (!p) return null;
    s.mode = 'pass'; s.previewId = receiverId; return p;
  }
  function pass(s) {
    const p = s.previewId && s.selectedId && passPreview(s, s.selectedId, s.previewId);
    if (!p || !canAct(s, p.passerId)) return false;
    const passer = byId(s, p.passerId), receiver = byId(s, p.receiverId);
    startPlay(s, passer.id); s.actedAction = true; s.mode = null;
    addLog(s, `${name(passer)} aims a ${p.type.toLowerCase()} at ${name(receiver)}.`);
    const catchBall = () => queueRoll(s, `${name(receiver)} catch`, p.catchRoll, (result, rng) => {
      if (result.success) { s.ball.carrierId = receiver.id; s.lastScatter = null; s.resultNote = `${receiver.type} catches the ball!`; addLog(s, `${name(receiver)} catches the ball.`); if (setScore(s, 'catch')) return; maybeFinish(s); }
      else {
        const doubleOne = result.total === 2;
        s.resultNote = doubleOne ? `${receiver.type} drops it! Stunned. Scatter up to 2 squares.` :
          `${receiver.type} drops it! Scatter 1 square.`;
        if (doubleOne) stun(s, receiver, rng);
        scatter(s, receiver.c, receiver.r, doubleOne ? 2 : 1, rng, () => maybeFinish(s));
      }
    });
    if (p.throwRoll) queueRoll(s, `${name(passer)} throw`, p.throwRoll, (result, rng) => {
      if (result.success) { s.resultNote = `${passer.type}’s throw is on target!`; catchBall(); }
      else {
        s.resultNote = `${passer.type} misses! Scatter ${p.scatter===1 ? '1 square' : 'up to '+p.scatter+' squares'}.`;
        addLog(s, s.resultNote);
        scatter(s, receiver.c, receiver.r, p.scatter, rng, () => maybeFinish(s));
      }
    }); else catchBall();
    return true;
  }
  function tacklePreview(s, attackerId, defenderId) {
    const a = byId(s, attackerId), d = byId(s, defenderId);
    if (!a || !d || a.team === d.team || distance(a, d) !== 1 || (d.status !== 'normal' && d.status !== 'stunned')) return null;
    const spec = rollSpec('Tackle', 8, STATS[a.type].str - STATS[d.type].str);
    const c = d.c + Math.sign(d.c - a.c), r = d.r + Math.sign(d.r - a.r);
    return { spec, push: inBounds(c, r) && !at(s, c, r) ? { c, r } : null, blockedBy: !inBounds(c, r) ? 'the edge of the pitch' : at(s, c, r) ? name(at(s, c, r)) : null, weakRisk: STATS[a.type].str < STATS[d.type].str };
  }
  function tackle(s, defenderId) {
    const a = legalActor(s, s.selectedId), d = byId(s, defenderId), p = a && canAct(s, a.id) && tacklePreview(s, a.id, defenderId);
    if (!p) return false;
    startPlay(s, a.id); s.actedAction = true;
    queueRoll(s, `${name(a)} tackles ${name(d)}`, p.spec, (result, rng) => {
      if (!result.success) {
        if (STATS[a.type].str < STATS[d.type].str && result.total <= 4) { s.resultNote = `${a.type} bounces off ${d.type} and is stunned!`; stun(s, a, rng, () => maybeFinish(s)); }
        else { s.resultNote = `${a.type} misses the tackle on ${d.type}.`; addLog(s, s.resultNote); maybeFinish(s); } return;
      }
      const from = { c: d.c, r: d.r }, hadBall = s.ball.carrierId === d.id;
      s.resultNote = `${a.type} makes the tackle! ${p.push ? `${d.type} is pushed back.` : `${d.type} hits ${p.blockedBy}.`}`;
      if (p.push) { d.c = p.push.c; d.r = p.push.r; addLog(s, `${name(d)} is pushed to (${d.c}, ${d.r}).`); }
      else addLog(s, `${name(d)} hits an obstacle and stays put.`);
      const afterBall = () => {
        const afterOuch = () => maybeFinish(s);
        if (result.total + p.spec.modifier >= 11 || (result.d1 === 6 && result.d2 === 6)) {
          const mod = (a.type === 'Bear' ? 1 : 0) - (d.type === 'Tortoise' ? 2 : 0);
          const reasons = [a.type === 'Bear' ? 'Bear’s Maul +1' : null, d.type === 'Tortoise' ? 'Tortoise’s Shell −2' : null].filter(Boolean);
          queueRoll(s, `${name(d)} Ouch`, { label: 'Ouch', target: null, modifier: mod, needed: null, chance: null, reason: reasons.join(' and ') }, (ouch, random) => {
            const value = ouch.total + mod;
            if (value >= 9) { d.status = value >= 12 && d.type !== 'Cat' ? 'out' : 'ko'; s.lastRoll.injury = d.status; s.resultNote = value >= 12 && d.type === 'Cat' ? 'Nine Lives! Cat is knocked out instead of being out for the match.' : `${d.type} is ${d.status === 'ko' ? 'knocked out' : 'out for the match'}.`; addLog(s, s.resultNote); if (s.ball.carrierId === d.id) scatter(s, d.c, d.r, 1, random, afterOuch); else afterOuch(); }
            else if (value >= 6) {
              s.resultNote = `${d.type} is stunned by the big hit.`;
              stun(s, d, random, afterOuch);
            } else {
              s.lastRoll.stillStunned = d.status === 'stunned';
              s.resultNote = s.lastRoll.stillStunned ? `No new injury. ${d.type} stays stunned.` : `${d.type} shakes off the hit.`;
              addLog(s, s.resultNote);
              afterOuch();
            }
          });
        } else afterOuch();
      };
      if (hadBall) scatter(s, from.c, from.r, 1, rng, afterBall);
      else if (!s.ball.carrierId && s.ball.c === d.c && s.ball.r === d.r) pickup(s, d, true, afterBall, rng);
      else afterBall();
    });
    return true;
  }
  function sprint(s, id) { const a = legalActor(s, id); if (!a || a.type !== 'Rabbit' || a.sprintUsed || s.moved) return false; startPlay(s, id); a.sprintUsed = true; a.sprintActive = true; addLog(s, `${name(a)} sprints: +2 Move this play.`); return true; }
  function endTurn(s) {
    if (s.pending.length || s.winner) return false;
    s.turn = other(s.turn); s.plays = PLAYS; s.activeId = null; s.selectedId = null; s.previewId = null; s.mode = null; s.moved = false; s.actedAction = false;
    s.storyGroup = (s.storyGroup || 0) + 1;
    addLog(s, `${s.turn.toUpperCase()} turn: 3 plays.`);
    for (const a of s.animals.filter(a => a.team === s.turn)) {
      a.acted = false; a.sprintActive = false;
      if (a.status === 'stunned') { if (a.stunWaited) { a.status = 'normal'; a.stunWaited = false; addLog(s, `${name(a)} recovers.`); } else { a.acted = true; a.stunWaited = true; } }
      if (a.status === 'ko') queueRoll(s, `${name(a)} KO return`, rollSpec('KO return', 8), result => {
        s.resultNote = result.success ? `${a.type} returns! Can play next turn.` : `${a.type} stays on the bench.`;
        if (result.success) {
          const cols = a.team === 'purple' ? [1, 2, 3] : [15, 14, 13];
          const spot = cols.flatMap(c => Array.from({ length: ROWS }, (_, i) => ({ c, r: i + 1 }))).find(p => !at(s, p.c, p.r) && (s.ball.carrierId || s.ball.c !== p.c || s.ball.r !== p.r));
          if (spot) { a.c = spot.c; a.r = spot.r; a.status = 'normal'; a.acted = true; addLog(s, `${name(a)} returns and has acted this turn.`); }
        }
      });
    }
    return true;
  }
  return { COLS, ROWS, PLAYS, adjacentEnemies, dodgeAtStart, scoringRun, rollStakes, STATS, TRAITS, FORMATIONS, PASS_BANDS, pickupSpec, newGame, byId, at, carrier, scoreTeam, distance, diceChance, rollSpec, passPreview, availableReceivers, tacklePreview, movePreview, select, canMove, canAct, reachable, move, previewPass, pass, tackle, sprint, finish, endTurn, roll, scatter, scatterSpots };
});
