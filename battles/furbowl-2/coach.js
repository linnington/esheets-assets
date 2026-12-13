// Coach Hoot. Pure, deterministic decisions from the public position.
// This module knows nothing about the DOM, dice stream or test fixtures.
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.Hoot = factory(root.FurbowlRules);
})(globalThis, R => {
  'use strict';
  const {distance, byId, STATS} = R;
  const goal = team => team==='green' ? 1 : R.COLS;
  const left = (a,p=a) => Math.abs(goal(a.team)-p.c);
  const range = a => STATS[a.type].move + (a.type==='Rabbit' && !a.sprintUsed ? 2 : 0);
  const active = a => a.status==='normal';
  const same = (p,q) => p.c===q.c && p.r===q.r;
  const move = (a,p) => ({kind:'move',actor:a.id,c:p.c,r:p.r,sprint:!!p.sprint});
  const pass = (a,b) => ({kind:'pass',actor:a.id,target:b.id});
  const tackle = (a,b) => ({kind:'tackle',actor:a.id,target:b.id});
  const done = s => ({kind:s.activeId?'finish':'end'});
  const dodge = (s,a) => R.dodgeAtStart(s,a)?.chance ?? 1;

  // No queued effect (a closure over a real game) ever crosses this boundary.
  function position(s) {
    if (s.winner || s.pending.length) return null;
    const {turn,plays,activeId,moved,actedAction} = s;
    return {turn,plays,activeId,moved,actedAction,animals:s.animals.map(a=>({...a})),
      ball:{...s.ball},pending:[],log:[],story:[]};
  }
  function moves(s,a) {
    const normal = R.reachable(s,a.id);
    if (a.type!=='Rabbit' || a.sprintUsed || !normal.length) return normal;
    const seen = new Set(normal.map(p=>p.c*100+p.r));
    return normal.concat(R.reachable(s,a.id,2).filter(p=>!seen.has(p.c*100+p.r)).map(p=>({...p,sprint:true})));
  }
  // Only project legal destinations. Keep every other square occupied, including stuns.
  function placed(s,a,p) {
    return {...s,animals:s.animals.map(b=>b.id===a.id ? {...b,c:p.c,r:p.r} : b)};
  }
  // Execute a hypothetical successful move or pass on an isolated board. The
  // probability is calculated separately. No sampling, scatter or live callbacks.
  function success(s,cmd,finish=false) {
    const t = position(s);
    R.select(t,cmd.actor);
    if (cmd.kind==='move') {
      if (cmd.sprint && !R.sprint(t,cmd.actor)) return null;
      if (!R.move(t,cmd.actor,cmd.c,cmd.r)) return null;
    } else if (!R.previewPass(t,cmd.target) || !R.pass(t)) return null;
    while (t.pending.length && t.turn===s.turn) {
      const spec = t.pending[0].spec;
      if (!['Dodge','Pickup','Throw','Catch'].includes(spec.label)) return null;
      const n = Math.max(2,spec.needed);
      R.roll(t,Math.min(6,n-1),Math.max(1,n-6),()=>{throw Error('Unexpected random branch')});
    }
    if (finish && t.activeId && !t.winner) R.finish(t);
    return t.turn===s.turn ? t : null;
  }

  // Find scoring lines, comparing complete probabilities, not just throw odds.
  // Return only the first instruction. Replan on the actual board after every step.
  function attack(s,level,offer) {
    const owner = R.carrier(s);
    if (owner && owner.team!==s.turn) return;
    const ready = s.animals.filter(a=>R.canMove(s,a.id));
    const routes = new Map();
    function line(first,prob,steps,reason) {
      offer(first, 300+prob*500-steps*.6-(first.sprint ? .2 : 0),reason,prob);
    }
    function withBall(t,first,prob,steps,relay=false) {
      const a = R.carrier(t);
      if (!a || a.team!==t.turn || a.acted) return;
      const run = R.scoringRun(t,a.id);
      if (run) {
        const cmd = move(a,{...run.destination,sprint:run.sprint});
        line(first||cmd,prob*(run.dodge?.chance??1),steps+1,'run');
        if (!run.dodge || level==='rookie') return;
      }
      if (!R.canAct(t,a.id)) return;
      const targets = t.animals.filter(b=>b.team===a.team && b!==a && active(b));
      const options = [null];
      if (level!=='rookie' && R.canMove(t,a.id)) options.push(...moves(t,a));
      const escape = dodge(t,a);
      for (const b of targets) {
        const scores = !left(b);
        const fresh = !b.acted && t.plays>1;
        const runner = fresh && left(b)<=range(b);
        const canRelay = !relay && level==='legend' && fresh && t.plays>=3;
        if (!scores && !runner && !canRelay) continue;
        if (!scores && level==='rookie') continue;
        // A short list keeps alternative passing angles when a runner is boxed in.
        const best = [];
        for (const dest of options) {
          const from = dest ? placed(t,a,dest) : t;
          const p = R.passPreview(from,a.id,b.id);
          if (!p) continue;
          // Pro spots a runner from here or shortens a pass to the end zone.
          // Legend also searches move + pass + run combinations.
          if (level==='pro' && dest && !scores) continue;
          const chance = prob*p.chance*(dest?escape:1);
          const rank = chance - (dest?.sprint ? .002 : 0) - (dest ? .001 : 0);
          if (best.length>=3 && rank<=best[2].rank) continue;
          best.push({dest,from,chance,rank});
          best.sort((x,y)=>y.rank-x.rank);
          best.length=Math.min(best.length,3);
        }
        for (const {dest,from,chance} of best) {
          const cmd = first || (dest ? move(a,dest) : pass(a,b));
          const count = steps+(dest?2:1);
          if (scores) { line(cmd,chance,count,'catch'); break; }
          if (runner) {
            const next = {...from,activeId:null,moved:false,actedAction:false,plays:t.plays-1,ball:{carrierId:b.id}};
            const finish = R.scoringRun(next,b.id);
            if (finish) {
              line(cmd,chance*(finish.dodge?.chance??1),count+1,finish.sprint?'sprint relay':'relay');
              break;
            }
          }
          if (canRelay && chance>(routes.get(b.id)?.chance??0)) {
            routes.set(b.id,{t,a,b,dest,chance,cmd,count});
          }
        }
      }
    }
    if (owner) {
      withBall(s,null,1,0);
      // An already active supporter may need to get out of the way first.
      if (s.activeId && s.activeId!==owner.id && s.plays>1) {
        const next = position(s);
        R.finish(next);
        withBall(next,done(s),1,1);
      }
    } else {
      for (const a of ready) {
        if (distance(a,s.ball)>range(a)) continue;
        const p = moves(s,a).find(p=>same(p,s.ball));
        if (!p) continue;
        const cmd = move(a,p), prob = dodge(s,a)*R.pickupSpec(a.type).chance;
        if (left(a,p)===0) line(cmd,prob,1,'pickup');
        else if (level==='legend') {
          const t = success(s,cmd);
          if (t?.activeId) withBall(t,cmd,prob,1);
        }
      }
    }
    if (level!=='legend') return;
    // A third player can bridge two shorter passes. Re-check the full branch
    // with the rules so the first passer cannot receive and run a second time.
    for (const {t,a,b,dest,chance,cmd,count} of routes.values()) {
      const from = dest ? success(t,move(a,dest)) : t;
      if (!from?.ball.carrierId) continue;
      const next = success(from,pass(a,b),true);
      if (next) withBall(next,cmd,chance,count,true);
    }
    // Send a receiver into the end zone BEFORE the pass. A fresh carrier can
    // still move to shorten it. Only consider a few distinct landing rows.
    if (s.plays<2 || owner?.acted || owner?.id===s.activeId) return;
    const sources = owner ? [owner] : ready.filter(a=>distance(a,s.ball)<=range(a) &&
      moves(s,a).some(p=>same(p,s.ball)));
    if (!sources.length) return;
    for (const b of ready) {
      if (b===owner || !left(b) || left(b)>range(b)) continue;
      const ends = moves(s,b).filter(p=>left(b,p)===0 && (owner || !same(p,s.ball)));
      const aim = owner || s.ball;
      ends.sort((x,y)=>Math.abs(x.r-aim.r)-Math.abs(y.r-aim.r));
      for (const dest of ends.slice(0,2)) {
        const cmd = move(b,dest);
        const next = success(s,cmd,true);
        if (!next) continue;
        if (owner) withBall(next,cmd,dodge(s,b),1,true);
        else for (const a of sources) {
          if (a===b) continue;
          const p = moves(next,a).find(x=>same(x,s.ball));
          if (!p) continue;
          const t = success(next,move(a,p));
          if (t?.activeId) withBall(t,cmd,dodge(s,b)*dodge(next,a)*R.pickupSpec(a.type).chance,2,true);
        }
      }
    }
  }

  // Price the first bounce of a successful hit. Compare the actual push
  // directions, including who can make a surprise pickup or get there next.
  function rebound(t,a,b,p) {
    const board = p.push ? placed(t,b,p.push) : t;
    const spots = R.scatterSpots(b.c,b.r,1).filter(x=>R.at(board,x.c,x.r)?.status!=='stunned');
    const free = board.animals.filter(x=>active(x) && x.team===a.team && x.id!==a.id &&
      !x.acted && t.plays>1);
    let value=0;
    for (const x of spots) {
      const hit = R.at(board,x.c,x.r);
      if (hit) {
        value += (hit.team===a.team?1:-1)*R.pickupSpec(hit.type).chance*(left(hit,x)===0?220:65);
      } else {
        const recover = free.filter(r=>distance(r,x)<=range(r)).map(r=>R.pickupSpec(r.type).chance*dodge(board,r));
        value += 28*Math.max(0,...recover);
      }
    }
    return value/Math.max(1,spots.length);
  }

  // Try to clear a winning lane before attempting a compulsory dodge.
  // Both the successful push and a failed hit must leave a route. Keep
  // a play in hand for the runner and do not risk a weak carrier tackle.
  function clearLane(s,runner) {
    let best, gain=0;
    const markers=R.adjacentEnemies(s,runner).filter(active);
    const chance=dodge(s,runner);
    for (const a of s.animals) {
      if (!R.canAct(s,a.id) || (a!==runner && s.plays<2)) continue;
      for (const p of [null,...(a===runner?[]:moves(s,a))]) {
        const pos=p||a;
        if (!markers.some(b=>distance(pos,b)===1)) continue;
        const t=p?placed(s,a,p):s;
        for (const b of markers) {
          const hit=R.tacklePreview(t,a.id,b.id);
          if (!hit?.push || hit.weakRisk || R.dodgeAtStart(placed(t,b,hit.push),runner)) continue;
          const benefit=(1-chance)*hit.spec.chance*(p?dodge(s,a):1);
          if (benefit<=gain) continue;
          const next = a===runner ? t : {...t,activeId:null,moved:false,actedAction:false,plays:t.plays-1};
          if (p && !R.scoringRun(next,runner.id)) continue;
          if (!R.scoringRun(placed(next,b,hit.push),runner.id)) continue;
          gain=benefit;
          best={...(p?move(a,p):tackle(a,b)),reason:p?'assist':'release'};
        }
      }
    }
    return best;
  }

  // The weights below are tactical preferences, never modifiers on a roll.
  function choose(s,level='pro') {
    if (!s || s.winner || s.pending.length) return null;
    const legend = level==='legend', rookie = level==='rookie';
    let best = {...done(s),value:0};
    function offer(cmd,value,reason,prob) {
      if (value>best.value) best = {...cmd,value,reason,prob};
    }
    attack(s,level,offer);
    if (legend && best.reason==='run' && best.prob<1 && (best.kind==='finish' || best.actor===s.ball.carrierId)) {
      return clearLane(s,R.carrier(s)) || best;
    }
    if (best.value>=300) return best;
    const owner = R.carrier(s), ball = owner || s.ball;
    const ours = owner?.team===s.turn, defending = owner && !ours;
    const rivals = s.animals.filter(b=>b.team!==s.turn && active(b));
    const ready = s.animals.filter(a=>R.canMove(s,a.id)||R.canAct(s,a.id));
    const danger = defending && left(owner)<=range(owner);
    // Look at actual next-turn running squares, with acted flags cleared by endTurn.
    let exits = [];
    if (legend && danger) {
      const next = position(s);
      R.endTurn(next);
      // KO returns cannot act immediately. Assess the board before any returns.
      next.pending = [];
      exits = moves(next,byId(next,owner.id)).filter(p=>!left(owner,p));
    }
    function hit(t,a,b) {
      const p = R.tacklePreview(t,a.id,b.id);
      const q = p.spec.chance;
      // Never push a rival onto a free pickup deliberately.
      if (!owner && p.push && same(p.push,ball)) return -50;
      if (b===owner) {
        const cost = p.weakRisk ? (danger ? 3 : 12) : 0;
        const bounce = legend ? rebound(t,a,b,p) : 0;
        // Preserve a compulsory dodge if a weak Bee would risk a stun for a 1-in-36 hit.
        if (legend && a.type==='Bee' && q<=1/12 && danger) return -10;
        return (danger?210:175)*q + bounce*q - cost;
      }
      if (q<.4 || a.id===owner?.id && p.weakRisk) return -5;
      const threat = distance(b,ball)<=range(b)+1;
      if (!threat || a.type==='Bee' && defending && distance(a,owner)===1) return -1;
      const injury = R.diceChance(Math.min(12,11-p.spec.modifier)) *
        R.diceChance(6-(a.type==='Bear'?1:0)+(b.type==='Tortoise'?2:0));
      const away = p.push ? distance(p.push,ball)-distance(b,ball) : 0;
      // Knocking a marker away can free a runner before the Move.
      const release = a.id===owner?.id && p.push && R.canMove(t,a.id) && dodge(t,a)<1 &&
        dodge(placed(t,b,p.push),a)===1;
      const suppress = legend && ours && threat ? STATS[b.type].str*8 : 0;
      return (threat ? 18 : 5)*q + suppress + injury*28 + away*7 + (release?32:0) - (a.id===owner?.id?12:0);
    }
    function support(t,a,p) {
      const d = distance(p,ball), before = distance(a,ball);
      let val = (before-d)*2;
      if (defending) {
        val += d===1 ? 14 : Math.max(0,8-d);
        const forces = d===1 && dodge(s,owner)===1 && dodge(t,owner)<1;
        if (forces) val += (danger?48:26)*(rookie ? .25 : 1);
        if (exits.some(x=>same(x,p))) val += exits.length===1 ? 100 : 7;
        if (left(owner,p)<left(owner)) val+=5;
      } else if (ours) {
        // Screen likely tacklers, or get into range as a forward outlet.
        val += d===1 ? 12 : 0;
        val += Math.max(-5,Math.min(5,left(a)-left(a,p)))*1.8;
        if (d<=4 && left(a,p)<left(owner) && left(a,p)<=range(a)) val+=9;
        if (d===1 && left(a,p)>left(owner)) val+=3;
        if (legend && !owner.acted && s.plays>1 && left(owner)<=range(owner)) val-=22;
        if (legend && d<=5 && left(a,p)<left(owner) && left(a,p)<=range(a)) {
          val+=STATS[a.type].skill*4+(left(owner)-left(a,p))*2;
        }
      } else if (d===1) val+=10;
      if (!rookie) for (const b of rivals) {
        if (distance(p,b)!==1 || distance(b,ball)>range(b)+1) continue;
        if (b!==owner && dodge(s,b)===1 && dodge(t,b)<1) val+=legend?16:9;
        if (ours && distance(b,owner)<=range(b)+1) {
          val+=6;
          if (legend && dodge(s,b)===1 && dodge(t,b)<1) val+=STATS[b.type].str*12;
        }
      }
      return val;
    }
    function advance(a,p) {
      let score = 40 + (left(a)-left(a,p))*6;
      if (left(a,p)<=STATS[a.type].move) score+=15;
      if (rookie) return score;
      // Prefer a clear break over running into a wall of tacklers.
      for (const b of rivals) {
        const d = distance(b,p);
        if (d>range(b)+1) continue;
        const q = R.diceChance(8-STATS[b.type].str+STATS[a.type].str);
        score -= (d===1?18:legend?12:6)*q;
        if (d===1 && b.type==='Bee') score-=9;
      }
      return score;
    }
    for (const a of ready) {
      const canAct = R.canAct(s,a.id), escape = dodge(s,a);
      if (canAct) {
        for (const b of rivals) if (distance(a,b)===1) {
          offer(tackle(a,b),hit(s,a,b)+(b===owner?6:0),b===owner?'strip':'tackle');
        }
        if (a===owner) for (const b of R.availableReceivers(s,a.id)) {
          const p = R.passPreview(s,a.id,b.id);
          const gain = left(a)-left(b);
          if (p.receiverCanMove && gain>=0 && gain+range(b)>left(a)*.45) {
            const value = (45+gain*6+range(b)*6)*p.chance-(1-p.chance)*100;
            offer(pass(a,b),value,'advance');
          }
        }
      }
      if (!R.canMove(s,a.id)) continue;
      if (legend && defending && distance(a,owner)===1 && !canAct) continue;
      for (const p of moves(s,a)) {
        const cmd = move(a,p);
        if (!owner && same(p,ball)) {
          const q = R.pickupSpec(a.type).chance*escape;
          offer(cmd,90+(rookie?12:100)*q-(p.sprint?6:0)+(rookie?STATS[a.type].move*3:0),'recover');
          continue;
        }
        const t = placed(s,a,p), moved = byId(t,a.id);
        const cost = (p.sprint?13:0)+(1-escape)*25;
        const base = a===owner ? advance(a,p) : support(t,a,p);
        let value = base, reason = a===owner?'carry':defending?'cover':ours?'support':'close';
        // Once marking, do not roll a dodge just to swap adjacent squares.
        if (defending && distance(a,ball)===1 && distance(p,ball)===1 && !canAct) continue;
        if (a.type==='Bee' && defending && distance(p,owner)===1) reason='pester';
        if (canAct && a!==owner) for (const b of rivals) if (distance(p,b)===1) {
          const attempt = hit(t,moved,b);
          const combined = attempt + (b===owner ? 0 : Math.min(16,base*.45));
          if (attempt>0 && combined>value) {
            value=combined;
            reason=b===owner?'chase':'pressure';
          }
        }
        offer(cmd,value*escape-cost,reason);
      }
    }
    return best;
  }
  return {position,choose};
});
