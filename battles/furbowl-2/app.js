(() => {
  'use strict';
  const R = window.FurbowlRules, sound = window.FurbowlSound;
  const $ = id => document.getElementById(id);
  const modal = document.querySelector('dialog');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cap = text => text[0].toUpperCase() + text.slice(1);
  const player = a => `${cap(a.team)} ${a.type}`;
  const pct = chance => Math.round(chance * 100) + '%';
  const signed = n => (n < 0 ? '−' : '+') + Math.abs(n);
  const spot = p => `${p.c},${p.r}`;
  const goal = team => team === 'purple' ? 'right' : 'left';
  const byId = id => R.byId(game, id);
  const selected = () => byId(game.selectedId);
  const eligible = () => game.animals.filter(a => R.canMove(game,a.id) || R.canAct(game,a.id));
  const faces = [[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
  let game, decision, rolling, handover, showResult, comment, formation, lockUntil = 0;
  let live, rollTimer, nearMiss;
  // Face changes in milliseconds. The last entry stops the dice, not the roll lock.
  const tumbleTimesMs = {
    ordinary: [0,37,81,132,190,255,327,406,526],
    difficult: [0,37,81,132,190,255,327,406,492,585,685,895],
    critical: [0,48,103,165,235,315,405,510,630,765,915,1080,1250],
    match: [0,56,120,195,275,365,460,555,660,775,900,1030,1170,1320,1480,1640,1810,2000]
  };
  const settledPauseMs = { ordinary:200, critical:750, match:1500 };
  const button = (id, text, cls='') => `<button id="${id}" class="${cls}">${text}</button>`;
  const cancel = () => button('cancel', 'Back', 'secondary');
  const portrait = a => `<span class="portrait ${a.team}">${art(a.type)}</span>`;
  const hint = text => `<p id="advice">${text}</p>`;
  const block = (lead, choices='') => `<div class="lead">${lead}</div><div class="choices">${choices}</div>`;

  let difficulty, intent, quip=0;
  const computer = () => !!difficulty && game?.turn==='green' && !game.winner;
  const watching = () => computer() && !rolling && !modal.open && !document.hidden && $('lineup').hidden;
  // Planning is independent of the playback clock. Only a complete preview
  // or a pending follow-up may cross the pupil-controlled boundary.
  const playbackMs = {select:1100, move:1650, risk:2600, result:2600, travel:540, opening:1250};
  let auto=false, reviewedRoll=null;
  function stage(cmd) {
    if (!watching()) return;
    reviewedRoll=game.lastRoll;
    if (cmd.kind==='finish' || cmd.kind==='end') return changeTurn(cmd.kind==='end');
    const a=byId(cmd.actor);
    if (!a || !R.select(game,cmd.actor)) return changeTurn(!game.activeId);
    intent=cmd;
    game.mode=cmd.kind==='move' ? (cmd.sprint?'sprint':'move') : cmd.kind;
    if (auto) render();
    else showPlan();
  }
  function showPlan() {
    const {kind,actor,target,c,r,sprint}=intent;
    const p=kind==='move' ? R.movePreview(game,actor,c,r,sprint?2:0) :
      kind==='pass' ? R.previewPass(game,target) : R.tacklePreview(game,actor,target);
    if (!p) {
      intent=null;
      return changeTurn(!game.activeId);
    }
    preview(kind,p,target,sprint);
  }
  function playStep() {
    if (!watching() || performance.now()<lockUntil) return;
    if (game.pending.length) roll();
    else if (decision) commit();
  }
  function pace() {
    dugout.cancel();
    if (!watching()) return;
    const wait = (ms,fn) => dugout.schedule(ms,()=>{ if (watching()) fn(); });
    if (game.pending.length || decision) {
      if (!auto) return;
      const safe = decision?.kind==='move' && !decision.preview.needsConfirmation;
      return wait(safe ? playbackMs.move : playbackMs.risk,playStep);
    }
    if (intent) return wait(auto ? playbackMs.select : 0,showPlan);
    let delay=playbackMs.travel;
    if (auto && showResult && reviewedRoll!==game.lastRoll) delay=playbackMs.result;
    else if (!showResult && game.plays===R.PLAYS && !game.activeId) delay=playbackMs.opening;
    wait(delay,()=>dugout.think(game,difficulty,stage));
  }
  function playbackControls() {
    $('playback').hidden=!computer();
    $('step').setAttribute('aria-pressed',String(!auto));
    $('auto').setAttribute('aria-pressed',String(auto));
    if ($('watch')) $('watch').hidden=auto;
  }
  $('playback').onclick=e=>{
    const b=e.target.closest('button');
    if (!computer() || !b || modal.open || auto===(b.id==='auto')) return;
    auto=b.id==='auto';
    // Do not rebuild the board, dice or decision on a playback change.
    playbackControls();
    if (!rolling) pace();
  };
  modal.addEventListener('close',pace);
  document.addEventListener('visibilitychange',pace);

  function watch(label) {
    return button('watch',art('next')+' Watch '+label,'primary');
  }
  function coachCard(a) {
    const level=lineup.levels[difficulty];
    const owl = `<div class="coach-badge">${portrait({type:'Hoot',team:'green'})}
      <strong class="kicker">Coach Hoot · ${level}</strong></div>`;
    if (!intent) {
      if (showResult) return block(result(),owl+hint('Reading the pitch…'));
      return block(`<div class="hero">${art('Hoot')}</div><h2>Coach Hoot</h2>`,
        `<strong class="kicker">Green · ${level}</strong>`+hint(eligible().length ? game.plays===3 && !game.activeId ?
          dugout.quips[quip%dugout.quips.length] : 'Reading the pitch…' : 'Nobody free. Over to Purple.'));
    }
    const b=byId(intent.target);
    const title = intent.kind==='move' ? `${a.type} · ${intent.sprint?'Sprint':'Move'}` :
      intent.kind==='pass' ? `${a.type} → ${b.type}` : `${a.type} vs ${b.type}`;
    const p=decision?.preview;
    let info='', verb=intent.kind, advice=dugout.plan(intent,a,R.carrier(game));
    if (p) {
      if (intent.kind==='move') {
        info=`<p>Column ${p.c} · Row ${p.r}${p.dodge?' · '+p.dodge.reason:''}</p>`;
        verb=p.dodge?'dodge':p.pickupRoll?'pick up':intent.sprint?'sprint':'move';
      }
      if (intent.kind==='pass') {
        info=`<p>${p.type} · <b class="gold">${pct(p.chance)} complete</b></p>`;
        if (!p.throwRoll) {
          verb='hand off';
          advice='One square apart. Only '+b.type+' needs to roll.';
        }
      }
      if (intent.kind==='tackle') {
        info=`<p>${p.push?'Push to '+spot(p.push):'Push blocked'}</p>`;
        if (p.weakRisk) advice='Risky hit. On 4 or less, '+a.type+' is stunned.';
      }
      info+=[p.dodge,p.pickupRoll,p.throwRoll,p.catchRoll,p.spec].filter(Boolean).map(target).join('');
    }
    const plan=`<h3>${title}</h3>`+info;
    const faces=`<div class="vs">${portrait(a)}${b?art('next')+portrait(b):''}</div>`;
    const action=p ? watch(a.type+' '+verb) : '';
    return showResult ? block(result(),'<div id="next">'+plan+'</div>'+hint(advice)+action) :
      block(faces+plan,owl+hint(advice)+action);
  }

  function stopPresentation() {
    dugout.cancel();
    dugout.stop();
    intent=null;
    difficulty=null;
    reviewedRoll=null;
    clearTimeout(rollTimer);
    live = null;
    nearMiss = rolling = false;
    sound.stop();
    document.querySelector('main').getAnimations?.({subtree:true}).forEach(a=>a.cancel());
  }
  function chooseTeams() {
    stopPresentation();
    auto=false;
    lineup.open(kickoff);
  }
  function reset(state, level) {
    stopPresentation();
    difficulty=level;
    if (difficulty) quip++;
    lineup.close();
    game = state;
    formation = game.formation;
    decision = null;
    handover = rolling = false;
    showResult = !!state.lastRoll;
    lockUntil = 0;
    const soloKick = difficulty && (computer() ? 'Green kicks off! Hoot attacks left. You’re Purple, heading right.' :
      'You kick off for Purple! Take the ball to the right. Hoot’s defending.');
    comment = soloKick || `${cap(game.turn)} kicks off! Get the ball to the ${goal(game.turn)} end zone. First touchdown wins!`;
    render();
  }
  function kickoff(reserves,level) {
    reset(R.newGame(Math.random,reserves),level);
    sound.startWhistle();
  }

  function options(a) {
    const action = R.canAct(game,a.id);
    return {
      move: R.canMove(game,a.id),
      pass: action && game.ball.carrierId === a.id && R.availableReceivers(game,a.id).length > 0,
      tackle: action && R.adjacentEnemies(game,a).length > 0,
      sprint: R.canMove(game,a.id) && a.type === 'Rabbit' && !a.sprintUsed
    };
  }

  function ballPosition() {
    // A successful throw puts the ball in flight until the catch resolves.
    const task = game.pending[0];
    if (task?.spec.label === 'Catch') return byId(task.spec.receiverId);
    return R.carrier(game) || game.ball;
  }

  function board() {
    const a = selected(), ball = ballPosition();
    const locked = !!(game.pending.length || handover || game.winner);
    const moving = !locked && a && ['move','sprint'].includes(game.mode);
    const moves = new Set(moving ? R.reachable(game,a.id).map(spot) : []);
    const extra = new Set(moving && game.mode === 'sprint' ? R.reachable(game,a.id,2).map(spot) : []);
    const dodge = moving && R.dodgeAtStart(game,a);
    const push = decision?.kind === 'tackle' && decision.preview.push;
    const html = [];
    for (let r=R.ROWS;r>=1;r--) for (let c=1;c<=R.COLS;c++) {
      const key = spot({c,r}), b = R.at(game,c,r);
      const hasBall = ball.c === c && ball.r === r;
      const classes = ['cell'];
      const desc = [`Column ${c}, row ${r}`];
      if (c===1 || c===15) {
        const team = c===1?'green':'purple';
        classes.push('goal-'+team);
        desc.push(cap(team)+' scores');
      }
      if (moves.has(key) || extra.has(key)) {
        classes.push('reachable');
        if (!moves.has(key)) { classes.push('extra'); desc.push('Sprint'); }
        if (dodge || hasBall) { classes.push('risk'); desc.push('roll required'); }
        if ((a.team==='purple'? c===15 : c===1) && (a.id===game.ball.carrierId || hasBall)) classes.push('scoring');
      }
      if (b) {
        if (dodge?.pesterId===b.id) { classes.push('pest'); desc.push('Pester forces a dodge'); }
        desc.push(player(b), b.status!=='normal' ? b.status : b.acted?'acted':'ready');
        if (b===a && !locked) classes.push('selected');
        if (a && game.mode==='pass' && R.passPreview(game,a.id,b.id)) classes.push('pass-target');
        if (a && game.mode==='tackle' && R.tacklePreview(game,a.id,b.id)) classes.push('tackle-target');
        if (!a && !locked && R.canMove(game,b.id)) classes.push('ready');
      }
      if (decision && (decision.id ? decision.id===b?.id : spot(decision.preview)===key)) classes.push('target');
      if (push && spot(push)===key) classes.push('push');
      if (!game.ball.carrierId && game.lastScatter && spot(game.lastScatter.from)===key) classes.push('origin');
      if (hasBall) desc.push(game.pending[0]?.spec.label==='Catch' ? 'awaiting catch' :
        b && game.ball.carrierId === b.id ? 'ball carrier' : 'loose ball');
      const piece = b ? `<span data-piece="${b.id}" class="piece ${b.team} ${b.status==='stunned'?'stunned':b.acted?'acted':''}">${art(b.type)}</span>` : '';
      const football = hasBall ? `<span class="football ${b ? 'held' : ''}">${art('ball')}</span>` : '';
      html.push(`<button class="${classes.join(' ')}" data-c="${c}" data-r="${r}" aria-label="${desc.join(', ')}" ${locked || computer()?'disabled':''}>${piece}${football}</button>`);
    }
    $('board').innerHTML = html.join('');
    const dest = decision && (decision.id ? byId(decision.id) : decision.preview);
    const x = p => p.c*100-50, y = p => 1050-p.r*100;
    $('route').innerHTML = dest && decision.kind==='move' && computer() ?
      `<path d="M${x(a)} ${y(a)} L${x(dest)} ${y(dest)}"/>` : dest && decision.kind==='pass' ?
      `<path d="M${x(a)} ${y(a)} Q${(x(a)+x(dest))/2} ${(y(a)+y(dest))/2+(a.r+dest.r>10?105:-105)} ${x(dest)} ${y(dest)}"/>` : '';
    const carrier = R.carrier(game);
    const status = game.pending[0]?.spec.label==='Catch' ? `To ${ball.type}` : carrier ? player(carrier) :
      R.at(game,ball.c,ball.r) ? 'Pickup pending' : `Loose · ${ball.c}, ${ball.r}`;
    $('ball-status').innerHTML = `${art('ball')}<div><small>Football</small>${status}</div>`;
  }

  function snapshot() {
    return [...document.querySelectorAll('[data-piece],.football')].map(el =>
      [el.dataset.piece ? `[data-piece="${el.dataset.piece}"]` : '.football',el.getBoundingClientRect()]);
  }
  function animate(before) {
    if (reduced()) return;
    for (const [key,old] of before) {
      const el = document.querySelector(key);
      if (!el?.animate) continue;
      const rect = el.getBoundingClientRect(), dx = old.x-rect.x, dy = old.y-rect.y;
      if (Math.hypot(dx,dy)<4) continue;
      const football = key==='.football', flight = el.dataset.piece?.endsWith('-Bee');
      const frames = [
        {transform:`translate(${dx}px,${dy}px)`},
        {transform:`translate(${dx/2}px,${dy/2-(flight?38:football?32:12)}px) rotate(${football?180:-10}deg) scale(${flight?1.35:1.14})`},
        {transform:`rotate(${football?360:0}deg)`}
      ];
      el.animate(frames,{duration:football || flight?440:290,easing:'ease-out'});
    }
  }
  function resolve(before,turn) {
    intent=null;
    decision = null;
    if (game.winner) {
      dugout.stop();
      comment = booth.score(R.carrier(game).type,game.winner,showResult && game.lastRoll);
      sound.fanfare(); sound.cheer();
    } else if (game.turn!==turn) {
      handover = !difficulty;
      if (computer()) quip++;
      if (difficulty && !showResult) comment = computer() ? 'Green attacks left. Let’s see what Hoot’s spotted.' : 'Your turn! Take Purple to the right.';
      if (difficulty) lockUntil=performance.now()+350;
      sound.turnStart();
    } else if (game.activeId && !game.pending.length && R.canMove(game,game.activeId)) game.mode = 'move';
    render();
    animate(before);
  }
  function choose(id) {
    if (!R.select(game,id)) return;
    showResult = false;
    decision = null;
    if (R.canMove(game,id)) game.mode = 'move';
    render();
  }
  function preview(kind,preview,id=null,sprint=false) {
    decision = {kind,preview,id,sprint,since:performance.now()};
    if (!computer()) showResult = false;
    render();
  }
  function chooseCell(c,r) {
    if (computer() || game.pending.length || handover || game.winner || rolling || modal.open) return;
    const b = R.at(game,c,r), a = selected();
    if (a && !b && ['move','sprint'].includes(game.mode)) {
      if (decision?.kind==='move' && decision.preview.c===c && decision.preview.r===r) {
        if (performance.now()-decision.since>280) commit();
        return;
      }
      const ordinary = R.movePreview(game,a.id,c,r);
      const p = ordinary || (game.mode==='sprint' && R.movePreview(game,a.id,c,r,2));
      if (!p) return;
      if (p.needsConfirmation || !ordinary) preview('move',p,null,!ordinary);
      else {
        decision = {kind:'move',preview:p};
        commit();
      }
      return;
    }
    if (!b) return;
    if (game.mode==='pass') {
      const p = R.previewPass(game,b.id);
      if (p) preview('pass',p,b.id);
    } else if (game.mode==='tackle') {
      const p = R.tacklePreview(game,a.id,b.id);
      if (p) preview('tackle',p,b.id);
    } else choose(b.id);
  }
  function commit() {
    if (!decision || rolling) return;
    const {kind,preview:p,id,sprint} = decision;
    const a = selected(), before = snapshot(), turn = game.turn;
    if (kind==='move') {
      if (sprint && !R.sprint(game,a.id)) return;
      if (!R.move(game,a.id,p.c,p.r)) return;
    } else if (!(kind==='pass' ? R.pass(game) : R.tackle(game,id))) return;
    decision = null;
    showResult = false;
    if (game.pending.length && game.turn===turn) roll(before);
    else {
      sound.step();
      comment = sprint ? 'Pure carrot power!' : booth.move(a.type);
      resolve(before,turn);
    }
  }

  function roll(before = snapshot()) {
    if (rolling || !game.pending.length || performance.now()<lockUntil) return;
    rolling = true;
    showResult = false;
    const match = game, task = game.pending[0], turn = game.turn;
    const stakes = R.rollStakes(game);
    const difficult = task.spec.needed>=10 || task.spec.label==='Ouch';
    const times = tumbleTimesMs[stakes.level==='ordinary' && difficult ? 'difficult' : stakes.level];
    const pause = settledPauseMs[stakes.level];
    const decisive = stakes.level==='match';
    render(stakes);
    const atRoll = snapshot();
    animate(before);
    const randomFace = () => 1+Math.floor(Math.random()*6);
    const d1 = randomFace(), d2 = randomFace();
    const current = () => rolling && game===match && game.pending[0]===task;
    function reveal() {
      if (!current()) return;
      R.roll(game,d1,d2);
      const last = game.lastRoll;
      rolling = false;
      showResult = true;
      lockUntil = performance.now()+350;
      nearMiss = decisive && last.total === last.needed-1;
      if (last.injury) sound.injury();
      else if (nearMiss) sound.gasp();
      else if (last.success===false) sound.fail();
      else if (last.label==='Tackle') sound.tackle();
      else if (!game.winner) sound.success();
      if (!game.winner && last.success && (last.chance<=1/6 || last.total===12)) sound.cheer();
      comment = booth.reaction(last,stakes);
      resolve(atRoll,turn);
      if (!reduced() && last.label==='Tackle' && last.success) {
        $('field').animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:145});
      }
    }
    const start = performance.now();
    const dice = $('dice');
    function settle() {
      // Keep the pitch, target and booth exactly as they were. No outcome exists yet.
      dice.className = 'settled';
      dice.innerHTML = die(d1)+die(d2);
      dice.setAttribute('role','img');
      dice.setAttribute('aria-label',`Dice show ${d1} and ${d2}`);
      dice.removeAttribute('aria-hidden');
      rollTimer = setTimeout(reveal,pause);
    }
    function tumble(tick) {
      if (!current()) return;
      const elapsed = performance.now()-start;
      // Skip missed frames after a backgrounded tab instead of replaying old sounds.
      while (times[tick+1] <= elapsed) tick++;
      if (tick === times.length-1 || reduced()) return settle();
      for (const [i,die] of Array.from(dice.children).entries()) {
        if (die.classList.contains('landed')) continue;
        const land = decisive && i===0 && times[tick]>=1480;
        const face = land ? d1 : randomFace();
        die.dataset.face = face;
        die.innerHTML = pips(face);
        if (land) die.classList.add('landed');
      }
      if (decisive && [0,660,1170].includes(times[tick])) sound.heartbeat();
      if (stakes.level==='ordinary' || tick%2===0) sound.diceTick();
      rollTimer = setTimeout(()=>tumble(tick+1),start+times[tick+1]-performance.now());
    }
    tumble(0);
  }
  function pips(face) {
    return faces[face].map(i=>`<i style="grid-area:${Math.ceil(i/3)}/${(i-1)%3+1}"></i>`).join('');
  }
  function die(face) {
    return `<span class="die" data-face="${face}" aria-label="Die shows ${face}">${pips(face)}</span>`;
  }
  function why(spec) {
    const mod = signed(spec.modifier);
    if (spec.label==='Dodge') return `Speed ${signed(spec.speed)}${spec.sneaky?' · Sneaky '+signed(spec.sneaky):''}`;
    if (spec.label==='Tackle') return 'Strength '+mod;
    if (spec.label==='KO return') return 'No bonus';
    if (spec.label==='Ouch') return spec.reason || 'No modifier';
    return 'Skill '+mod;
  }
  function target(spec) {
    const inner = `<b>${spec.needed}+</b><span>${spec.label} · ${pct(spec.chance)}<small>${why(spec)} · Target ${spec.target}</small></span>`;
    if (rolling) return `<div class="target-row">${inner}</div>`;
    return `<button class="target-row" data-odds="${spec.label}" title="See the 36 dice combinations">${inner}${art('help')}</button>`;
  }
  function sample(spec, previous = false) {
    const ouch = spec.label==='Ouch';
    const cells = [];
    for (let y=0;y<=6;y++) for (let x=0;x<=6;x++) {
      const tag = !x || !y ? 'b':'span';
      const win = x && y && (ouch ? x+y+spec.modifier<=5 : x+y>=spec.needed);
      const actual = previous && x===spec.d1 && y===spec.d2;
      const label = x && y ? `role="img" aria-label="${x} plus ${y} equals ${x+y}, ${win ? (ouch?'safe':'success') : (ouch?'injury':'miss')}${actual?', rolled pair':''}"` : 'aria-hidden="true"';
      cells.push(`<${tag} ${label} class="${win?'hit':''}${actual?' actual':''}">${x+y || '+'}</${tag}>`);
    }
    return `<div id="sample" role="group" aria-label="36 equally likely dice pairs">${cells.join('')}</div>`;
  }
  function showOdds(label) {
    const p = decision?.preview;
    const previous = label==='last' && game.lastRoll;
    const specs = previous ? [previous] : [p?.throwRoll,p?.catchRoll,p?.spec,p?.dodge,p?.pickupRoll,game.pending[0]?.spec].filter(Boolean);
    const spec = previous || specs.find(s=>s.label===label);
    const ouch = spec.label==='Ouch';
    const count = s => Math.round(s.chance*36);
    const both = specs.length===2 ?
      `<p>Both must succeed. ${count(specs[0])}/36 × ${count(specs[1])}/36 gives ${count(specs[0])*count(specs[1])} winning pairs of rolls out of 1,296.</p>
       <h3>Combined chance · ${pct(specs[0].chance*specs[1].chance)}</h3>` : '';
    const rule = ouch ? `Stay at 5 or below with your modifier (${signed(spec.modifier)}) to avoid injury.` :
      `Reach ${spec.target} with your modifier (${signed(spec.modifier)}). That means <b>${spec.needed}+ on two dice</b>.`;
    const chance = ouch ? 1-R.diceChance(6-spec.modifier) : spec.chance;
    const pair = previous ? `<p class="gold">Gold outline · ${difficulty?'Dice showed':'You rolled'} ${spec.d1} + ${spec.d2} = ${spec.total}.</p>` : '';
    dialog(spec.label+' odds',`<p>${spec.pesterId?spec.reason+' ':''}${rule}</p>
      ${sample(spec, previous)}
      <p>First die across, second down. Bright sums ${ouch?'avoid injury':'succeed'}.</p>${pair}
      <h3>${Math.round(chance*36)} out of 36 · ${pct(chance)}</h3>${both}`);
  }
  function taskInfo(task) {
    const {spec:s,title} = task;
    const type = title.split(' ')[1];
    if (s.label==='Ouch') return `<h3>${title}</h3><p>${why(s)} · Higher hurts!</p>
      <p>Up to 5 safe · 6–8 stunned<br>9–11 KO · 12+ ${type==='Cat'?'KO (Nine Lives)':'out'}</p>`;
    return `<h3>${s.pesterId?s.reason:title}</h3>${target(s)}`;
  }
  function result() {
    const l = game.lastRoll, n = l.total+l.modifier;
    const calculation = l.modifier ? `${l.total} ${l.modifier<0?'−':'+'} ${Math.abs(l.modifier)} = ${n}` : '';
    const dramatic = l.total===12 || l.total===2;
    return `<div id="result" class="${l.injury || l.success===false?'bad':'good'} ${dramatic?'big':''}">
      <strong class="kicker">${l.title}${l.target ? ` · ${l.needed}+` : ''}</strong>
      <button id="dice" data-odds="last" aria-label="Inspect the last roll of ${l.d1} and ${l.d2}" title="See your roll in the odds table">${die(l.d1)}${die(l.d2)}</button>
      <div id="formula"><b>${l.d1} + ${l.d2} = ${l.total}</b>${calculation ? `<b>${calculation}</b>` : ''}</div>
      <div id="reason">${why(l)} · ${l.target===null ? `Ouch total ${n}` : `Target ${l.target}`}</div>
      <h3 id="outcome">${game.resultNote}</h3>
    </div>`;
  }
  function pending() {
    const task = game.pending[0], spec = task.spec;
    if (rolling) {
      const feature = live ? `<div class="spotlight">${portrait(byId(live.stakes.actorId))}</div>` : '';
      return block(feature+`<div id="dice" class="tumble" aria-hidden="true">${die(3)}${die(5)}</div>`,taskInfo(task));
    }
    const next = `<div id="next">${taskInfo(task)}</div>` + (computer() ?
      watch(spec.label==='KO return'?'the KO check':spec.label==='Ouch'?'the Ouch roll':spec.surprise?'the surprise pickup':'the '+spec.label.toLowerCase()) : button('roll-button','Roll for '+spec.label.toLowerCase(),'primary'));
    return block(showResult ? result() : `<div class="hero">${art(task.title.split(' ')[1])}</div>`,next);
  }

  function buildRoster() {
    const roster = game.animals.filter(a => a.team===game.turn);
    const list = roster.map(a => {
      const stats = R.STATS[a.type], ok = R.canMove(game,a.id);
      const state = a.status!=='normal' ? a.status.toUpperCase() : a.acted ? 'Played' : a.sprintUsed ? 'Sprint used' : stats.trait;
      return `<button class="member" data-id="${a.id}" ${ok?'':'disabled'}>
        ${portrait(a)}<span>${a.type}<small>${state}</small></span>
        <b>${stats.move}</b><b>${stats.skill}</b>${art('next')}</button>`;
    }).join('');
    const intro = eligible().length ? 'Tap an animal here or on the pitch.' : 'Nobody can play. End your turn.';
    return block(`<h2>Pick a player</h2>${hint(intro)}`,
      `<div class="member labels"><span>${formation}</span><span>Move</span><span>Skill</span></div>`+list);
  }
  function miniRoster() {
    const ready = eligible();
    const carrier = R.carrier(game);
    const advice = !ready.length ? 'No players ready. End your turn.' : ready.includes(carrier) ?
      `${carrier.type} can play now. Pick a ${game.turn} player.` : `Pick a ${game.turn} player for the next play.`;
    return hint(advice)+`<div class="mini">${ready.map(a=>`<button data-id="${a.id}" aria-label="${player(a)}">${portrait(a)}</button>`).join('')}</div>`;
  }
  function details(a) {
    const s = R.STATS[a.type];
    return `<div class="identity">${portrait(a)}<div><strong class="kicker">${a.team}</strong><h2>${a.type}</h2></div></div>
      <div class="stats">${['Move','Speed','Strength','Skill'].map((k,i)=>`<span>${k}<b>${[s.move,s.speed,s.str,s.skill][i]}</b></span>`).join('')}</div>
      <p class="trait"><b>${s.trait}</b> ${a.sprintUsed?'Used this match.':R.TRAITS[a.type].split(': ')[1]}</p>`;
  }
  function nextPlay(a) {
    const dodge = R.dodgeAtStart(game,a);
    return dodge ? `${a.type} needs ${dodge.needed}+ to dodge next play.` : `${a.type} can run next play.`;
  }
  function actions(a) {
    const o = options(a);
    if (!o.move && !o.pass && !o.tackle && !game.activeId) {
      const reason = a.team!==game.turn ? 'Opposing team' : a.status!=='normal' ? 'Stunned' : 'Already played';
      return hint(`${reason}. Pick a ready ${game.turn} player.`)+cancel();
    }
    const choices = [o.pass && 'pass',o.tackle && 'tackle'].filter(Boolean).join(' or ');
    const owner = R.carrier(game);
    const relay = owner && owner!==a && owner.team===a.team && !owner.acted && game.plays>1;
    let advice = o.move ? `Tap a dot to move ${a.type}${choices?' or '+choices+' first':''}.` :
      `${a.type} can ${choices} or finish this play.`;
    if (game.activeId && !o.move && !game.actedAction) advice = 'Move used. '+advice;
    if (game.activeId && game.actedAction) advice = 'Action used. '+advice;
    if (game.activeId && o.move && relay) advice += ' '+nextPlay(owner);
    const moves = o.move ? R.reachable(game,a.id) : [];
    if (o.move && !moves.length) {
      o.sprint = false;
      advice = 'No open route. '+(choices ? `${a.type} can ${choices}.` : game.activeId ? 'Finish this play.' : 'Pick another player.');
    }
    if (!game.ball.carrierId && moves.some(p=>spot(p)===spot(game.ball))) advice += ' Tap the ball for pickup odds.';
    const dodge = moves.length && R.dodgeAtStart(game,a);
    if (dodge) {
      advice = `${dodge.reason} Dodge on ${dodge.needed}+. Tap an amber dot to preview.`;
      if (game.activeId && relay) advice += ' '+nextPlay(owner);
    }
    if (game.ball.carrierId===a.id && moves.some(p=>p.c===(a.team==='purple'?15:1))) advice = 'Reach a gold square to score! '+advice;
    if (game.mode==='sprint') return hint((dodge ? dodge.reason+' Dodge on '+dodge.needed+'+. ' : '')+'Tap a bolt to preview Sprint. Normal moves save it.')+
      button('cancel','Back to normal move','secondary');
    const buttons = [
      o.sprint && button('sprint',art('sprint')+' Sprint +2'),
      o.pass && button('pass',art('pass')+' Pass / hand-off','primary'),
      o.tackle && button('tackle',art('tackle')+' Tackle'),
      game.activeId ? button('finish','Finish play','secondary') : button('cancel','Back to team','secondary')
    ];
    return hint(advice)+`<div class="actions">${buttons.filter(Boolean).join('')}</div>`;
  }

  function passChoices(a) {
    const receivers = R.availableReceivers(game,a.id);
    return `<div id="receivers">${receivers.map(b=>{
      const p = R.passPreview(game,a.id,b.id);
      return `<button class="receiver ${game.previewId===b.id?'chosen':''}" data-receiver="${b.id}" aria-label="${b.type} ${pct(p.chance)}">${art(b.type)}${pct(p.chance)}</button>`;
    }).join('')}</div>`;
  }
  function passCard(a) {
    const p = decision?.preview;
    const compare = `<strong class="kicker">Completion chance</strong>${passChoices(a)}`;
    if (!p) return block(`<h2>Pass from ${a.type}</h2>${hint('Pick a receiver to compare the rolls. You can switch before rolling.')}`,compare+cancel());
    const b = byId(p.receiverId);
    const info = p.scoresOnCatch ? 'A catch wins the match!' :
      p.receiverCanMove ? nextPlay(b) : p.receiverActed ? `${b.type} has played. Catch only.` : 'Last play. No run after the catch.';
    const lead = `<h3>${a.type} → ${b.type}</h3><p>${p.type} · ${p.distance} square${p.distance===1?'':'s'}</p>
      ${p.throwRoll?target(p.throwRoll):'<p>No throw roll</p>'}${target(p.catchRoll)}
      <p class="odds">${pct(p.chance)} completion</p>${hint(info)}`;
    return block(lead,compare+buttons(p.throwRoll?'Roll throw':'Roll catch'));
  }
  function buttons(label) {
    return `<div class="commit">${cancel()}${button('commit',label,'primary')}</div>`;
  }
  function tackleCard(a) {
    if (!decision) return block(`<h2>Tackle</h2>${hint('Tap a marked opponent to see your chances.')}`,
      R.adjacentEnemies(game,a).map(d=>button('vs-'+d.id,`${d.type} · ${pct(R.tacklePreview(game,a.id,d.id).spec.chance)}`)).join('')+cancel());
    const d = byId(decision.id), p = decision.preview;
    const lead = `<div class="vs">${portrait(a)} VS ${portrait(d)}</div><h3>${a.type} vs ${d.type}</h3>
      <p>Strength ${R.STATS[a.type].str} vs ${R.STATS[d.type].str}</p>${target(p.spec)}
      ${p.spec.needed===12?'<strong class="odds">Double six · 1 in 36</strong>':''}`;
    return block(lead,`<p>${p.push?`Push ${d.type} to (${spot(p.push)}).`:`Push blocked by ${p.blockedBy}.`} 11+ after modifiers or double six triggers Ouch.</p>
      ${p.weakRisk?`<p class="warning">Roll 4 or less and ${a.type} is stunned.</p>`:''}${buttons('Roll tackle')}`);
  }
  function moveCard(a) {
    const {preview:p,sprint} = decision;
    const lead = `<h3>${a.type} · ${sprint?'Sprint':'Move'}</h3>
      ${sprint?'<p>Spend your one Sprint this match.</p>':''}
      ${p.dodge?target(p.dodge)+`<p>${p.dodge.reason} Miss and get stunned${game.ball.carrierId===a.id?' and drop the ball':''}.</p>`:''}
      ${p.pickupRoll?target(p.pickupRoll)+'<p>Free on success. A miss scatters the ball and ends this play.</p>':''}
      ${p.scores?`<strong class="odds">${p.pickupRoll?'A pickup wins the match!':'Run in for a touchdown!'}</strong>`:''}`;
    const label = p.dodge?'Roll dodge':p.pickupRoll?'Roll pickup':'Sprint here';
    return block(lead,hint('Tap the same square again to confirm or choose another.')+buttons(label));
  }

  function tray() {
    const a = selected();
    if (game.winner) {
      const scorer = R.carrier(game);
      const how = {run:'runs the ball in',catch:'catches in the end zone',pickup:'picks up in the end zone'};
      return block(showResult ? result() : `<div class="hero">${portrait(scorer)}</div>`,
        `<h2>${game.winner} wins!</h2><p id="winner-details">${scorer.type} ${how[game.scoreCause]}.</p>`+
        button('again','Rematch · same teams','primary')+button('reselect',difficulty?'Change teams or mode':'Choose new teams','secondary'));
    }
    if (handover) return block(showResult ? result() : `<div class="hero">${art('paw')}</div>`,
      `<h2>Pass it over!</h2>${hint(`${cap(game.turn)} coach, you’re up. Attack ${goal(game.turn)}.`)}`+button('ready',`Start ${cap(game.turn)} turn`,'primary'));
    if (game.pending.length) return pending();
    if (computer()) return coachCard(a);
    if (game.mode==='pass') return passCard(a);
    if (game.mode==='tackle') return tackleCard(a);
    if (decision) return moveCard(a);
    if (showResult) return block(result(),a ? actions(a) : miniRoster());
    if (!a) return buildRoster();
    return block(details(a),actions(a));
  }
  function broadcast(stakes) {
    const main = document.querySelector('main');
    const miss = showResult && nearMiss;
    if (stakes.level==='ordinary') live = null;
    else if (!rolling || !live) {
      const line = booth.buildUp(stakes,byId(stakes.actorId).type,byId(stakes.receiverId)?.type);
      live = {stakes,line};
    }
    // A preview temporarily borrows the booth. Back restores the actual last call.
    main.dataset.stakes = live ? stakes.level : miss ? 'miss' : 'ordinary';
    const badge = stakes.level==='match' ? 'Match point' : 'Scoring chance';
    $('stakes').textContent = live ? badge+' · '+cap(stakes.team) : miss ? 'One pip short' : 'on the mic';
    const rare = showResult && game.lastRoll?.label==='Tackle' && game.lastRoll.needed===12 && game.lastRoll.success;
    $('comment').textContent = live && !rare ? (miss?'One short! ':'')+live.line : comment;
  }
  function render(stakes) {
    const team = game.winner || game.turn;
    document.body.className = team;
    $('turn').innerHTML = art(computer()?'Hoot':'paw')+ (game.winner ? `${team} wins` :
      difficulty ? (computer()?'« Hoot’s turn':'Your turn »') : game.turn==='purple'?'Purple turn »':'« Green turn');
    $('plays').innerHTML = game.winner ? 'Full time' : `<span>${[1,2,3].map(i=>`<i class="${i<=game.plays?'lit':''}"></i>`).join('')}</span>${game.plays} play${game.plays===1?'':'s'} left`;
    const p = decision?.preview;
    broadcast(stakes || R.rollStakes(game,game.pending[0]?.spec || p?.dodge || p?.pickupRoll || p?.throwRoll || p?.catchRoll));
    $('tray').innerHTML = tray();
    playbackControls();
    $('tray').className = !computer() && !game.selectedId && !showResult && !game.winner && !game.pending.length && !handover ? 'roster' : '';
    $('end-turn').hidden = !!(computer() || handover || game.winner || game.pending.length);
    $('new-game').disabled = $('history').disabled = $('help').disabled = rolling;
    const banner = $('banner');
    banner.hidden = !(game.winner || handover);
    if (!banner.hidden) {
      banner.innerHTML = game.winner ?
        `${portrait(R.carrier(game))}<b>Touchdown!</b>` :
        `<b>${game.turn==='purple'?'Purple turn »':'« Green turn'}</b>`;
      if (game.winner && !reduced()) {
        for(let i=0;i<42;i++) {
          const confetti = document.createElement('i');
          confetti.style.cssText = `left:${Math.random()*98}%;background:hsl(${i*41} 98% 68%);animation-delay:${Math.random()*.8}s`;
          banner.append(confetti);
        }
      }
    }
    board();
    pace();
  }
  function pickMode(mode) {
    decision = null;
    showResult = false;
    game.previewId = null;
    game.mode = mode;
    render();
  }
  function changeTurn(early) {
    const turn = game.turn, keepResult=computer() && showResult;
    if (early ? R.endTurn(game) : R.finish(game)) {
      showResult = keepResult;
      resolve([],turn);
    }
  }
  // Pointer and keyboard choices both reach the same guarded rules transitions.
  $('board').onclick = e => {
    const cell = e.target.closest('.cell');
    if (cell && performance.now()>=lockUntil) chooseCell(+cell.dataset.c,+cell.dataset.r);
  };
  $('tray').onclick = e => {
    const b = e.target.closest('button');
    if (!b || rolling || modal.open || performance.now()<lockUntil) return;
    const id = b.id;
    if (b.dataset.odds) return showOdds(b.dataset.odds);
    if (computer()) {
      if (!auto && id==='watch') playStep();
      return;
    }
    if (b.dataset.id) return choose(b.dataset.id);
    if (b.dataset.receiver || id.startsWith('vs-')) {
      const a = byId(b.dataset.receiver || id.slice(3));
      return chooseCell(a.c,a.r);
    }
    if (id==='cancel') {
      if (decision?.kind==='move') return pickMode(game.mode);
      if (!game.activeId && (!game.mode || game.mode==='move')) game.selectedId = null;
      pickMode(R.canMove(game,game.selectedId)?'move':null);
    } else if (['pass','sprint','tackle'].includes(id)) pickMode(id);
    else if (id==='finish') changeTurn(false);
    else if (id==='commit') commit();
    else if (id==='roll-button') roll();
    else if (id==='again') kickoff(game.reserves,difficulty);
    else if (id==='reselect') chooseTeams();
    else if (id==='ready') {
      handover = showResult = false;
      comment = `${cap(game.turn)} attacks ${goal(game.turn)}. ${game.pending.length?'Time to check the bench.':'Three plays. Make them count!'}`;
      render();
    }
  };

  function dialog(title,html) {
    $('dialog-title').textContent = title;
    $('content').innerHTML = html;
    dugout.cancel();
    modal.showModal();
    modal.scrollTop = 0;
  }
  function confirmMatch(restart) {
    if (rolling || (!restart && computer())) return;
    const detail = restart ? 'This replaces the current match and any pending roll.' :
      `Give up ${game.plays} remaining play${game.plays===1?'':'s'}${game.activeId?', including this one':''}?`;
    dialog(restart?'New match?':`End ${game.turn} turn?`,`<p>${detail}</p><div class="commit">`+
      button('keep','Keep playing')+button('accept',restart?'New match':'End turn','primary')+'</div>');
    $('keep').onclick = () => modal.close();
    $('accept').onclick = () => {
      modal.close();
      if (restart) chooseTeams();
      else changeTurn(true);
    };
  }
  $('new-game').onclick = () => confirmMatch(true);
  $('end-turn').onclick = () => confirmMatch(false);
  $('history').onclick = () => {
    const groups = [];
    for (const entry of game.story) {
      if (groups.at(-1)?.id!==entry.group) groups.push({id:entry.group,events:[]});
      groups.at(-1).events.push(entry.text);
    }
    const review = game.lastRoll ? button('review',`Last roll · ${game.lastRoll.title}`) : '';
    dialog('Match log',review+groups.reverse().map(({events})=>`<section><h3>${events[0]}</h3>${events.slice(1).map(t=>`<p>${t}</p>`).join('')}</section>`).join(''));
    if (review) $('review').onclick = () => { modal.close(); showOdds('last'); };
  };
  $('help').onclick = () => openGuide({ modal, dialog, die, sample, pct });
  $('close').onclick = () => modal.close();
  // Fullscreen the document so the pitch, guide and dialogs stay together.
  function setupFullscreen() {
    const root = document.documentElement;
    const button = $('fullscreen'), notice = $('screen-notice');
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
    if (!button || !enter || !exit || enabled === false) return;

    const active = () => document.fullscreenElement || document.webkitFullscreenElement;
    let timer;
    function sync() {
      clearTimeout(timer);
      notice.textContent = '';
      const full = !!active();
      button.title = full ? 'Exit full screen' : 'Full screen';
      button.setAttribute('aria-label', button.title);
      button.querySelector('path').setAttribute('d', full
        ? 'M3 8h5V3M16 3v5h5M21 16h-5v5M8 21v-5H3'
        : 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6');
    }
    function unavailable() {
      clearTimeout(timer);
      notice.textContent = active() ? 'Use your browser controls to exit full screen.' :
        'Full screen is unavailable in this window.';
      timer = setTimeout(() => { notice.textContent = ''; }, 3000);
    }
    button.onclick = async () => {
      try {
        if (active()) await exit.call(document);
        else await enter.call(root);
      } catch { unavailable(); }
    };
    for (const event of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(event,sync);
    for (const event of ['fullscreenerror','webkitfullscreenerror']) document.addEventListener(event,unavailable);
    window.addEventListener('pageshow',sync);
    sync();
    button.hidden = false;
  }
  setupFullscreen();

  function soundButton() {
    $('mute').innerHTML = art(sound.muted?'mute':'sound');
    $('mute').setAttribute('aria-pressed',String(sound.muted));
    $('mute').title = sound.muted?'Unmute sound':'Mute sound';
    $('mute').setAttribute('aria-label',$('mute').title);
  }
  $('mute').onclick = () => {
    sound.setMuted(!sound.muted);
    soundButton();
  };
  for (const [id,icon] of Object.entries({help:'help',history:'log','new-game':'restart',close:'close'})) $(id).innerHTML=art(icon);
  $('end-turn').innerHTML += art('end');
  $('booth').innerHTML = art('Booth');
  soundButton();
  chooseTeams();
})();
