(() => {
  const recent = [];
  const lines = {
    Bee: [
      'Bee’s brought six boots and still refuses to run.',
      'Tiny yellow shirt. Enormous personal space issues.',
      'Bee has a season ticket to the opposition’s ear.',
      'The referee’s asked Bee to stop hovering over the result.',
      'Bee’s on the wing. Both of them, in fact.',
      'The away fans have put lids on their fizzy drinks.'
    ],
    Rabbit: [
      'Photograph the finish. Nobody’s seeing it live.',
      'Rabbit’s ears arrived half a second before the rest.',
      'That’s a lot of acceleration for someone powered by salad.',
      'Rabbit’s feet are still going. Could somebody tell them?'
    ],
    Fox: [
      'Fox has already worked out the angles. And your lunch PIN.',
      'Fox calls that one “definitely within the rules”.',
      'The tail went left. The rest of Fox went right.',
      'Fox looks innocent. A worrying development.'
    ],
    Bear: [
      'Bear’s warm-up involved moving the team bus.',
      'Bear is quick over short distances. Particularly downhill.',
      'The ground staff have requested smaller footprints.',
      'Bear’s idea of a light snack is half-time.'
    ],
    Tortoise: [
      'Blink and you’ll still see Tortoise.',
      'Tortoise is in top gear. There’s one gear.',
      'Great footwork from the only player with a built-in changing room.',
      'The shell is aerodynamic. The legs are doing their best.'
    ],
    Cat: [
      'Cat has studied the tactics board. Mostly by sitting on it.',
      'Cat is playing for the team. Apparently.',
      'There’s a laser pointer in the stands. This could get messy.',
      'Cat lands on all fours and gives the turf a warning.'
    ]
  };
  function pick(options) {
    const fresh = options.filter(x => !recent.includes(x));
    const pool = fresh.length ? fresh : options;
    const line = pool[Math.floor(Math.random()*pool.length)];
    recent.push(line);
    if (recent.length > 10) recent.shift();
    return line;
  }
  function buildUp(stakes, who, receiver) {
    const need = stakes.needed+'+';
    if (stakes.level === 'match') {
      if (stakes.surprise) {
        const team = stakes.team === 'green' ? 'Green' : 'Purple';
        return pick([`Plot twist! ${team} ${who} can win it here. ${need} to scoop it up!`,
          `It’s landed on ${team} ${who}! ${need} for a surprise winner.`]);
      }
      if (stakes.label==='Catch') return pick([
        `${who} needs ${need} for the win. Nobody rustle a crisp packet.`,
        `Catch this and ${who} wins it. I’ve paused my sandwich.`,
        `${need} and ${who} is a hero. Even the Mexican wave’s holding still.`,
        `${who}, ${need} to win. The trophy engraver’s got the shakes.`
      ]);
      if (stakes.label==='Dodge') return pick([
        `One last dodge for ${who}. ${need} and the roof comes off!`,
        `${who} needs ${need} to slip through and win. Mind the laces!`,
        `Dodge for glory, ${who}! ${need}. I can’t watch. I’m watching.`
      ]);
      return pick([`${who} needs ${need} to win. Just pick it up. Easy from up here.`,
        `${who}, that’s the winning ball. ${need}. No fancy stuff!`,
        `${need} and ${who} wins it. Who’s been polishing the ball?`]);
    }
    if (stakes.label==='Throw') return pick([
      `${who} needs ${need}. Then ${receiver} could catch it for the win!`,
      `${receiver}’s in the end zone. ${who}, send it first class! ${need}.`
    ]);
    if (stakes.label==='Dodge') return pick([
      `${who} needs ${need} to dodge. Then a pickup for the win!`,
      `Two hurdles for ${who}. Dodge on ${need}, then scoop up the winner!`
    ]);
    const {sprint,dodge} = stakes.run;
    if (dodge) return `${who} can catch on ${need}. Then ${sprint?'Sprint and ':''}a ${dodge.needed}+ dodge could win it!`;
    if (sprint) return `Rabbit needs ${need}. Then Sprint could win it. Cue the carrots!`;
    return pick([`${who} needs ${need}. Catch it and the end zone’s in reach!`,
      `${who} could run in the winner next play. First, a ${need} catch!`]);
  }
  function reaction(last, stakes) {
    const {label, total, success, chance, injury, title} = last;
    const who = title.split(' ')[1];
    if (label === 'Tackle' && last.needed === 12 && success) {
      if (who === 'Bee') return 'ONE IN 36! Bee has just flattened Bear. That’s the last time he calls it “his” honey.';
      if (who === 'Rabbit') return 'ONE IN 36! Rabbit has just folded a Bear. Check those carrots!';
    }
    if (stakes?.level === 'match' && !success && total!==2) {
      if (total === last.needed-1) return pick([
        'I’d already let go of the confetti. Can we get it back?',
        `${who} was a whisker away from the trophy. A very thin whisker.`,
        'The band played the first note. Just the one.'
      ]);
      return pick([`So close to glory! ${who} will want that one back.`,
        'No touchdown! The brass band’s swallowed a very small note.',
        'Still all to play for! Somebody fetch me a chair.']);
    }
    if (last.pesterId) return pick(success ?
      [`${who} escapes! Bee’s still arguing with the empty shirt.`, 'That sidestep was sponsored by insect repellent.'] :
      ['Bee has turned a routine move into a school picnic.', 'One tiny buzz. Six feet of emergency dancing.']);
    if (label === 'Catch' && !success && total===2)
      return 'Two ones, two squares of trouble. Even the ball looks rattled.';
    if (label === 'Ouch') {
      if (last.stillStunned) return 'Still counting stars. At least we haven’t added any.';
      if (who === 'Cat' && total + last.modifier >= 12) return 'Cat has used a life. The referee has lost count.';
      if (injury === 'out') return pick(['That’s a very long walk to the showers.', 'An early bath. The rubber duck was still warming up.']);
      if (injury) return pick(['How many fingers am I holding up? No, that’s a pie.', 'The physio’s coming on with a bag of frozen peas.', 'Apparently the pitch is spinning. It looks fine from here.']);
      return pick(['Only the pride will need an ice pack.', 'Straight back up! Even the grass looks relieved.']);
    }
    if (total === 2) return pick(label === 'Throw' ? ['An absolute potato of a pass!', 'Who ordered a football in row Z?'] :
      ['Snake eyes! Somebody put those dice in detention.', 'Double one. Even the maths department winced.', 'Two lonely dots. A minute’s silence for the plan.']);
    if (success && chance <= 1/6) return pick(['Against the odds! The stats desk has tipped over.', 'Somebody get the replay. Nobody here believes me!']);
    if (!success && chance >= .8) return pick(['That looked so easy on the whiteboard.', 'I’d already written the headline. Where’s my rubber?']);
    if (total === 12) return pick(['Double six! Those dice deserve a lap of honour.', 'Twelve! The crowd’s gone completely bananas.']);
    const calls = {
      Pickup: success ? [`${who} scoops it up like the last chip on the plate.`, 'Clean pickup. No grass in the sandwich.'] :
        [`${who} bends down with all the grace of a wardrobe.`, 'That ball’s got somewhere else to be.', 'Check the ball for butter.'],
      Throw: success ? ['Air mail! Special delivery incoming.', 'That pass has its own flight number.'] :
        ['Lovely pass to absolutely nobody.', 'A souvenir for the crowd?'],
      Catch: success ? [`${who} makes it stick! Check those paws for jam.`, 'Caught it! The juggling lessons paid off.'] :
        last.passType === 'Hand-off' ? ['Dropped at close range. The ball barely had to commute.', 'One square away. So near, yet so mortifying.'] :
        last.passType === 'Long pass' ? ['All that way for a bounce! I’d packed it a lunch.', `${who} tracked it for miles. Lost it in the last inch.`] :
        [`${who} had it! Briefly. Very, very briefly.`, 'The ball has declined the invitation to stay.'],
      Tackle: success ? ['That tackle registered in the geography lab!', 'Someone just moved house without packing.', 'I felt that up here in the booth.'] :
        ['More of a firm hug than a tackle.', 'The referee awards zero points for interpretive dance.', 'A brave experiment. Let’s file the results quietly.'],
      Dodge: success ? ['They’ll need a slow-motion replay to find those ankles.', 'Left the defenders marking fresh air.'] :
        ['An excellent tackle by the grass.', 'The ground came up very quickly there.'],
      'KO return': success ? ['Back in business. The ice pack gets a rest.', 'The sub bench just got a little roomier.'] :
        ['Still seeing two footballs.', 'Another turn on orange-slice duty.']
    };
    return pick([...calls[label], ...(success ? lines[who].slice(2) : [])]);
  }
  function score(type,team,roll) {
    if (roll?.surprise) {
      const winner = team==='purple'?'Purple':'Green';
      return pick([`${winner} ${type} wins it off the bounce! Who wrote that script?`,
        `Special delivery for ${winner} ${type}. It’s the trophy!`]);
    }
    if (roll && roll.total===roll.needed) return pick([
      `Exactly ${roll.needed}! ${type} wins it without wasting a single pip!`,
      `Right on the number! ${type} owes the maths department a biscuit.`
    ]);
    return pick([
      `${type} takes the glory! I’ve just thrown my notes in the air!`,
      'THEY’VE DONE IT! That noise was my chair going over.',
      'What a finish! The trophy’s full of orange squash!'
    ]);
  }
  window.booth = { buildUp, reaction, move: type => pick(lines[type]), score };
})();
