// Time one Green decision at a time. The UI owns selection, previews and rolls.
// A new render, interruption or reset invalidates the previous job.
window.dugout = (() => {
  'use strict';
  const workerURL=new URL('coach-worker.js',document.currentScript.src);
  let timer, worker, busy=false, epoch=0;
  function stop() {
    worker?.terminate();
    worker=null;
    busy=false;
  }
  function cancel() {
    epoch++;
    clearTimeout(timer);
    if (busy) stop();
  }
  function schedule(ms,action) {
    cancel();
    const token=epoch;
    timer=setTimeout(()=>{
      if (token===epoch) action();
    },ms);
  }
  function think(game,level,deliver) {
    cancel();
    const token=epoch, position=Hoot.position(game);
    function answer(cmd) {
      if (epoch!==token) return;
      busy=false;
      if (worker) worker.onmessage=worker.onerror=null;
      cancel();
      deliver(cmd);
    }
    function fallback(timeout=false) {
      if (epoch!==token) return;
      // A blocked or slow worker must not strand the turn.
      stop();
      let cmd;
      try { cmd=Hoot.choose(position,timeout && level==='legend'?'pro':level); }
      catch { cmd={kind:game.activeId?'finish':'end'}; }
      answer(cmd);
    }
    try {
      // Keep the worker warm between decisions, terminate it on interruption.
      worker ||= new Worker(workerURL);
      busy=true;
      worker.onmessage=e=>answer(e.data);
      worker.onerror=e=>{e.preventDefault(); fallback();};
      timer=setTimeout(()=>fallback(true),1800);
      worker.postMessage({position,level});
    } catch { fallback(); }
  }
  const quips = [
    '“I’ve done the maths. Twice. Once with my eyes shut.”',
    '“My lucky pencil says to go left.”',
    '“If in doubt, look wise. Works for me.”',
    '“Eyes on the ball. Both of them. All the way round.”',
    '“I’ve got a plan. It’s on the back of a biscuit.”',
    '“Nobody panic. I’ve brought a spare clipboard.”'
  ];
  function plan(cmd,a,b) {
    switch (cmd.reason) {
      case 'pickup': return 'Get the ball in the end zone to win.';
      case 'tackle': return 'Try to push the opposition out of position.';
      case 'pester': return 'Land beside '+b.type+' to force a dodge.';
      case 'assist': return 'Make room for the runner by tackling a marker.';
      case 'release': return 'A push could clear the way for a winning run.';
      case 'strip': return 'A hit knocks the ball loose.';
      case 'chase': return 'Get next to the carrier for a tackle.';
      case 'sprint relay': return 'Hoot’s spotted a route using Rabbit’s Sprint.';
      case 'relay': return 'Keep a runner fresh for a dash to the line.';
      case 'catch': return 'Hoot’s lining up a catch in the end zone.';
      case 'run': return 'A route to the end zone!';
      case 'recover': return 'Go for the loose ball.';
      case 'support': return 'Give the ball carrier some support.';
      case 'cover': return 'Close down the carrier.';
      case 'close': return 'Get closer to the loose ball.';
      case 'carry': return 'Take the ball upfield.';
      case 'advance': return 'Give a fresh runner the ball.';
      case 'pressure': return 'Put pressure on the opposition.';
      default: return a.type+' is ready.';
    }
  }
  return {cancel,stop,schedule,think,plan,quips};
})();
