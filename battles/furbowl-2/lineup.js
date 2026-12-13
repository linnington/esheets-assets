// Picking a single reserve keeps every possible lineup legal, including the default five.
(() => {
  const R = window.FurbowlRules;
  const panel = document.getElementById('lineup');
  const roles = {
    Rabbit: 'Runner', Fox: 'Playmaker', Bear: 'Heavy hitter',
    Tortoise: 'Defender', Cat: 'All-rounder', Bee: 'Flying pest'
  };
  const notes = {
    Rabbit: 'Run 2 extra squares once per match.',
    Fox: 'Add 1 to every dodge roll.',
    Bear: 'Add 1 to injury rolls against rivals you tackle.',
    Tortoise: 'Take 2 off injury rolls against you.',
    Cat: 'Get knocked out instead of leaving the match for good.',
    Bee: 'Rivals starting beside you must dodge. Fly over players.'
  };
  const types = Object.keys(R.STATS);
  let reserves, coach, start;
  const $ = id => document.getElementById(id);
  const levels = {rookie:'Easy',legend:'Hard'};
  let solo, level = 'rookie';
  function modes() {
    document.body.className = 'purple selecting';
    $('modes').hidden = true;
    $('quick').hidden = false;
    panel.innerHTML = `
      <div class="matchday">
        <h2>Who’s playing?</h2>
        <div class="fixtures">
          <button id="computer" class="fixture green">
            <span class="poster"><span class="kicker">1 player</span>
              <span class="boss">${art('Hoot')}</span><b>Coach Hoot</b></span>
            <span class="ticket"><strong>Play the computer</strong>
              <span>Coach Purple · Easy or Hard</span>${art('next')}</span>
          </button>
          <button id="friend" class="fixture purple">
            <span class="poster"><span class="kicker">2 players</span>
              <span class="partners">${art('Fox')}${art('Rabbit')}${art('ball')}</span></span>
            <span class="ticket"><strong>Play a friend</strong>
              <span>Two coaches, one device</span>${art('next')}</span>
          </button>
        </div>
      </div>`;
    for (const mode of ['friend','computer']) $(mode).onclick = () => {
      solo = mode==='computer';
      reserves = {purple:'Bee',green:'Bee'};
      $('modes').hidden = false;
      sheet('purple');
    };
  }
  function difficulty() {
    return `<div class="levels" role="group" aria-labelledby="level-label"><strong class="kicker" id="level-label">Difficulty</strong>
      ${Object.keys(levels).map(k=>`<button data-level="${k}" aria-pressed="${level===k}">${levels[k]}</button>`).join('')}
      </div>`;
  }
  function card(type) {
    const s = R.STATS[type];
    return `<button class="player-card" data-animal="${type}">
      <span class="card-main">
        <span class="card-face">${art(type)}</span>
        <span class="card-bio"><strong>${type}</strong><small>${roles[type]}</small></span>
        <span class="card-status"></span>
      </span>
      <span class="ratings">
        ${['Move','Speed','Strength','Skill'].map((key,i)=>`<span>${key}<b>${[s.move,s.speed,s.str,s.skill][i]}</b></span>`).join('')}
      </span>
      <span class="card-trait"><b>${s.trait}${type==="Bee"?" + Flight":""}</b> ${notes[type]}</span>
    </button>`;
  }
  function choose(type) {
    reserves[coach] = type;
    for (const card of panel.querySelectorAll('.player-card')) {
      const starter = card.dataset.animal!==type;
      card.setAttribute('aria-pressed',String(starter));
      card.querySelector('.card-status').textContent = starter ? '✓' : 'Bench';
    }
    const starters = types.filter(t=>t!==type);
    document.getElementById('five').innerHTML = starters.map(t=>`<span class="portrait">${art(t)}</span>`).join('');
    document.getElementById('reserve').textContent = type+' sits out';
    document.getElementById('swap-hint').textContent = `Tap a starter to swap them for ${type}.`;
  }
  function sheet(team) {
    coach = team;
    const purple = team==='purple';
    document.body.className = team+' selecting';
    $('quick').hidden = !purple || solo;
    panel.innerHTML = `
      <div class="lineup-intro ${solo?'solo':''}">
        <div class="coach-name">${art('paw')} ${team} coach</div>
        <div><h2>Pick your five</h2><p id="swap-hint" aria-live="polite"></p></div>
        ${solo?'<span class="kicker">Against Hoot</span>':'<strong class="kicker">Team '+(purple?'1':'2')+' of 2</strong>'}
      </div>
      <div id="squad">${types.map(card).join('')}</div>
      <div class="team-strip${solo?' solo-strip':''}">
        ${purple?'':'<button class="secondary" id="change">Back</button>'}
        <div class="team-summary"><strong class="kicker">Starting five</strong><span id="reserve" aria-live="polite"></span></div>
        <div id="five" aria-hidden="true"></div>
        ${solo?difficulty():''}
        <button class="primary" id="confirm-team">${solo?'Face Hoot':purple?'Confirm Purple':'Kick off'} ${art('next')}</button>
      </div>`;
    choose(reserves[team]);
  }
  function passOver() {
    document.body.className = 'green selecting';
    document.getElementById('quick').hidden = true;
    panel.innerHTML = `<div class="pass-over">
      <div class="pair"><span class="purple">${art('paw')}</span>${art('end')}<span>${art('paw')}</span></div>
      <strong class="kicker">Purple team confirmed</strong>
      <h2>Over to Green!</h2><p>Pass the device to the Green coach.</p>
      <button class="primary" id="pick-green">Pick Green’s five ${art('next')}</button>
      <button class="secondary" id="change">Edit Purple</button>
    </div>`;
  }
  panel.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.level) {
      level = button.dataset.level;
      for (const b of panel.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed',String(b===button));
    } else if (button.dataset.animal) {
      if (reserves[coach]===button.dataset.animal) {
        document.getElementById('swap-hint').textContent = `To bring ${reserves[coach]} on, tap the player to leave out.`;
        return;
      }
      choose(button.dataset.animal);
      FurbowlSound.step();
    } else if (button.id==='change') sheet('purple');
    else if (button.id==='pick-green') sheet('green');
    else if (button.id==='confirm-team') {
      if (solo) {
        // Hoot keeps a runner and two playmakers. Pick a fifth before the toss.
        const bench = ['Tortoise','Bee','Bear'];
        start({...reserves,green:bench[Math.floor(Math.random()*bench.length)]},level);
      } else if (coach==='purple') passOver();
      else start(reserves);
    }
  };
  window.lineup = {
    roles,levels,
    open(kickoff) {
      start = kickoff;
      reserves = {purple:'Bee',green:'Bee'};
      document.querySelector('main').hidden = true;
      panel.hidden = false;
      document.getElementById('quick').onclick = () => start();
      $('modes').onclick = modes;
      modes();
    },
    close() {
      $('modes').hidden = true;
      panel.hidden = true;
      panel.replaceChildren();
      document.querySelector('main').hidden = false;
      document.getElementById('quick').hidden = true;
    }
  };
})();
