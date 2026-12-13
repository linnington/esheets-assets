// A read-only guide. Worked examples use the rules and never borrow a live match.
'use strict';
window.openGuide = function ({modal, dialog, die, sample, pct}) {
  const R = window.FurbowlRules;
  const token = (type,team='purple') => `<span class="portrait ${team}">${art(type)}</span>`;
  const tip = words => `<div class="tip">${art('Booth')}<p><b>Rocco</b> “${words}”</p></div>`;
  const count = spec => Math.round(spec.chance * 36);
  const cat = R.pickupSpec('Cat');
  const tactics = {
    Rabbit: 'Save a burst for the end zone. Avoid wrestling with the heavyweights.',
    Fox: 'Your safest pair of hands. Pass before a stronger rival gets close.',
    Bear: 'Knock the ball loose. Leave the long passes to someone else.',
    Tortoise: 'Guard a gap near home. Get there early – those legs are short.',
    Cat: 'Reach the loose ball and pass it on. Stay out of strength contests.',
    Bee: 'Land beside a runner to slow them down. With zero Skill, catching is risky.'
  };
  function players() {
    return Object.entries(R.STATS).map(([type,s]) => `
      <div class="scout">
        ${art(type)}
        <div><h4>${type} <span>${lineup.roles[type]}</span></h4>
          <div class="attributes">Move ${s.move} · Speed +${s.speed} · Strength ${s.str} · Skill +${s.skill}</div>
          <p>${type==='Bee' ? '<b>Pester</b> makes even a lone Bee force a dodge. <b>Flight</b> crosses players at no extra cost. Land on a free square.' :
          `<b>${s.trait}</b> · ${R.TRAITS[type].split(': ')[1]}`} ${tactics[type]}</p>
        </div>
      </div>`).join('');
  }
  function pickupExample(type) {
    const spec = R.pickupSpec(type);
    return `<div class="worked">
      <div><h4>${type} picks up the ball</h4>
        <p>Target ${spec.target} · Skill +${spec.modifier}</p>
        <strong>${spec.target} − ${spec.modifier} = ${spec.needed} on the dice</strong>
        <p>${count(spec)} winning pairs out of 36<br><b>${count(spec)} ÷ 36 ≈ ${pct(spec.chance)}</b></p>
        <p>First die across, second down. Bright squares work. The gold pair, 2 then 3, ${spec.needed<=5?'succeeds':'falls short'}.</p>
      </div>${sample({...spec,d1:2,d2:3},true)}
    </div>`;
  }
  function passExample() {
    // An isolated five-square pass, regardless of formation or whose turn it is.
    const s = R.newGame(()=>0);
    s.ball.carrierId = 'purple-Fox';
    Object.assign(R.byId(s,'purple-Cat'),{c:8,r:6});
    const p = R.passPreview(s,'purple-Fox','purple-Cat');
    return `Fox throws five squares to Cat. The throw needs ${p.throwRoll.needed}+ and the catch needs ${p.catchRoll.needed}+. Only good throws get a catch attempt, so we multiply the two chances.
      <strong class="sum">${count(p.throwRoll)}/36 × ${count(p.catchRoll)}/36 ≈ ${pct(p.chance)} complete</strong>`;
  }
  const topics = [
    ['Getting started', 'First touchdown wins', () => `
      <p>Get the ball into your colour’s end zone. <b>Run it in, catch it there or pick it up there</b> to win straight away.</p>
      <div class="mini-pitch">
        <span class="green">Green<br>scores</span>
        <div>${token('Cat')} Purple attacks right →</div>
        <div>← Green attacks left ${token('Rabbit','green')}</div>
        <span class="purple">Purple<br>scores</span>
      </div>
      <h4>Choose your opponent</h4>
      <p><b>Play a friend</b> on one device. Tap the animal to leave out, confirm Purple, then pass the device to Green. Pick again and tap <b>Kick off</b>. <b>Quick match</b> skips team selection for two friends with the original five.</p>
      <div class="play-step">${art('Hoot')}<div><h4>Play the computer</h4>
        <p>You’re Purple. Choose <b>Easy</b> or <b>Hard</b> beside <b>Face Hoot</b>. Easy loves a run. Hard looks for combinations. Same dice and rules for everyone. Either side can win the toss.</p></div></div>
      <p>Hoot’s turns use <b>Step by step</b> by default. Hoot chooses the move. Tap the gold <b>Watch</b> button to see it and any first roll, then tap for each follow-up roll. Tap a target for the odds. Switch to <b>Auto</b> to sit back. Open help or the log to pause between rolls.</p>
      <h4>Three plays. Three different animals.</h4>
      <p>Tap a ready player on the pitch or team list. In one play that animal can <b>Move once</b> and take <b>one Action</b>, in either order. An Action is a pass, a hand-off or a tackle.</p>
      <p>Tap a blue dot to move straight away. Amber means a dodge. Tap the ball to check pickup odds. For risky moves, read the preview before you roll.</p>
      <h4>Over to you</h4>
      <p>Tap <b>Finish play</b> to skip what’s left for this animal. After moving, the play ends automatically if no Action remains. A tick means that animal has played.</p>
      <p>After three plays against a friend, pass the device across. The next coach taps <b>Start Purple turn</b> or <b>Start Green turn</b>. Use <b>End turn</b> to give up any plays left, even if nobody can play.</p>`],
    ['Your first play', 'Cat sets up Rabbit', () => `
      <p>Choose <b>Quick match</b>. Whichever team starts, try this opening.</p>
      <div class="play-step">${token('Cat')}<div><h4>1 · Tap Cat, then the football</h4>
        <p>Cat can reach it in every starting formation. Check the preview. Tap <b>Roll pickup</b> when you’re ready.</p></div></div>
      <div class="cat-roll">
        <div>${die(2)}${die(4)}</div>
        <div><b>${cat.needed}+ to pick up · ${pct(cat.chance)} chance</b><br>2 + 4 = 6. Add Cat’s Skill +${cat.modifier} to reach the target of ${cat.target}. Success!</div>
      </div>
      <div class="play-step">${art('ball')}<div><h4>2 · Try a pass</h4>
        <p>A successful pickup is free. Cat has moved but still has an Action. Tap <b>Pass / hand-off</b>, then Rabbit. Check both numbers. Roll the throw and, if it’s on target, roll the catch.</p></div></div>
      ${tip('Tap Rabbit and Fox in turn to compare their chances before you roll. Rabbit can run further, but Fox has safer hands. Who gets your pass?')}
      <div class="play-step">${token('Rabbit')}<div><h4>3 · Send Rabbit racing</h4>
        <p>Caught it? Cat’s play ends. Rabbit hasn’t used a play by catching. Tap Rabbit and choose a dot towards your end zone. That’s your second play.</p></div></div>
      ${tip('Dropped it? Follow the glowing ball. A missed pickup ends Cat’s play. A missed throw or catch also sends the ball bouncing. Roll any surprise pickup the game shows, then see who can reach it.')}`],
    ['Dice & chances', 'What do I need to roll?', () => `
      <p>Add the two dice. <b>5+</b> means five or more in total. The target is the score you need <b>after</b> bonuses. For a pickup, subtract Skill from the target to find the roll you need.</p>
      <h4>Same target, different players</h4>
      <div class="compare">${['Fox','Cat','Bear'].map(type=>`<button data-example="${type}" aria-pressed="${type==='Fox'}">${art(type)} ${type} ${R.pickupSpec(type).needed}+</button>`).join('')}</div>
      <div id="example" aria-live="polite">${pickupExample('Fox')}</div>
      <h4>Why two dice?</h4>
      <p>With one die each face is equally likely. With two dice, some totals turn up more often. There are <b>6 × 6 = 36</b> equally likely pairs. Order matters. A 2 then a 3 and a 3 then a 2 both make five, in two different squares.</p>
      <p>Seven has six ways to appear, from 1 + 6 to 6 + 1. Twelve has just one, double six. That’s why aiming for 7+ is so much safer than needing 12.</p>
      <h4>Check a roll in a match</h4>
      <p>Tap a target such as <b>6+</b> before rolling to see the grid. Tap the settled dice or open <b>Match log → Last roll</b> afterwards. The gold outline shows your exact pair, even on a miss.</p>
      <p>Skill helps with the ball. Speed helps you dodge. Strength can help or hurt a tackle. Check the bonus or penalty shown beside the target. On an Ouch roll, low totals are safer.</p>
      <h4>Why is a pass harder?</h4><p>${passExample()}</p>`],
    ['Moving & passing', 'Move the ball', () => `
      <h4>One dot, one destination</h4>
      <p>Move is the most squares you can travel. A diagonal step counts as one. Go round other players, even team-mates. Bee can fly over them and the ball, but must land on a square without a player.</p>
      <p>Blue dots move immediately. On a risky move, use <b>Back</b> to rethink, or confirm with the gold button or a second deliberate tap on that destination. For Rabbit’s <b>Sprint +2</b>, choose a lightning bolt. Only an extended move spends Sprint.</p>
      <h4>Pick up a loose ball</h4>
      <p>Finish your Move on it with your Action still available. Roll two dice and add Skill to reach ${cat.target}. A success leaves the Action free. A miss ends your play. If you need a dodge too, roll that first.</p>
      <h4>Choose a receiver</h4>
      <p>Tap <b>Pass / hand-off</b> and compare team-mates before rolling. Count the shortest distance, including diagonals. The passer adds Skill to throw. The receiver adds their own Skill to catch. A hand-off only needs a catch.</p>
      <table><caption>Pass targets and maximum scatter</caption>
        <thead><tr><th>Range</th><th>Squares</th><th>Throw</th><th>Catch</th><th>Scatter</th></tr></thead>
        <tbody>${R.PASS_BANDS.map(b=>`<tr><th>${b.type}</th><td>${b.min===b.max?b.min:b.min+'–'+b.max}</td><td>${b.scatter?b.target:'–'}</td><td>${b.target}</td><td>${b.scatter || '–'}</td></tr>`).join('')}</tbody></table>
      <p>Catching is free. If the passer still has a Move, use it or tap <b>Finish play</b> before choosing another animal.</p>
      ${tip('Pass to a player who hasn’t had a go yet. Even a team-mate with a tick can catch and score, but only a fresh player can run or pass it on with a spare play.')}
      <h4>Where did it go?</h4>
      <p><b>Missed throw</b> · The ball scatters from the intended receiver. The last column shows the furthest it can go in squares.</p>
      <p><b>Dropped catch or failed pickup</b> · Bounce one square, or up to two on double one. Double one on a catch also stuns the receiver, even on a hand-off.</p>
      <p><b>Surprise pickup</b> · A ball landing on a player from either team gives them a free pickup attempt, even if they’ve played. So does being pushed onto the ball. It bounces off stunned animals. Keep rolling as prompted until it settles.</p>`],
    ['Tackles & dodges', 'Who’s marking whom?', () => `
      <div class="marking">
        <div class="neighbours" aria-hidden="true">${['Bear','','','','Fox','Cat','','',''].map(t=>`<span>${t?token(t,t==='Fox'?'purple':'green'):''}</span>`).join('')}</div>
        <div><h4>Count the eight neighbours</h4>
        <p>Even diagonals count. Bear and Cat are both beside Fox. Two or more rivals can block the escape, so Fox must <b>dodge</b> to start a Move.</p></div>
      </div>
      <p><b>Stunned players don’t mark.</b> If Bear is stunned, Cat alone can’t force Fox to dodge. A rival who’s already played still counts.</p>
      <p><b>Pester</b> · One opposing Bee is enough unless stunned. Check only where you start. Moving past opponents is safe. Even Bee must dodge, and nobody rolls more than one dodge per Move.</p>
      <h4>Escape on an amber dot</h4>
      <p>Add Speed to reach 8. Fox adds another 1 for Sneaky. Miss and you stay put, stunned. Your play ends and any ball you carried bounces one square away.</p>
      <h4>Tackle a neighbour</h4>
      <p>Tap <b>Tackle</b> and an adjacent rival, even a stunned one. Add your Strength and subtract theirs. Aim for 8. Bear against Fox adds 4 − 1 = 3, so needs 5+ on the dice.</p>
      <p><b>Hit</b> · Push them one square straight back. Another animal or the pitch edge blocks the push. Either way a carrier loses the ball. It scatters one square from their original spot.</p>
      <p><b>Miss</b> · You spend the Action. If you’re weaker and the dice alone total 4 or less, you’re stunned and drop any ball you hold.</p>
      <p><b>Big hit</b> · A successful tackle totalling 11 or more after Strength, or double six, triggers an Ouch roll after any loose ball is dealt with.</p>`],
    ['Meet the players', 'Pick a starting five', () => `
      <p>Move is distance. Speed helps dodges, Strength helps tackles and Skill helps with the ball. Both teams can choose the same five.</p>
      ${players()}`],
    ['Injuries & recovery', 'Back on your feet', () => `
      <p>After a big hit, roll <b>Ouch</b> for the player who was tackled. Add 1 if Bear made the tackle (Maul). Take off 2 if Tortoise took the hit (Shell). Both can apply.</p>
      <div class="injuries">
        <div><b>5 or less</b><div><h4>Safe</h4><p>No new injury. A player who was already stunned stays stunned.</p></div></div>
        <div><b>6–8</b><div><h4>Stunned ★★</h4><p>Drop the ball and miss your team’s next turn. Recover automatically at the start of its following turn. You still block the square and can be tackled, but can’t play, catch, pick up or mark.</p></div></div>
        <div><b>9–11</b><div><h4>Knocked out (KO)</h4><p>Leave the pitch. Roll <b>8+</b> at the start of each of your team’s turns to return. A miss means try again next turn. A success puts you in one of your first three columns. You can play from your next turn.</p></div></div>
        <div><b>12+</b><div><h4>Out</h4><p>Off for the rest of this match. Cat’s <b>Nine Lives</b> turns Out into a KO.</p></div></div>
      </div>${tip('Bear tackles Tortoise. The Ouch dice make 6. Add 1 for Maul, take off 2 for Shell. That’s 5. The shell doesn’t even need polishing.')}`],
    ['The complete rulebook','The complete rulebook',()=>rulebook.buildChapter({art,tip})]
  ];
  const labels = topics.map(([title],i)=>`<button data-topic="${i}" aria-controls="chapter"><span>${i+1}</span>${title}</button>`);
  modal.classList.add('guide');
  dialog('How to play',`
    <div class="topics" role="group" aria-label="Guide topics">${labels.join('')}</div>
    <select aria-label="Guide topic">${topics.map(([t],i)=>`<option value="${i}">${i+1} · ${t}</option>`).join('')}</select>
    <article id="chapter" tabindex="0" aria-labelledby="chapter-title"></article>`);
  const article = modal.querySelector('article'), select = modal.querySelector('select');
  let returnToTable;
  function read(i, focus) {
    returnToTable=null;
    article.setAttribute('aria-labelledby','chapter-title');
    const [,heading,body] = topics[i];
    modal.querySelectorAll('.topics button').forEach((b,n)=>b.setAttribute('aria-current',String(n===i)));
    select.value = i;
    const next = topics[i+1];
    article.innerHTML = `<h3 id="chapter-title">${heading}</h3>${body()}
      <footer>${i+1} / ${topics.length} <button data-topic="${next?i+1:0}">${next?next[0]:'Getting started'} ${art('next')}</button></footer>`;
    if (article.querySelector('#book')) {
      const list = document.createElement('div');
      list.append(...article.childNodes);
      article.append(list);
    }
    article.scrollTop = 0;
    if (focus) article.focus({preventScroll:true});
  }
  const content = modal.querySelector('#content');
  content.onclick = e => {
    const summary=e.target.closest('#book summary');
    if (summary) {
      e.preventDefault();
      const entry=summary.parentElement;
      const expand=!entry.open;
      for (const other of article.querySelectorAll('details')) other.open=expand && other===entry;
      if (expand) article.scrollTop+=entry.getBoundingClientRect().top-article.getBoundingClientRect().top;
      else summary.scrollIntoView({block:'nearest'});
      return;
    }
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.need) {
      const n=Number(button.dataset.need);
      const top=article.scrollTop, list=article.firstElementChild;
      const detail=document.createElement('div');
      detail.className='dice-study';
      detail.innerHTML=`<button id="back-to-table">← Back to the table</button>
        <h3 id="study-title">${button.getAttribute('aria-label').split(',')[0]} · ${n}+</h3>
        <p>First die across, second down. The bright squares reach ${n} or more.</p>
        ${sample({needed:n})}
        <strong class="sum">${rulebook.counts(n)} out of 36 · ${rulebook.percent(n)}</strong>`;
      article.setAttribute('aria-labelledby','study-title');
      list.hidden=true;
      article.append(detail);
      article.scrollTop=0;
      detail.querySelector('button').focus({preventScroll:true});
      returnToTable=()=>{
        detail.remove();
        list.hidden=false;
        article.setAttribute('aria-labelledby','chapter-title');
        button.focus({preventScroll:true});
        article.scrollTop=top;
        returnToTable=null;
      };
      return;
    }
    if (button.id==='back-to-table') return returnToTable();
    if (button.dataset.topic) read(+button.dataset.topic,true);
    if (button.dataset.example) {
      for (const b of article.querySelectorAll('[data-example]')) b.setAttribute('aria-pressed',String(b===button));
      article.querySelector('#example').innerHTML = pickupExample(button.dataset.example);
    }
  };
  select.onchange = () => read(+select.value,false);
  read(0,false);
  modal.addEventListener('close', () => {
    content.onclick = null;
    modal.classList.remove('guide');
    if (content.contains(article)) content.replaceChildren();
  },{once:true});
};
