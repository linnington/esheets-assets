// Read-only match reference. Build examples on tiny, isolated practice pitches.
(function(root,build) {
  if (typeof module==='object' && module.exports) module.exports=build(require('./rules'));
  else root.rulebook=build(root.FurbowlRules);
})(globalThis,R=>{
  'use strict';
  const types=Object.keys(R.STATS), bands=R.PASS_BANDS;
  const piece=(type,team,c)=>({id:team,type,team,c,r:1,status:'normal'});
  function pair(a,b,d=1) {
    return {animals:[piece(a,'purple',1),piece(b,'green',1+d)]};
  }
  const tackle=(a,b)=>R.tacklePreview(pair(a,b),'purple','green').spec;
  function dodge(type) {
    const s=pair(type,'Bee');
    return R.dodgeAtStart(s,s.animals[0]);
  }
  function delivery(a,b,band) {
    const s=pair(a,b,band.min);
    s.animals[1].team='purple';
    s.ball={carrierId:'purple'};
    return R.passPreview(s,'purple','green');
  }
  const counts=n=>Math.round(R.diceChance(n)*36);
  const percent=n=>+(R.diceChance(n)*100).toFixed(1)+'%';
  const need=(n,label)=>`<button data-need="${n}" aria-label="${label}, ${n} or more. Show dice pairs">${n}+</button>`;
  const table=(id,title,headers,rows)=>`<table id="ref-${id}"><caption>${title}</caption>
    <thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name,...values])=>`<tr><th scope="row">${name}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const bandName=band=>band.type.split(' ')[0];
  function playerRolls(label,fn) {
    return table(label.toLowerCase(),label+' · tap a roll for the dice grid',['Animal','Bonus','Roll','Chance'],
      types.map(t=>{
        const spec=fn(t);
        return [t,spec.sneaky?'+'+spec.speed+' and +1':'+'+spec.modifier,need(spec.needed,t+' '+label),percent(spec.needed)];
      }));
  }
  function deliveries(throwing) {
    const label=throwing?'Throw':'Catch';
    const list=throwing?bands.slice(1):bands;
    return table(label.toLowerCase(),label+' · required on the dice',['Animal',...list.map(bandName)],
      types.map(t=>[t,...list.map(b=>{
        const other=t==='Fox'?'Cat':'Fox';
        const p=throwing?delivery(t,other,b):delivery(other,t,b);
        return need((throwing?p.throwRoll:p.catchRoll).needed,t+' '+label+' · '+b.type);
      })]));
  }
  function buildChapter({art,tip}) {
    const portrait=t=>`<span class="book-player">${art(t)}${t}</span>`;
    const slot=Object.keys(Object.values(R.FORMATIONS)[0]);
    const abilities=types.map(t=>`<div class="ability">${art(t)}<p><b>${t}</b> · ${R.TRAITS[t].replace(': ',' — ')}</p></div>`).join('');
    const example=delivery('Fox','Cat',bands[1]);
    const throws=counts(example.throwRoll.needed), catches=counts(example.catchRoll.needed);
    const sections=[
      ['The pitch and setup',`
        <p><b>First touchdown wins.</b> The pitch is ${R.COLS} columns wide and ${R.ROWS} rows high. Read coordinates as (column, row). Columns increase to the right. Row 1 is at the bottom and row ${R.ROWS} at the top.</p>
        <div class="book-pitch"><b>1<br>Green</b><span>Row 10 ↑<br>← Green · Purple →<br>Row 1 ↓</span><b>15<br>Purple</b></div>
        <p>Purple attacks right to column 15. Green attacks left to column 1. Any row in your scoring column counts.</p>
        <h4>Five starters</h4>
        <p>Each coach leaves out one of six animals. The reserve sits out the whole match, even after injuries. Teams can be identical. Quick match uses the original five on both sides. If Bee plays, Bee takes the missing starter’s slot.</p>
        <p>Each formation has a one-in-five chance. Green mirrors Purple’s slots across the halfway line. Keep the row and subtract the column from 16. For example, (3, 6) becomes (13, 6).</p>
        ${table('formations','Starting slots · Purple',['Formation',...slot],Object.entries(R.FORMATIONS).map(([name,spots])=>[name,...slot.map(t=>spots[t].join(', '))]))}
        <p>The loose football starts at (8, 5) or (8, 6), equally likely. A separate fair toss decides who starts. Either colour can kick off.</p>`],
      ['Animals and attributes',`
        ${table('stats','The six players',['Animal','Move','Speed','Strength','Skill'],types.map(t=>{
          const a=R.STATS[t];
          return [portrait(t),a.move,'+'+a.speed,a.str,'+'+a.skill];
        }))}
        <p><b>Move</b> is a distance. <b>Speed</b> helps a dodge. Compare <b>Strength</b> for tackles. Add <b>Skill</b> for pickups, throws and catches.</p>
        ${abilities}
        <p>Each Rabbit has its own Sprint. It adds distance only, leaving the normal Move and Action limits in place. Fox’s bonus applies on every dodge. Maul and Shell affect Ouch only. Nine Lives works every time. Bee also forces a dodge after playing but loses Pester while stunned or off the pitch.</p>`],
      ['Turns, plays and Actions',`
        <p>Each team turn allows up to <b>${R.PLAYS} plays by different animals</b>. Pick a ready, healthy animal on your team without a tick. Looking at options doesn’t start a play. Once you commit, finish with that animal before picking another.</p>
        <p>One play allows one Move and one Action. An Action is a pass, a hand-off or a tackle. All require a legal target. Passing or handing off also requires the ball.</p>
        ${table('plays','One animal’s play',['Sequence','Allowed?'],[
          ['Move only or Action only','Yes. Skip the rest.'],
          ['Move → Action','Yes, including after a successful pickup.'],
          ['Action → Move','Yes, even after a miss, if still fit. No landing on a loose ball.'],
          ['Dodge → Move → pickup → Action','Yes, if the dodge and pickup work.'],
          ['Failed dodge or normal pickup → Action','No. Resolve any bounce, then the play ends.'],
          ['Two Moves, even short ones','No. You cannot split a Move around an Action.'],
          ['Two Actions in any order','No. A failed Action is still spent.'],
          ['Reaction → own play','Yes, if still eligible and a play remains.']
        ])}
        <p>Dodge is part of movement. A successful pickup leaves your Action free. A catch or surprise pickup is a reaction. It costs no play, Move or Action and doesn’t remove an existing tick.</p>
        <h4>Finishing</h4>
        <p>Resolve every queued roll first. A play ends automatically if the active animal becomes unfit, or after moving if its Action is spent or no legal pass or tackle remains. A stunned neighbour still offers a tackle.</p>
        <p><b>Finish play</b> gives up the rest of this play. Use it after acting if you can’t or don’t want to move. <b>End turn</b> gives up this and all remaining plays. Confirm it if nobody can play. Hoot handles these choices himself. After play three, the other team starts a new turn.</p>`],
      ['Movement and dodging',`
        <p>Each step to a side or diagonal neighbour costs one square. You can turn or step diagonally between occupied squares. Stay on the pitch. Take any open route up to your Move. You can’t land on another animal or pass through one, including a stunned player.</p>
        <p><b>Loose ball</b> · For ground movement it ends the route. Landing there requires an unused Action and triggers a pickup. Bee can fly over animals and the ball at normal cost. Bee still needs a free landing square and the same permission to collect.</p>
        <p><b>Sprint</b> · Rabbit can add two squares once per match. Confirming an extended destination spends Sprint even if the dodge fails. Previewing it or choosing a normal destination saves it.</p>
        <h4>Look around the starting square</h4>
        <p>Count opponents in the eight neighbouring squares, including diagonals. Ignore stunned animals. Count animals with ticks. Two or more markers, or <b>one active Bee</b>, mean exactly one dodge before moving. Running past a marker doesn’t trigger one. Flight doesn’t cancel it. Tackling first may remove the need.</p>
        <p>Reach 8 with two dice plus Speed. Fox adds another 1 for Sneaky. A miss leaves the mover stunned on the original square. Any ball carried scatters from there. On success move to the chosen square, then try any pickup.</p>
        ${playerRolls('Dodge',dodge)}`],
      ['Possession, pickups and scatter',`
        <p>One animal can carry the football. It moves with the carrier. To collect a loose ball, land on its square and reach <b>8 with two dice plus Skill</b>. A normal miss scatters from that square and ends the play after all bounces. Double one on a pickup doesn’t stun you.</p>
        ${playerRolls('Pickup',R.pickupSpec)}
        ${table('scatter','Maximum scatter distance',['Cause','Squares','From'],[
          ['Missed pickup or dropped catch','1','Animal’s square'],
          ['Same, on double one','2','Animal’s square'],
          ...bands.slice(1).map(b=>['Missed '+b.type.toLowerCase(),b.scatter,'Intended receiver']),
          ['Tackled carrier','1','Before the push'],
          ['Failed dodge or weak tackle stun','1','Carrier’s square'],
          ['Carrier injured by Ouch','1','Current square']
        ])}
        <h4>Where can it land?</h4>
        <p>Imagine a square around the starting point. Count up to the maximum in any direction, including diagonals, and include nearer squares. Exclude the starting square and anything off the pitch. Each remaining square is equally likely. A one-square bounce has eight choices in open space but just three at a corner.</p>
        <p>If it lands on a stunned animal, redraw equally from the original choices without stunned animals. If none remain, use the nearest empty square to the origin, counting diagonals. Ties go to the lowest column then lowest row. An empty origin can count in this exceptional search.</p>
        <h4>Surprise pickup</h4>
        <p>A healthy animal of either colour on the landing square must try a free pickup, even after playing. A miss bounces again from there with the same distance rules. This reaction never spends an Action or starts a new play. Repeat until somebody holds the ball or it lands on empty grass. A successful pickup in that animal’s scoring column wins instantly.</p>`],
      ['Passing and catching',`
        <p>Use the carrier’s Action. Choose a different healthy team-mate, including one who has played. Measure the larger of the horizontal and vertical gaps. Four across and three up is four squares. Animals in between do not block or intercept passes.</p>
        ${table('bands','Targets before adding Skill',['Delivery','Squares','Throw','Catch'],bands.map(b=>[b.type,b.min===b.max?b.min:b.min+'–'+b.max,b.scatter?b.target:'None',b.target]))}
        <p>Beyond eight squares is out of range. At one square, including diagonally, hand off and roll only the catch. Otherwise roll the throw with the passer’s Skill. On success roll a fresh pair with the receiver’s Skill. Both rolls must reach the target.</p>
        ${deliveries(true)}${deliveries(false)}
        <p>Tap any required total to inspect it. Multiply the two chances for a pass. For example, a short pass from Fox to Cat needs ${example.throwRoll.needed}+ then ${example.catchRoll.needed}+. That gives ${throws}/36 × ${catches}/36 = ${throws*catches}/1,296, about ${Math.round(example.chance*100)}%.</p>
        <p>A missed throw skips the catch. Scatter around the receiver using the pass distance band. A dropped catch, including a hand-off, bounces one square regardless of range. Double one on the catch stuns the receiver and scatters up to two. See 8.5.</p>
        <p>A catch in the end zone wins, even on the last play or with a tick. After a completed or missed pass the passer can still use an unused Move if fit. A fresh receiver needs another team play to run or pass.</p>`],
      ['Tackling and pushing',`
        <p>Spend an Action to tackle a side or diagonal neighbour of the other colour. Either animal may have the ball, or neither. You can tackle an opponent who is stunned or has played.</p>
        <p><b>Dice + attacker’s Strength − defender’s Strength must reach 8.</b> Read across the attacker’s row to the defender. Tap a number for its 36 pairs.</p>
        ${table('tackle','Attacker down · defender across',['Attacker',...types.map(t=>portrait(t))],types.map(a=>[a,...types.map(b=>need(tackle(a,b).needed,a+' tackling '+b))]))}
        <h4>Miss</h4>
        <p>No push. Only a strictly weaker attacker risks a stun on a miss. If the dice alone total 4 or less, that attacker is stunned and drops any ball. Otherwise an unused Move is still available.</p>
        <h4>Hit · resolve in order</h4>
        <ol><li>Push the defender one square directly away along the line of the tackle, including diagonally. The attacker stays put. The pitch edge or another animal blocks a push. The tackle still succeeds.</li>
          <li>If the defender carried the ball, scatter one from the <b>original</b> square, even when blocked. It can land on the pushed player. A defender pushed onto a loose ball tries a surprise pickup. A stunned animal bounces it away instead.</li>
          <li>Resolve all surprise pickups and bounces. A touchdown stops everything.</li>
          <li>Otherwise an adjusted tackle total of <b>11 or more</b>, or double six on the dice, triggers one Ouch roll for the defender. No extra injury for a blocked push. Resolve any further drops before continuing.</li></ol>
        ${tip('Rabbit against Bear? Try the 12+ square. I’ll give you a moment to reconsider.')}`],
      ['Injuries and recovery',`
        <p>For Ouch roll two new dice. Add 1 if Bear tackled (Maul). Subtract 2 if Tortoise was tackled (Shell). Together that’s −1. Strength no longer counts. Low is good.</p>
        ${table('ouch','After Maul and Shell',['Total','Result'],[
          ['5 or less','No new injury. An existing stun remains.'],
          ['6–8','Stunned. A new stun restarts the wait.'],
          ['9–11','Knocked out (KO). Leave the pitch.'],
          ['12 or more','Out for the match. Cat gets KO instead (Nine Lives).']
        ])}
        <p>An injured carrier drops the ball from its current square. A stunned player can suffer a worse injury. Only healthy animals can hold the ball.</p>
        <p><b>Stunned</b> · Still occupies a square and can be tackled. Cannot move, act, catch, pick up, mark or Pester. Miss the next turn of your team and recover automatically at the start of its following turn.</p>
        <p><b>KO</b> · At the start of each of your team’s turns roll ${need(8,'KO return')} per KO animal, without modifiers. Resolve all checks before playing. A miss leaves the animal off the pitch until its next check.</p>
        <p>On success try Purple columns 1, 2, 3 or Green columns 15, 14, 13 in order. Within each column start at row 1 and work upwards. Take the first unoccupied square without a loose ball.</p>
        <p>Return with a played tick. No Move or Action that turn, but you can immediately catch, make a surprise pickup, mark, Pester as Bee or be tackled. Next turn you can play normally if healthy. An Out animal never returns this match.</p>`],
      ['Scoring and match endings',`
        <p><b>One touchdown ends the match.</b> Reach your scoring column carrying the ball, catch it there or pick it up there. A scoring pickup can be an ordinary collection, a bounce or a surprise recovery after a push.</p>
        <p>A ball lying in the end zone, a player without the ball or a successful throw alone scores nothing. A pushed carrier loses the ball before any score for moving. A catch or recovery can win with a tick and a surprise recovery can even win on the other team’s turn.</p>
        <p>Victory stops the chain immediately. Ignore leftover plays, rolls and even a pending injury. <b>Match point</b> means this success wins. <b>Scoring chance</b> means another step is needed. Neither alters the dice.</p>
        <p><b>Rematch</b> keeps squads, opponent, difficulty and playback. Players recover, Sprint returns and the starting draws are made again. Choose new teams or change mode to return to setup. Confirming the restart arrow abandons the current match, including pending rolls. Reloading also starts afresh.</p>`],
      ['Two-dice mathematics',`
        <p>Each die is fair and independent. The 36 ordered pairs are equally likely. Read 5+ as a dice sum of five or more. For ordinary checks, matching the target exactly succeeds. Count every pair at or above the required total. Tap a number to check. Percentages here are rounded to one decimal place where needed. The pitch shows whole percentages.</p>
        ${table('odds','Chances of rolling at least the number shown',['Roll','Pairs','Fraction','Chance'],Array.from({length:11},(_,i)=>{
          const n=i+2;
          return [need(n,'Dice total'),counts(n),counts(n)+'/36',percent(n)];
        }))}
        <p>Subtract the modifier from the target. A negative modifier makes the required roll higher. For consecutive checks multiply the exact fractions before rounding. Two rolls have 36 × 36 = 1,296 ordered possibilities. A hand-off has just one check.</p>
        <p>See 8.4 for dodging, 8.5 for pickups, 8.6 for passing and 8.7 for tackles. For Ouch use 8.8 instead. You want a low total there.</p>`],
      ['Frequently disputed rules',`
        ${[
          ['Can I catch after playing?', 'Yes, even for a touchdown. A tick only stops a new play.'],
          ['Can I tackle a stunned opponent?', 'Yes. They still occupy a square, and a push or injury can still happen.'],
          ['Can a stunned Bee force a dodge?', 'No. A healthy Bee with a tick can.'],
          ['Can I score on the other turn?', 'Yes. A surprise pickup in your scoring column wins.'],
          ['Can I pass then move?', 'Yes, if you haven’t moved and are still fit. The Action is spent even if the pass fails.'],
          ['Can I tackle then collect the ball?', 'You cannot move onto it after spending your Action. If it bounces onto you, you still try a surprise pickup.'],
          ['Can Bee fly over the ball?', 'Yes. Only landing on it triggers the normal pickup.'],
          ['Does double six always injure?', 'No. On a tackle it guarantees an Ouch roll unless the match ends first. Ouch can still be safe.'],
          ['Can a KO returnee catch immediately?', 'Yes. They can also mark and make surprise pickups.'],
          ['What if the bounce hits another player?', 'A healthy animal must roll. A stunned one sends it bouncing away.'],
          ['Can I pass back to the first passer?', 'Yes, on another play, if in range and fit. That animal still has a tick.']
        ].map(([q,a])=>`<h4>${q}</h4><p>${a}</p>`).join('')}`],
      ['Playing the computer',`
        <div class="play-step">${art('Hoot')}<p>You coach Purple. Green’s Coach Hoot keeps Rabbit, Cat and Fox, then randomly leaves out Bear, Bee or Tortoise before the opening draws.</p></div>
        <p><b>Easy</b> likes direct runs. <b>Hard</b> looks further ahead for hand-offs, combinations and ways to clear markers. Hoot can make mistakes. Same rules, same fair dice, no peek at future rolls.</p>
        <p>On Green’s turn, <b>Step by step</b> waits at each preview. Check the highlighted destination, tap a target for the odds, then use the gold Watch button. A Move or Action includes its first roll. Tap again for each follow-up. Hoot chooses the tactics and finishes plays.</p>
        <p><b>Auto</b> runs the same decisions for you. Switch back at any time. Dice already rolling finish first. Opening help, odds or the log pauses progression. On Purple’s turn you make the choices and start the rolls.</p>`]
    ];
    return tip('Settling an argument? Excellent. I’ve brought my very serious voice.')+
      '<div id="book">'+sections.map(([title,body],i)=>`<details><summary><span>8.${i+1}</span>${title}</summary><div class="entry">${body}</div></details>`).join('')+'</div>';
  }
  return {buildChapter,counts,percent};
});
