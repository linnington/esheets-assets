// Copyright © 2026 esheets.io. All rights reserved.
(function () {
  'use strict';

  const Core = window.SnowballCore;
  const C = Core.CONFIG;
  const canvas = document.getElementById('battlefield');
  const ctx = canvas.getContext('2d', { alpha: false });
  const minimap = document.getElementById('minimap');
  const miniCtx = minimap.getContext('2d');

  const ui = {
    game: document.getElementById('game'),
    teamCards: [document.getElementById('team-ember-card'), document.getElementById('team-frost-card')],
    teamHealth: [document.getElementById('team-ember-health'), document.getElementById('team-frost-health')],
    teamRosters: [document.getElementById('team-ember-roster'), document.getElementById('team-frost-roster')],
    turn: document.getElementById('turn-label'),
    wind: document.getElementById('wind-label'),
    angle: document.getElementById('angle-input'),
    power: document.getElementById('power-input'),
    left: document.getElementById('direction-left'),
    right: document.getElementById('direction-right'),
    fire: document.getElementById('fire-button'),
    center: document.getElementById('center-button'),
    lastImpact: document.getElementById('last-impact-button'),
    sound: document.getElementById('sound-button'),
    fullscreen: document.getElementById('fullscreen-button'),
    newMatch: document.getElementById('new-match-button'),
    controls: document.getElementById('controls'),
    overlay: document.getElementById('match-overlay'),
    modeOverlay: document.getElementById('mode-overlay'),
    resultTitle: document.getElementById('result-title'),
    resultDetail: document.getElementById('result-detail'),
    playAgain: document.getElementById('play-again-button'),
    mainMenu: document.getElementById('main-menu-button'),
    toast: document.getElementById('toast'),
    blockedWarning: document.getElementById('blocked-warning'),
    startGame: document.getElementById('start-game-button'),
    difficultyGroup: document.getElementById('difficulty-group'),
    weaponPanel: document.getElementById('weapon-panel'),
    weaponButtons: [...document.querySelectorAll('[data-weapon]')],
  };

  let match;
  let camera;
  let viewport = { width: window.innerWidth, height: window.innerHeight, dpr: 1 };
  let accumulator = 0;
  let lastFrameTime = performance.now() / 1000;
  let impact = null;
  let particles = [];
  let toastTime = 0;
  let frameRequest = 0;
  let audioContext = null;
  let audioNodes = new Set();
  let soundEnabled = true;
  let dragging = null;
  let adjustRepeat = null;
  let seedCounter = 0;
  let cosmeticRandom = Math.random;
  let clouds = [];
  let atmosphereTime = 0;
  let cloudDriftOffset = 0;
  let damageNumbers = [];
  let reactions = [];
  let characterDebris = [];
  let shakeTime = 0;
  let shakeDuration = 0;
  let shakeStrength = 0;
  let renderCameraX = 0;
  let renderCameraY = 0;
  let modeChooserOpen = false;
  let computerTurn = null;
  let currentSettings = { playerMode: 'single', length: 'medium', difficulty: 'medium', rules: 'classic' };

  const mountainLayers = [
    { color: '#b4d9e7', base: 0.61, amplitude: 90, wavelength: 520, speed: 0.11 },
    { color: '#8fc4d9', base: 0.69, amplitude: 120, wavelength: 430, speed: 0.21 },
    { color: '#69a8c2', base: 0.78, amplitude: 105, wavelength: 350, speed: 0.33 },
  ];
  const HIT_REACTIONS = ['That smarts!', 'Ice shot!', 'My buttons!', 'Cold-blooded!'];
  const DIRECT_REACTIONS = ['Right in the coal!', 'Carrot catastrophe!', 'Snow mercy!', 'Oof avalanche!'];
  const NEAR_REACTIONS = ['Bit close!', 'Missed my carrot!', 'Snow chance!', 'Nearly slushed!'];

  function activePlayer() { return Core.activePlayer(match); }
  function playerById(playerId) { return Core.playerById(match, playerId); }
  function activeTeam() { return match.teams[match.activeTeamIndex]; }
  function isComputerTurn() { return Boolean(match && activeTeam().controller === 'computer'); }

  function resize() {
    viewport.width = Math.max(320, window.innerWidth);
    viewport.height = Math.max(320, window.innerHeight);
    viewport.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(viewport.width * viewport.dpr);
    canvas.height = Math.round(viewport.height * viewport.dpr);
    if (camera) {
      camera.viewWidth = viewport.width;
      camera.viewHeight = viewport.height;
      updateCameraBottomAllowance();
      Core.clampCamera(camera);
    }
    resizeMinimap();
  }

  function updateCameraBottomAllowance() {
    if (!camera) return;
    const stack = document.getElementById('control-stack').getBoundingClientRect();
    const obscuredHeight = stack.height > 0 ? Math.max(0, viewport.height - stack.top) : C.CAMERA_BOTTOM_ALLOWANCE;
    const indicatorClearance = Math.max(0, C.CRATER_MAX_Y + 40 - C.WORLD_HEIGHT);
    camera.bottomAllowance = Math.ceil(obscuredHeight + indicatorClearance);
    ui.game.style.setProperty('--command-bar-clearance', `${Math.ceil(obscuredHeight + 8)}px`);
  }

  function targetCameraOnPlayer(player, preferredOffset) {
    const stack = document.getElementById('control-stack').getBoundingClientRect();
    const unobscuredBottom = stack.height > 0 ? stack.top : viewport.height;
    const preferredScreenY = (preferredOffset == null ? 70 : preferredOffset) + viewport.height * 0.55;
    const visibleScreenY = Math.min(preferredScreenY, unobscuredBottom - 42);
    camera.targetX = player.x - camera.viewWidth * 0.5;
    camera.targetY = player.y - visibleScreenY;
    return Core.clampCamera(camera);
  }

  function resizeMinimap() {
    const rect = minimap.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * viewport.dpr));
    const height = Math.max(1, Math.round(rect.height * viewport.dpr));
    if (minimap.width !== width || minimap.height !== height) {
      minimap.width = width;
      minimap.height = height;
    }
  }

  function freshSeed() {
    seedCounter += 1;
    return ((Date.now() & 0xffffffff) ^ Math.floor(performance.now() * 1000) ^ (seedCounter * 2654435761)) >>> 0;
  }

  function cancelComputerTurn() {
    computerTurn = null;
  }

  function newMatch(forcedSeed, requestedSettings) {
    stopAdjustment();
    cancelDrag();
    cancelComputerTurn();
    currentSettings = Core.normalizeMatchSettings(requestedSettings || currentSettings);
    match = Core.createMatch(forcedSeed == null ? freshSeed() : forcedSeed, currentSettings);
    cosmeticRandom = Core.makeRandom(match.seed ^ 0xa531c7e9);
    clouds = createClouds(match.seed);
    impact = null;
    particles = [];
    damageNumbers = [];
    reactions = [];
    characterDebris = [];
    shakeTime = 0;
    shakeDuration = 0;
    shakeStrength = 0;
    atmosphereTime = 0;
    cloudDriftOffset = 0;
    accumulator = 0;
    canvas.classList.remove('dragging');
    ui.overlay.hidden = true;
    ui.modeOverlay.hidden = true;
    modeChooserOpen = false;
    ui.controls.removeAttribute('aria-hidden');
    canvas.focus({ preventScroll: true });
    camera = Core.createCamera(viewport.width, viewport.height);
    const player = activePlayer();
    targetCameraOnPlayer(player, 80);
    camera.x = camera.targetX;
    camera.y = camera.targetY;
    camera.mode = 'player';
    syncControlsFromPlayer();
    updateUI();
    showToast(`${player.name.toUpperCase()} STARTS`, 1.5);
    startComputerTurnIfNeeded();
  }

  function showModeChooser() {
    stopAdjustment();
    cancelDrag();
    modeChooserOpen = true;
    ui.overlay.hidden = true;
    ui.modeOverlay.hidden = false;
    ui.controls.setAttribute('aria-hidden', 'true');
    cancelComputerTurn();
    setChooserSettings(currentSettings);
    updateUI();
    window.setTimeout(() => ui.startGame.focus({ preventScroll: true }), 0);
  }

  function selectedValue(name) {
    return ui.modeOverlay.querySelector(`input[name="${name}"]:checked`).value;
  }

  function chooserSettings() {
    return {
      playerMode: selectedValue('player-mode'),
      length: selectedValue('match-length'),
      difficulty: selectedValue('difficulty'),
      rules: selectedValue('rules'),
    };
  }

  function setChooserSettings(settings) {
    const normalized = Core.normalizeMatchSettings(settings);
    for (const [name, value] of [['player-mode', normalized.playerMode], ['match-length', normalized.length], ['difficulty', normalized.difficulty], ['rules', normalized.rules]]) {
      const input = ui.modeOverlay.querySelector(`input[name="${name}"][value="${value}"]`);
      if (input) input.checked = true;
    }
    updateDifficultyVisibility();
  }

  function updateDifficultyVisibility() {
    const single = selectedValue('player-mode') === 'single';
    ui.difficultyGroup.hidden = !single;
    ui.difficultyGroup.disabled = !single;
  }

  function syncControlsFromPlayer() {
    const player = activePlayer();
    ui.angle.value = String(player.angle);
    ui.power.value = String(player.power);
    updateDirectionButtons();
    updateBlockedWarning();
  }

  function commitControls() {
    if (!match || match.phase !== 'aiming' || isComputerTurn()) return;
    const player = activePlayer();
    player.angle = committedValue(ui.angle, player.angle);
    player.power = committedValue(ui.power, player.power);
    ui.angle.value = String(player.angle);
    ui.power.value = String(player.power);
    updateBlockedWarning();
  }

  function committedValue(input, currentValue) {
    const text = input.value.trim();
    if (text === '') return currentValue;
    const numeric = Number(text);
    if (!Number.isFinite(numeric)) return currentValue;
    return Core.clamp(Math.round(numeric), Number(input.min), Number(input.max));
  }

  function previewControl(kind) {
    if (!match || match.phase !== 'aiming' || isComputerTurn()) return;
    const input = kind === 'angle' ? ui.angle : ui.power;
    const text = input.value.trim();
    if (text === '') return;
    const numeric = Number(text);
    if (!Number.isFinite(numeric) || numeric < Number(input.min) || numeric > Number(input.max)) return;
    activePlayer()[kind] = Math.round(numeric);
    updateBlockedWarning();
  }

  function updateBlockedWarning() {
    const blocked = Boolean(match && !modeChooserOpen && match.phase === 'aiming' && !isComputerTurn() && Core.isLaunchBlocked(activePlayer(), match.terrain));
    ui.blockedWarning.hidden = !blocked;
  }

  function setDirection(direction) {
    if (match.phase !== 'aiming' || isComputerTurn()) return;
    activePlayer().direction = direction < 0 ? -1 : 1;
    updateDirectionButtons();
  }

  function updateDirectionButtons() {
    const left = activePlayer().direction < 0;
    ui.left.classList.toggle('selected', left);
    ui.right.classList.toggle('selected', !left);
    ui.left.setAttribute('aria-pressed', String(left));
    ui.right.setAttribute('aria-pressed', String(!left));
  }

  function windText(value) {
    const strength = Math.round(Math.abs(value));
    if (strength < 3) return 'WIND · CALM';
    return `WIND ${value < 0 ? '◀' : '▶'} ${strength}`;
  }

  function updateUI() {
    if (!match) return;
    match.teams.forEach((team, teamIndex) => updateTeamCard(team, teamIndex));
    ui.wind.textContent = windText(match.wind);

    const player = activePlayer();
    const labels = {
      aiming: `${player.name.toUpperCase()}'S TURN`,
      flight: 'SNOWBALL AWAY',
      impact: 'IMPACT',
      focusing: `NEXT: ${player.name.toUpperCase()}`,
      'computer-thinking': `${player.name.toUpperCase()} IS THINKING`,
      'computer-aiming': `${player.name.toUpperCase()} IS AIMING`,
      gameover: 'MATCH COMPLETE',
    };
    ui.turn.textContent = modeChooserOpen ? 'CHOOSE A MATCH' : (labels[match.phase] || '');
    const canAim = match.phase === 'aiming' && !modeChooserOpen && !isComputerTurn();
    if (!canAim) stopAdjustment();
    ui.fire.disabled = !canAim;
    ui.angle.disabled = !canAim;
    ui.power.disabled = !canAim;
    ui.left.disabled = !canAim;
    ui.right.disabled = !canAim;
    ui.center.disabled = !canAim;
    ui.lastImpact.disabled = !canAim || !player.previousImpact;
    document.querySelectorAll('[data-adjust]').forEach((button) => { button.disabled = !canAim; });
    updateWeaponUI(canAim);
    updateBlockedWarning();
  }

  function updateWeaponUI(canAim) {
    const tactical = match.settings.rules === 'tactical';
    ui.weaponPanel.hidden = !tactical || modeChooserOpen;
    ui.game.classList.toggle('tactical-rules', tactical && !modeChooserOpen);
    if (!tactical) match.selectedWeaponId = 'standard';
    const team = activeTeam();
    for (const button of ui.weaponButtons) {
      const weaponId = button.dataset.weapon;
      const remaining = team.ammunition[weaponId];
      const available = Core.weaponAvailable(match, team.id, weaponId);
      const selected = match.selectedWeaponId === weaponId;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = !canAim || !available;
      button.querySelector('.weapon-ammo').textContent = remaining == null ? '∞' : String(remaining);
      button.setAttribute('aria-label', `${Core.WEAPONS[weaponId].name}, ${remaining == null ? 'unlimited ammunition' : `${remaining} remaining`}. ${Core.WEAPONS[weaponId].purpose}`);
      button.title = Core.WEAPONS[weaponId].purpose;
    }
    updateCameraBottomAllowance();
    Core.clampCamera(camera);
  }

  function selectWeapon(weaponId) {
    if (!match || modeChooserOpen || match.phase !== 'aiming' || isComputerTurn()) return false;
    if (!Core.weaponAvailable(match, activePlayer().teamId, weaponId)) return false;
    match.selectedWeaponId = weaponId;
    updateUI();
    showToast(Core.WEAPONS[weaponId].name.toUpperCase(), 0.65);
    return true;
  }

  function updateTeamCard(team, teamIndex) {
    const members = team.memberIds.map((id) => playerById(id));
    const totalHealth = members.reduce((sum, player) => sum + player.health, 0);
    ui.teamHealth[teamIndex].textContent = `❤️ ${totalHealth}`;
    ui.teamHealth[teamIndex].setAttribute('aria-label', `${team.name} total health ${totalHealth}`);
    ui.teamCards[teamIndex].classList.toggle('active', match.activeTeamIndex === teamIndex && match.phase !== 'gameover' && !modeChooserOpen);
    ui.teamRosters[teamIndex].replaceChildren(...members.map((player) => {
      const row = document.createElement('div');
      row.className = 'snowman-status';
      row.dataset.playerId = player.id;
      row.classList.toggle('active', player.id === match.activePlayerId && match.phase !== 'gameover' && !modeChooserOpen);
      row.classList.toggle('defeated', player.health <= 0);
      row.setAttribute('aria-label', `${player.name}, ${player.health} health${player.health <= 0 ? ', defeated' : ''}`);
      const name = document.createElement('span');
      name.className = 'unit-name';
      name.textContent = player.name;
      const health = document.createElement('span');
      health.className = 'unit-health';
      health.textContent = `❤️ ${player.health}`;
      const track = document.createElement('span');
      track.className = 'health-track';
      const fill = document.createElement('i');
      fill.style.width = `${player.health}%`;
      fill.style.background = team.color;
      track.append(fill);
      row.append(name, health, track);
      return row;
    }));
  }

  function fire(computerInitiated = false) {
    const initiatedByComputer = computerInitiated === true;
    const computer = isComputerTurn();
    const permittedPhase = initiatedByComputer ? match && match.phase === 'computer-aiming' : match && match.phase === 'aiming';
    if (!match || modeChooserOpen || !permittedPhase || match.projectile || match.result || computer !== initiatedByComputer) return false;
    if (initiatedByComputer) match.phase = 'aiming';
    else commitControls();
    const weaponId = match.selectedWeaponId || 'standard';
    if (!Core.acceptShot(match, weaponId)) return false;
    stopAdjustment();
    cancelDrag();
    unlockAudio();
    match.projectile = Core.createProjectile(activePlayer(), match.wind, weaponId);
    match.selectedWeaponId = 'standard';
    cancelComputerTurn();
    match.phase = 'flight';
    match.phaseTime = 0;
    camera.mode = 'projectile';
    playShoot();
    updateUI();
    return true;
  }

  function finishShot(event) {
    const projectile = match.projectile;
    const weaponId = projectile.weaponId || 'standard';
    const weapon = Core.weaponById(weaponId);
    const shooter = match.players.find((player) => player.id === projectile.owner);
    shooter.previousPath = match.projectile.path.slice();
    const lastPoint = shooter.previousPath[shooter.previousPath.length - 1];
    if (!event || event.type === 'expired') {
      const visibleEndpoint = shooter.previousPath.slice().reverse().find((point) => point.x >= 0 && point.x <= C.WORLD_WIDTH && point.y >= C.CAMERA_MIN_Y && point.y <= C.WORLD_HEIGHT) || lastPoint;
      shooter.previousImpact = visibleEndpoint ? { x: visibleEndpoint.x, y: visibleEndpoint.y, kind: 'out-of-range' } : null;
      impact = visibleEndpoint ? { x: visibleEndpoint.x, y: visibleEndpoint.y, radius: 0 } : null;
      match.projectile = null;
      match.phase = 'impact';
      match.phaseTime = 0.42;
      if (impact) Core.cameraTargetFor(camera, impact.x, impact.y, 0.5);
      camera.mode = 'impact';
      showToast('OUT OF RANGE', 0.8);
      updateUI();
      return;
    }

    shooter.previousImpact = { x: event.x, y: event.y, kind: 'impact' };
    impact = { x: event.x, y: event.y, radius: weapon.id === 'drift' ? weapon.moundWidth / 2 : weapon.craterRadius };
    const craterSurfaceY = Math.max(event.y, Core.terrainAt(match.terrain, event.x));
    let damage = [];
    if (weapon.id === 'drift') {
      Core.depositTerrain(match.terrain, event.x, weapon.moundWidth, weapon.moundHeight);
      Core.stepFallingPlayers(match.players, match.terrain, 0);
    } else {
      Core.deformTerrain(match.terrain, event.x, craterSurfaceY, weapon.craterRadius);
      damage = Core.applyExplosion(match.players, event.x, event.y, event.directPlayerId, weapon.id);
    }
    const strongestDamage = damage.reduce((maximum, item) => Math.max(maximum, item.damage), 0);
    spawnImpactParticles(event.x, event.y, strongestDamage, weapon.id);
    startCameraShake(weapon.id === 'drift' ? 13 : strongestDamage || (weapon.id === 'mega' ? 34 : 18));
    for (const item of damage) {
      const player = playerById(item.playerId);
      player.wobbleTime = 0.58;
      player.wobbleStrength = Core.clamp(item.damage / 9, 2.5, 8);
      spawnDamageNumber(player, item);
      if (item.remaining <= 0) spawnDeathAnimation(player, item.damage);
      else if (item.damage >= 55) launchAccessories(player);
      maybeReact(player, item.direct ? 'direct' : 'hit');
    }
    if (!damage.length && weapon.id !== 'drift') maybeNearMiss(event.x, event.y, weapon.blastRadius);
    playWeaponImpact(weapon.id);
    if (damage.length) {
      const message = damage.map((item) => `${playerById(item.playerId).name.toUpperCase()} −${item.damage}${item.direct ? ' DIRECT' : ''}`).join(' · ');
      showToast(message, 1.4);
      if (damage.some((item) => item.damage >= 35)) playDamage();
    } else if (weapon.id === 'drift') {
      showToast('SNOW DRIFT BUILT', 1.05);
    } else {
      showToast('SNOW AND ICE', 0.8);
    }
    match.projectile = null;
    match.phase = 'impact';
    match.phaseTime = damage.some((item) => item.remaining <= 0) ? C.FATAL_IMPACT_PAUSE : C.IMPACT_PAUSE;
    camera.mode = 'impact';
    Core.cameraTargetFor(camera, event.x, event.y, 0.52);
    updateUI();
  }

  function advanceTurn() {
    const transition = Core.advanceTurn(match);
    if (transition.outcome) {
      endMatch(transition.outcome);
      return;
    }
    match.wind = Core.nextWind(match);
    match.selectedWeaponId = 'standard';
    match.phase = 'focusing';
    match.phaseTime = C.TURN_CAMERA_TIME;
    impact = null;
    camera.mode = 'player';
    const player = activePlayer();
    targetCameraOnPlayer(player);
    syncControlsFromPlayer();
    updateUI();
  }

  function startComputerTurnIfNeeded() {
    if (!match || modeChooserOpen || match.phase !== 'aiming' || !isComputerTurn() || match.result) return false;
    const difficulty = match.settings.difficulty;
    computerTurn = {
      search: Core.createAiSearch(match, difficulty),
      thinkTime: 0,
      plan: null,
      aimTime: 0,
      startAngle: activePlayer().angle,
      startPower: activePlayer().power,
    };
    match.phase = 'computer-thinking';
    camera.mode = 'player';
    updateUI();
    showToast(`${activePlayer().name.toUpperCase()} IS THINKING…`, 0.9);
    return true;
  }

  function updateComputerSearchFrame(elapsed) {
    if (!computerTurn || !match || match.phase !== 'computer-thinking' || modeChooserOpen) return;
    computerTurn.thinkTime += elapsed;
    const budget = match.settings.difficulty === 'easy' ? 9 : match.settings.difficulty === 'hard' ? 5 : 7;
    const finished = Core.stepAiSearch(computerTurn.search, match, budget);
    if (!finished || computerTurn.thinkTime < C.AI_THINK_MIN) return;
    const player = activePlayer();
    const plan = Core.finishAiSearch(computerTurn.search, match);
    match.aiDecisionCount += 1;
    computerTurn.plan = plan;
    match.selectedWeaponId = plan.weaponId || 'standard';
    computerTurn.aimTime = 0;
    computerTurn.startAngle = player.angle;
    computerTurn.startPower = player.power;
    player.aiMemory = { angle: plan.angle, power: plan.power, targetId: plan.targetId };
    match.phase = 'computer-aiming';
    updateUI();
  }

  function updateComputerAiming(dt) {
    if (!computerTurn || match.phase !== 'computer-aiming') return;
    const player = activePlayer();
    computerTurn.aimTime += dt;
    const amount = Core.clamp(computerTurn.aimTime / C.AI_AIM_TIME, 0, 1);
    const eased = amount * amount * (3 - 2 * amount);
    player.angle = Math.round(Core.lerp(computerTurn.startAngle, computerTurn.plan.angle, eased));
    player.power = Math.round(Core.lerp(computerTurn.startPower, computerTurn.plan.power, eased));
    if (amount >= 0.42) player.direction = computerTurn.plan.direction;
    ui.angle.value = String(player.angle);
    ui.power.value = String(player.power);
    updateDirectionButtons();
    if (amount >= 1) fire(true);
  }

  function endMatch(outcome) {
    stopAdjustment();
    cancelDrag();
    cancelComputerTurn();
    match.phase = 'gameover';
    match.result = outcome.type;
    match.winnerTeamId = outcome.winnerTeamId;
    match.winner = outcome.winnerTeamId;
    match.projectile = null;
    if (outcome.type === 'draw') {
      ui.resultTitle.textContent = 'It’s a draw!';
      const totalShots = match.teams.reduce((sum, team) => sum + team.shotsFired, 0);
      ui.resultDetail.textContent = totalShots === 1 ? 'Both teams fell after 1 shot.' : `Both teams fell after ${totalShots} shots.`;
    } else {
      const winner = Core.teamById(match, outcome.winnerTeamId);
      const shots = winner.shotsFired;
      ui.resultTitle.textContent = `${winner.name} wins!`;
      ui.resultDetail.textContent = `Victory in ${shots} ${shots === 1 ? 'shot' : 'shots'}.`;
    }
    ui.overlay.hidden = false;
    ui.controls.setAttribute('aria-hidden', 'true');
    playVictory();
    updateUI();
    window.setTimeout(() => ui.playAgain.focus({ preventScroll: true }), 0);
  }

  function updateSimulation(dt) {
    if (!match) return;
    if (modeChooserOpen) return;
    Core.stepFallingPlayers(match.players, match.terrain, dt);
    updateParticles(dt);
    updateCharacterEffects(dt);
    if (toastTime > 0) {
      toastTime -= dt;
      if (toastTime <= 0) ui.toast.classList.remove('visible');
    }

    if (match.phase === 'flight' && match.projectile) {
      camera.mode = 'projectile';
      const event = Core.stepProjectile(match.projectile, match.terrain, match.players, dt);
      Core.cameraTargetFor(camera, match.projectile.x, match.projectile.y, 0.47);
      if (event) finishShot(event);
    } else if (match.phase === 'impact') {
      match.phaseTime -= dt;
      if (match.phaseTime <= 0) advanceTurn();
    } else if (match.phase === 'focusing') {
      const player = activePlayer();
      targetCameraOnPlayer(player);
      match.phaseTime -= dt;
      if (match.phaseTime <= 0) {
        match.phase = 'aiming';
        updateUI();
        showToast(`${player.name.toUpperCase()}'S TURN`, 0.9);
        startComputerTurnIfNeeded();
      }
    } else if ((match.phase === 'aiming' || match.phase === 'computer-thinking' || match.phase === 'computer-aiming') && camera.mode === 'player') {
      const player = activePlayer();
      targetCameraOnPlayer(player);
      updateComputerAiming(dt);
    }

    if (camera.mode !== 'manual') {
      const responsiveness = camera.mode === 'projectile' ? 8.5 : 5.3;
      Core.smoothCamera(camera, dt, responsiveness);
    }
  }

  function frame(nowMs) {
    const now = nowMs / 1000;
    const elapsed = Math.min(C.MAX_FRAME_DELTA, Math.max(0, now - lastFrameTime));
    lastFrameTime = now;
    atmosphereTime += elapsed;
    if (match) cloudDriftOffset += match.wind * elapsed;
    updateComputerSearchFrame(elapsed);
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= C.FIXED_STEP && steps < C.MAX_STEPS_PER_FRAME) {
      updateSimulation(C.FIXED_STEP);
      accumulator -= C.FIXED_STEP;
      steps += 1;
    }
    if (steps >= C.MAX_STEPS_PER_FRAME) accumulator = 0;
    render();
    frameRequest = requestAnimationFrame(frame);
  }

  function worldToScreen(x, y) { return { x: x - renderCameraX, y: y - renderCameraY }; }

  function createClouds(seed) {
    const random = Core.makeRandom(seed ^ 0xd3a2646c);
    const result = [];
    const bands = [
      { minY: -900, maxY: -260, count: 9, scale: 0.72, alpha: 0.26, parallaxX: 0.1, parallaxY: 0.14 },
      { minY: -360, maxY: 190, count: 9, scale: 0.9, alpha: 0.34, parallaxX: 0.22, parallaxY: 0.34 },
      { minY: 20, maxY: 560, count: 8, scale: 1.12, alpha: 0.42, parallaxX: 0.4, parallaxY: 0.58 },
    ];
    bands.forEach((band, layer) => {
      for (let index = 0; index < band.count; index += 1) {
        result.push({
          layer,
          x: random() * (C.WORLD_WIDTH + 900) - 450,
          y: Core.lerp(band.minY, band.maxY, random()),
          width: (105 + random() * 125) * band.scale,
          height: (28 + random() * 30) * band.scale,
          alpha: band.alpha * (0.78 + random() * 0.35),
          parallaxX: band.parallaxX,
          parallaxY: band.parallaxY,
          drift: 0.14 + random() * 0.16,
          puffs: 3 + Math.floor(random() * 3),
        });
      }
    });
    return result;
  }

  function drawSky() {
    const altitude = Core.clamp(-renderCameraY / 1100, 0, 1);
    const palette = Core.skyColorsForAltitude(altitude);
    const rgb = (values) => `rgb(${values.join(',')})`;
    const gradient = ctx.createLinearGradient(0, 0, 0, viewport.height);
    gradient.addColorStop(0, rgb(palette.top));
    gradient.addColorStop(0.55, rgb(palette.middle));
    gradient.addColorStop(1, rgb(palette.bottom));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    const sunX = viewport.width * 0.79 - renderCameraX * 0.022;
    const sunY = 120 - renderCameraY * 0.04;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 85);
    sunGlow.addColorStop(0, 'rgba(255,247,181,.95)');
    sunGlow.addColorStop(0.35, 'rgba(255,238,153,.55)');
    sunGlow.addColorStop(1, 'rgba(255,238,153,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 85, 0, Math.PI * 2);
    ctx.fill();

    drawCloudLayer(0);
    for (let i = 0; i < mountainLayers.length; i += 1) {
      drawMountainLayer(mountainLayers[i], i);
      if (i === 0) drawCloudLayer(1);
    }
    drawCloudLayer(2);
  }

  function drawMountainLayer(layer, index) {
    const baseline = viewport.height * layer.base - renderCameraY * (0.04 + index * 0.025);
    const offset = renderCameraX * layer.speed;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, viewport.height);
    ctx.lineTo(0, baseline);
    for (let x = -40; x <= viewport.width + 80; x += 55) {
      const world = x + offset;
      const peak = Math.abs(Math.sin(world / layer.wavelength * Math.PI)) * layer.amplitude;
      const detail = Math.abs(Math.sin(world / 143 + index * 1.7)) * layer.amplitude * 0.38;
      ctx.lineTo(x, baseline - peak - detail);
    }
    ctx.lineTo(viewport.width, viewport.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawCloudLayer(layer) {
    const span = C.WORLD_WIDTH + 1100;
    for (const cloud of clouds) {
      if (cloud.layer !== layer) continue;
      const drift = cloudDriftOffset * cloud.drift;
      const wrappedX = ((cloud.x + drift + 550) % span + span) % span - 550;
      const x = wrappedX - renderCameraX * cloud.parallaxX;
      const y = cloud.y - renderCameraY * cloud.parallaxY;
      if (x < -cloud.width * 1.5 || x > viewport.width + cloud.width * 1.5 || y < -cloud.height * 3 || y > viewport.height + cloud.height * 2) continue;
      drawCloud(x, y, cloud);
    }
  }

  function drawCloud(x, y, cloud) {
    ctx.save();
    ctx.globalAlpha = cloud.alpha;
    ctx.fillStyle = '#f8fdff';
    ctx.beginPath();
    ctx.ellipse(x, y, cloud.width * 0.48, cloud.height * 0.46, 0, 0, Math.PI * 2);
    for (let puff = 0; puff < cloud.puffs; puff += 1) {
      const amount = cloud.puffs === 1 ? 0.5 : puff / (cloud.puffs - 1);
      const puffX = x - cloud.width * 0.32 + amount * cloud.width * 0.64;
      const puffY = y - cloud.height * (0.18 + Math.sin(amount * Math.PI) * 0.34);
      const radius = cloud.height * (0.48 + Math.sin((amount + 0.1) * Math.PI) * 0.28);
      ctx.moveTo(puffX + radius, puffY);
      ctx.arc(puffX, puffY, radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawTerrain() {
    const start = Math.max(0, Math.floor(renderCameraX) - 12);
    const end = Math.min(C.WORLD_WIDTH, Math.ceil(renderCameraX + viewport.width) + 12);
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    const underside = ctx.createLinearGradient(0, 620, 0, C.WORLD_HEIGHT);
    underside.addColorStop(0, '#d9f1f7');
    underside.addColorStop(0.12, '#a9d5e2');
    underside.addColorStop(1, '#5d99b0');
    ctx.fillStyle = underside;
    ctx.beginPath();
    ctx.moveTo(start, C.WORLD_HEIGHT + 200);
    ctx.lineTo(start, match.terrain[start]);
    for (let x = start; x <= end; x += 2) ctx.lineTo(x, match.terrain[x]);
    ctx.lineTo(end, C.WORLD_HEIGHT + 200);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,.96)';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(start, match.terrain[start]);
    for (let x = start; x <= end; x += 3) ctx.lineTo(x, match.terrain[x]);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(95,153,177,.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawPreviousPaths() {
    const player = activePlayer();
    if (!player || !player.previousPath || player.previousPath.length < 2) return;
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    ctx.setLineDash([4, 9]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = player.teamId === 'ember' ? 'rgba(255,107,74,.32)' : 'rgba(45,173,219,.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    player.previousPath.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayers() {
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    const activePhases = ['aiming', 'computer-thinking', 'computer-aiming'];
    match.players.forEach((player) => drawSnowman(player, player.id === match.activePlayerId && activePhases.includes(match.phase)));
    ctx.restore();
  }

  function drawSnowman(player, isActive) {
    if (player.health <= 0) return;
    const wobble = player.wobbleTime > 0
      ? Math.sin(player.wobbleTime * 38) * (player.wobbleStrength || 3) * Math.min(1, player.wobbleTime * 3)
      : 0;
    const x = player.x + wobble;
    const y = player.y;
    const facing = player.direction < 0 ? -1 : 1;
    if (isActive) {
      ctx.fillStyle = 'rgba(255,224,99,.18)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 31, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineWidth = 2;
    ctx.strokeStyle = '#23465c';
    ctx.fillStyle = '#f8fdff';
    ctx.beginPath(); ctx.arc(x, y - 18, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 44, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!player.scarfGone) {
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x - 13, y - 33); ctx.lineTo(x + 13, y - 33); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 6 * facing, y - 32); ctx.lineTo(x + 14 * facing, y - 21); ctx.stroke();
    }
    ctx.fillStyle = '#183749';
    ctx.beginPath(); ctx.arc(x - 5, y - 47, 1.8, 0, Math.PI * 2); ctx.arc(x + 5, y - 47, 1.8, 0, Math.PI * 2); ctx.fill();
    if (!player.carrotGone) {
      ctx.fillStyle = '#ef8a34';
      ctx.beginPath(); ctx.moveTo(x + 2 * facing, y - 43); ctx.lineTo(x + 13 * facing, y - 40); ctx.lineTo(x + 2 * facing, y - 39); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#554637';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 16, y - 20); ctx.lineTo(x - 28, y - 28); ctx.moveTo(x + 16, y - 20); ctx.lineTo(x + 28, y - 28); ctx.stroke();
    if (!player.hatGone) drawHat(x, y - 57, player.hat, player.color);

    const indicator = Core.indicatorLayout(player);
    ctx.fillStyle = 'rgba(7,27,42,.86)';
    ctx.beginPath();
    roundedRectPath(ctx, indicator.health.x + wobble, indicator.health.y, indicator.health.width, indicator.health.height, 4);
    ctx.fill();
    ctx.fillStyle = player.color;
    ctx.beginPath();
    roundedRectPath(ctx, indicator.health.x + wobble + 2, indicator.health.y + 2, 48 * player.health / 100, 4, 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(7,27,42,.88)';
    ctx.strokeText(player.name, indicator.name.x + wobble, indicator.name.y);
    ctx.fillStyle = '#f8fdff';
    ctx.fillText(player.name, indicator.name.x + wobble, indicator.name.y);

    if (isActive) drawAimIndicator(player);
  }

  function drawHat(x, y, style, color) {
    ctx.save();
    ctx.strokeStyle = '#17384b';
    ctx.lineWidth = 2;
    if (style === 'top-hat') {
      ctx.fillStyle = '#23475d';
      ctx.fillRect(x - 11, y - 13, 22, 14);
      ctx.strokeRect(x - 11, y - 13, 22, 14);
      ctx.fillStyle = color;
      ctx.fillRect(x - 11, y - 4, 22, 4);
      ctx.beginPath(); ctx.moveTo(x - 16, y + 1); ctx.lineTo(x + 16, y + 1); ctx.stroke();
    } else if (style === 'earmuffs') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y + 4, 13, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x - 13, y + 5, 5, 0, Math.PI * 2); ctx.arc(x + 13, y + 5, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x - 13, y + 2); ctx.quadraticCurveTo(x, y - 17, x + 13, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - 12, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawAimIndicator(player) {
    const angle = player.angle * Math.PI / 180;
    const direction = player.direction;
    const startX = player.x + direction * Math.cos(angle) * 31;
    const startY = player.y - 39 - Math.sin(angle) * 31;
    const length = 48;
    const endX = startX + direction * Math.cos(angle) * length;
    const endY = startY - Math.sin(angle) * length;
    const blocked = Core.isLaunchBlocked(player, match.terrain);
    ctx.strokeStyle = blocked ? 'rgba(255,135,101,.95)' : 'rgba(255,224,99,.95)';
    ctx.fillStyle = blocked ? 'rgba(255,135,101,.95)' : 'rgba(255,224,99,.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(endX, endY); ctx.stroke();
    const rotation = Math.atan2(endY - startY, endX - startX);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - Math.cos(rotation - .5) * 10, endY - Math.sin(rotation - .5) * 10);
    ctx.lineTo(endX - Math.cos(rotation + .5) * 10, endY - Math.sin(rotation + .5) * 10);
    ctx.closePath(); ctx.fill();
  }

  function drawProjectile() {
    if (!match.projectile) return;
    const weapon = Core.weaponById(match.projectile.weaponId);
    const point = worldToScreen(match.projectile.x, match.projectile.y);
    const displayRadius = weapon.id === 'mega' ? 10 : weapon.id === 'ice' ? 7.5 : 7;
    ctx.fillStyle = weapon.id === 'ice' ? 'rgba(103,235,255,.32)' : weapon.id === 'mega' ? 'rgba(255,244,202,.32)' : 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(point.x - match.projectile.vx * .018, point.y - match.projectile.vy * .018, displayRadius + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = weapon.id === 'ice' ? '#9ef4ff' : weapon.id === 'drift' ? '#dff8ff' : weapon.id === 'mega' ? '#fff4d5' : '#fff';
    ctx.strokeStyle = weapon.id === 'ice' ? '#167ca2' : weapon.id === 'mega' ? '#77664a' : '#17465f';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(13,49,69,.55)';
    ctx.shadowBlur = 5;
    if (weapon.id === 'ice') {
      ctx.beginPath();
      for (let index = 0; index < 6; index += 1) {
        const angle = index * Math.PI / 3;
        const x = point.x + Math.cos(angle) * displayRadius;
        const y = point.y + Math.sin(angle) * displayRadius;
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(point.x, point.y, displayRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }

  function spawnImpactParticles(x, y, severity, requestedWeaponId) {
    const weaponId = requestedWeaponId || 'standard';
    particles = [];
    const count = weaponId === 'mega' ? 62 + Math.round((severity || 0) * 0.32) : weaponId === 'drift' ? 48 : 34 + Math.round((severity || 0) * 0.28);
    for (let i = 0; i < count; i += 1) {
      const angle = cosmeticRandom() * Math.PI * 2;
      const speedScale = weaponId === 'mega' ? 1.28 : weaponId === 'drift' ? 0.68 : 1;
      const speed = (65 + cosmeticRandom() * (220 + (severity || 0))) * speedScale;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 110,
        radius: 1.3 + cosmeticRandom() * 4.6,
        life: 0.48 + cosmeticRandom() * 0.72,
        maxLife: 1,
        spin: (cosmeticRandom() - 0.5) * 8,
        rotation: cosmeticRandom() * Math.PI,
        kind: weaponId === 'ice' ? 'ice' : cosmeticRandom() < 0.22 ? 'sparkle' : 'snow',
      });
    }
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      particle.vy += C.GRAVITY * 0.8 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.985, dt * 60);
      particle.rotation += particle.spin * dt;
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
  }

  function drawParticles() {
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    for (const particle of particles) {
      ctx.globalAlpha = Math.min(1, particle.life * 2);
      ctx.fillStyle = particle.kind === 'ice' ? '#86eaff' : particle.kind === 'sparkle' ? '#dff8ff' : '#f8fdff';
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      if (particle.kind === 'sparkle') {
        ctx.fillRect(-particle.radius * 0.45, -particle.radius * 1.4, particle.radius * 0.9, particle.radius * 2.8);
        ctx.fillRect(-particle.radius * 1.4, -particle.radius * 0.45, particle.radius * 2.8, particle.radius * 0.9);
      } else if (particle.kind === 'ice') {
        ctx.beginPath();
        ctx.moveTo(0, -particle.radius * 1.4);
        ctx.lineTo(particle.radius, particle.radius);
        ctx.lineTo(-particle.radius, particle.radius * .55);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(0, 0, particle.radius, particle.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function startCameraShake(severity) {
    shakeStrength = Core.clamp(1.5 + severity * 0.085, 2.5, 8.5);
    shakeDuration = 0.24 + Math.min(0.12, severity * 0.0015);
    shakeTime = shakeDuration;
  }

  function spawnDamageNumber(player, item) {
    damageNumbers.push({
      x: player.x + (cosmeticRandom() - 0.5) * 12,
      y: player.y - 78,
      text: `−${item.damage}${item.direct ? '!' : ''}`,
      color: item.direct ? '#ffe063' : player.color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  function maybeReact(player, kind) {
    const chance = kind === 'direct' ? 1 : 0.48;
    if (cosmeticRandom() > chance) return;
    const lines = kind === 'direct' ? DIRECT_REACTIONS : HIT_REACTIONS;
    reactions = reactions.filter((reaction) => reaction.playerId !== player.id);
    reactions.push({
      playerId: player.id,
      x: player.x,
      y: player.y - 91,
      text: lines[Math.floor(cosmeticRandom() * lines.length)],
      life: 1.45,
      maxLife: 1.45,
    });
  }

  function maybeNearMiss(x, y, blastRadius) {
    const radius = Number(blastRadius) || C.BLAST_RADIUS;
    for (const player of match.players) {
      const distance = Math.hypot(player.x - x, (player.y - 30) - y);
      if (distance <= radius || distance > radius + 95 || cosmeticRandom() > 0.55) continue;
      reactions.push({
        playerId: player.id,
        x: player.x,
        y: player.y - 91,
        text: NEAR_REACTIONS[Math.floor(cosmeticRandom() * NEAR_REACTIONS.length)],
        life: 1.3,
        maxLife: 1.3,
      });
    }
  }

  function debrisPiece(player, type, x, y, options) {
    const settings = options || {};
    const direction = cosmeticRandom() < 0.5 ? -1 : 1;
    characterDebris.push({
      type,
      x,
      y,
      vx: settings.vx == null ? direction * (45 + cosmeticRandom() * 115) : settings.vx,
      vy: settings.vy == null ? -170 - cosmeticRandom() * 160 : settings.vy,
      radius: settings.radius || 5,
      color: settings.color || player.color,
      hat: player.hat,
      rotation: cosmeticRandom() * Math.PI * 2,
      spin: (cosmeticRandom() - 0.5) * 11,
      life: settings.life || 3,
    });
  }

  function launchAccessories(player) {
    if (!player.scarfGone) {
      player.scarfGone = true;
      debrisPiece(player, 'scarf', player.x, player.y - 33, { radius: 12 });
    }
    if (!player.carrotGone) {
      player.carrotGone = true;
      debrisPiece(player, 'carrot', player.x + player.direction * 8, player.y - 42, { radius: 7 });
    }
  }

  function spawnDeathAnimation(player, severity) {
    player.defeatedAnimating = true;
    launchAccessories(player);
    if (!player.hatGone) {
      player.hatGone = true;
      debrisPiece(player, 'hat', player.x, player.y - 64, { radius: 13, vy: -245 });
    }
    debrisPiece(player, 'body', player.x, player.y - 18, { radius: 19, vx: (cosmeticRandom() - 0.5) * 150, vy: -150 - severity * 1.6 });
    debrisPiece(player, 'head', player.x, player.y - 44, { radius: 14, vx: (cosmeticRandom() - 0.5) * 210, vy: -235 - severity * 1.5 });
    for (let index = 0; index < 4; index += 1) {
      debrisPiece(player, 'coal', player.x, player.y - 30 - index * 5, { radius: 2.2, life: 2.2 });
    }
  }

  function updateCharacterEffects(dt) {
    for (const player of match.players) {
      if (player.wobbleTime > 0) player.wobbleTime = Math.max(0, player.wobbleTime - dt);
    }
    for (const number of damageNumbers) {
      number.y -= 34 * dt;
      number.life -= dt;
    }
    damageNumbers = damageNumbers.filter((number) => number.life > 0);
    for (const reaction of reactions) {
      const player = playerById(reaction.playerId);
      if (player) {
        reaction.x = player.x;
        reaction.y = player.y - 91;
      }
      reaction.life -= dt;
    }
    reactions = reactions.filter((reaction) => reaction.life > 0);
    for (const piece of characterDebris) {
      piece.vy += C.GRAVITY * 1.35 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rotation += piece.spin * dt;
      piece.life -= dt;
    }
    characterDebris = characterDebris.filter((piece) => piece.life > 0 && piece.y < C.CRATER_MAX_Y + 180);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
  }

  function drawCharacterDebris() {
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    for (const piece of characterDebris) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rotation);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#24485d';
      if (piece.type === 'head' || piece.type === 'body') {
        ctx.fillStyle = '#f8fdff';
        ctx.beginPath(); ctx.arc(0, 0, piece.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (piece.type === 'scarf') {
        ctx.strokeStyle = piece.color; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-piece.radius, 0); ctx.quadraticCurveTo(0, -5, piece.radius, 2); ctx.stroke();
      } else if (piece.type === 'carrot') {
        ctx.fillStyle = '#ef8a34';
        ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(8, 0); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill();
      } else if (piece.type === 'hat') {
        drawHat(0, 0, piece.hat, piece.color);
      } else {
        ctx.fillStyle = '#193747';
        ctx.beginPath(); ctx.arc(0, 0, piece.radius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFloatingFeedback() {
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const number of damageNumbers) {
      const alpha = Core.clamp(number.life / number.maxLife * 1.8, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = '900 24px Inter, system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8,34,51,.8)';
      ctx.strokeText(number.text, number.x, number.y);
      ctx.fillStyle = number.color;
      ctx.fillText(number.text, number.x, number.y);
    }
    for (const reaction of reactions) {
      const alpha = Core.clamp(reaction.life / 0.25, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = '800 13px Inter, system-ui, sans-serif';
      const width = Math.max(72, ctx.measureText(reaction.text).width + 18);
      ctx.fillStyle = 'rgba(8,35,54,.9)';
      ctx.beginPath();
      roundedRectPath(ctx, reaction.x - width / 2, reaction.y - 13, width, 26, 9);
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(reaction.x - 5, reaction.y + 12); ctx.lineTo(reaction.x, reaction.y + 19); ctx.lineTo(reaction.x + 5, reaction.y + 12); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(reaction.text, reaction.x, reaction.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawMinimap() {
    resizeMinimap();
    const rect = minimap.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    miniCtx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    miniCtx.clearRect(0, 0, width, height);
    const sky = miniCtx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#6ab8d8'); sky.addColorStop(1, '#d7eef5');
    miniCtx.fillStyle = sky; miniCtx.fillRect(0, 0, width, height);
    miniCtx.fillStyle = '#dceff4';
    miniCtx.beginPath(); miniCtx.moveTo(0, height);
    for (let x = 0; x <= C.WORLD_WIDTH; x += 16) {
      miniCtx.lineTo(x / C.WORLD_WIDTH * width, match.terrain[x] / C.WORLD_HEIGHT * height);
    }
    miniCtx.lineTo(width, height); miniCtx.closePath(); miniCtx.fill();
    for (const player of match.players) {
      if (player.health <= 0) continue;
      miniCtx.fillStyle = player.color;
      miniCtx.beginPath(); miniCtx.arc(player.x / C.WORLD_WIDTH * width, player.y / C.WORLD_HEIGHT * height, 4.2, 0, Math.PI * 2); miniCtx.fill();
      if (player.id === match.activePlayerId) {
        miniCtx.strokeStyle = '#ffe063';
        miniCtx.lineWidth = 2;
        miniCtx.beginPath(); miniCtx.arc(player.x / C.WORLD_WIDTH * width, player.y / C.WORLD_HEIGHT * height, 7, 0, Math.PI * 2); miniCtx.stroke();
      }
    }
    if (match.projectile) {
      miniCtx.fillStyle = '#fff';
      miniCtx.beginPath(); miniCtx.arc(match.projectile.x / C.WORLD_WIDTH * width, Core.clamp(match.projectile.y / C.WORLD_HEIGHT, 0, 1) * height, 2.5, 0, Math.PI * 2); miniCtx.fill();
    }
    miniCtx.strokeStyle = '#ffe063';
    miniCtx.lineWidth = 2;
    const viewX = camera.x / C.WORLD_WIDTH * width;
    const viewY = camera.y / C.WORLD_HEIGHT * height;
    const viewWidth = camera.viewWidth / C.WORLD_WIDTH * width;
    const viewHeight = camera.viewHeight / C.WORLD_HEIGHT * height;
    miniCtx.save();
    miniCtx.beginPath();
    miniCtx.rect(0, 0, width, height);
    miniCtx.clip();
    miniCtx.strokeRect(viewX, viewY, viewWidth, viewHeight);
    miniCtx.restore();
  }

  function drawPreviousImpactMarker() {
    const previous = activePlayer().previousImpact;
    if (!previous) return;
    ctx.save();
    ctx.translate(-renderCameraX, -renderCameraY);
    ctx.strokeStyle = previous.kind === 'impact' ? 'rgba(255,224,99,.72)' : 'rgba(255,255,255,.62)';
    ctx.fillStyle = previous.kind === 'impact' ? 'rgba(255,224,99,.18)' : 'rgba(255,255,255,.1)';
    ctx.lineWidth = 2;
    if (previous.kind === 'out-of-range') ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(previous.x, previous.y, previous.kind === 'impact' ? 13 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(previous.x - 5, previous.y); ctx.lineTo(previous.x + 5, previous.y);
    ctx.moveTo(previous.x, previous.y - 5); ctx.lineTo(previous.x, previous.y + 5);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    if (!match) return;
    const shakeFade = shakeDuration > 0 ? shakeTime / shakeDuration : 0;
    const shake = shakeStrength * shakeFade * shakeFade;
    renderCameraX = camera.x - Math.sin(atmosphereTime * 91) * shake;
    renderCameraY = camera.y - Math.cos(atmosphereTime * 73) * shake * 0.72;
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    drawSky();
    drawPreviousPaths();
    drawTerrain();
    drawPreviousImpactMarker();
    drawPlayers();
    drawProjectile();
    drawParticles();
    drawCharacterDebris();
    drawFloatingFeedback();
    drawMinimap();
  }

  function roundedRectPath(context, x, y, width, height, radius) {
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, width, height, radius);
      return;
    }
    const boundedRadius = Math.max(0, Math.min(Number(radius) || 0, Math.abs(width) / 2, Math.abs(height) / 2));
    const right = x + width;
    const bottom = y + height;
    context.moveTo(x + boundedRadius, y);
    context.lineTo(right - boundedRadius, y);
    context.quadraticCurveTo(right, y, right, y + boundedRadius);
    context.lineTo(right, bottom - boundedRadius);
    context.quadraticCurveTo(right, bottom, right - boundedRadius, bottom);
    context.lineTo(x + boundedRadius, bottom);
    context.quadraticCurveTo(x, bottom, x, bottom - boundedRadius);
    context.lineTo(x, y + boundedRadius);
    context.quadraticCurveTo(x, y, x + boundedRadius, y);
    context.closePath();
  }

  function showToast(message, duration) {
    ui.toast.textContent = message;
    ui.toast.classList.add('visible');
    toastTime = duration || 1;
  }

  async function unlockAudio() {
    if (!soundEnabled) return false;
    try {
      if (!audioContext || audioContext.state === 'closed') {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return false;
        audioContext = new AudioCtor({ latencyHint: 'interactive' });
      }
      if (navigator.audioSession && 'type' in navigator.audioSession) {
        try { navigator.audioSession.type = 'playback'; } catch (_) { /* Safari may reject session changes. */ }
      }
      if (audioContext.state === 'suspended' || audioContext.state === 'interrupted') await audioContext.resume();
      if (audioContext.state !== 'running') return false;
      if (!audioContext.__snowballPrimed) {
        const silent = audioContext.createBuffer(1, 1, audioContext.sampleRate);
        const source = audioContext.createBufferSource();
        source.buffer = silent;
        source.connect(audioContext.destination);
        source.start(0);
        audioContext.__snowballPrimed = true;
      }
      return true;
    } catch (_) {
      await closeAudioContext();
      return false;
    }
  }

  async function closeAudioContext() {
    const context = audioContext;
    audioContext = null;
    for (const node of audioNodes) {
      try { if (typeof node.stop === 'function') node.stop(); } catch (_) { /* Already stopped. */ }
      try { node.disconnect(); } catch (_) { /* Already disconnected. */ }
    }
    audioNodes.clear();
    if (!context || context.state === 'closed') return;
    try { await context.close(); } catch (_) { /* Audio cleanup must not affect play. */ }
  }

  function trackAudioSource(source) {
    audioNodes.add(source);
    source.addEventListener('ended', () => {
      audioNodes.delete(source);
      try { source.disconnect(); } catch (_) { /* Already disconnected. */ }
    }, { once: true });
  }

  function audioReady() {
    return soundEnabled && audioContext && audioContext.state === 'running';
  }

  function tone(type, startFrequency, endFrequency, duration, volume, delay) {
    if (!audioReady()) return;
    try {
      const start = audioContext.currentTime + (delay || 0);
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(startFrequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      trackAudioSource(oscillator);
      oscillator.start(start); oscillator.stop(start + duration + 0.02);
    } catch (_) { /* Audio is optional. */ }
  }

  function noise(duration, volume) {
    if (!audioReady()) return;
    try {
      const size = Math.floor(audioContext.sampleRate * duration);
      const buffer = audioContext.createBuffer(1, size, audioContext.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i += 1) data[i] = Math.random() * 2 - 1;
      const source = audioContext.createBufferSource();
      const gain = audioContext.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      source.connect(gain).connect(audioContext.destination);
      trackAudioSource(source);
      source.start();
    } catch (_) { /* Audio is optional. */ }
  }

  function playShoot() { tone('sine', 520, 120, .18, .1); noise(.08, .04); }
  function playExplosion() { noise(.36, .16); tone('triangle', 130, 35, .35, .12); }
  function playWeaponImpact(weaponId) {
    if (weaponId === 'ice') { noise(.2, .08); tone('triangle', 720, 170, .24, .08); return; }
    if (weaponId === 'mega') { noise(.44, .19); tone('triangle', 105, 28, .42, .14); return; }
    if (weaponId === 'drift') { noise(.24, .065); tone('sine', 210, 75, .28, .055); return; }
    playExplosion();
  }
  function playDamage() { tone('square', 150, 75, .16, .04, .05); }
  function playVictory() { tone('triangle', 330, 660, .22, .08); tone('triangle', 440, 880, .3, .07, .2); }

  function centerOnActive() {
    if (!match || modeChooserOpen || match.phase !== 'aiming' || isComputerTurn()) return false;
    const player = activePlayer();
    camera.mode = 'player';
    targetCameraOnPlayer(player);
    showToast(`RECENTRED: ${player.name.toUpperCase()}`, 0.75);
    return true;
  }

  function centerOnLastImpact() {
    if (!match || modeChooserOpen || match.phase !== 'aiming' || isComputerTurn()) return false;
    const previous = activePlayer().previousImpact;
    if (!previous) return false;
    camera.mode = 'last-impact';
    Core.cameraTargetFor(camera, previous.x, previous.y, 0.52);
    showToast(previous.kind === 'impact' ? 'LAST IMPACT' : 'LAST VISIBLE POINT', 0.75);
    return true;
  }

  function cancelDrag() {
    if (dragging) {
      try {
        if (canvas.hasPointerCapture(dragging.id)) canvas.releasePointerCapture(dragging.id);
      } catch (_) { /* Pointer capture may already have ended. */ }
    }
    dragging = null;
    canvas.classList.remove('dragging');
  }

  function startDrag(event) {
    if (event.button != null && event.button !== 0) return;
    if (modeChooserOpen || match.phase !== 'aiming' || isComputerTurn()) return;
    canvas.setPointerCapture(event.pointerId);
    dragging = { id: event.pointerId, startX: event.clientX, startY: event.clientY, cameraX: camera.x, cameraY: camera.y, moved: false };
    canvas.classList.add('dragging');
    unlockAudio();
  }

  function moveDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const dx = event.clientX - dragging.startX;
    const dy = event.clientY - dragging.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragging.moved = true;
    if (!dragging.moved) return;
    camera.mode = 'manual';
    camera.x = dragging.cameraX - dx;
    camera.y = dragging.cameraY - dy;
    camera.targetX = camera.x;
    camera.targetY = camera.y;
    Core.clampCamera(camera);
    event.preventDefault();
  }

  function endDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    cancelDrag();
  }

  function moveFromMinimap(event) {
    if (modeChooserOpen || match.phase !== 'aiming' || isComputerTurn()) return;
    const rect = minimap.getBoundingClientRect();
    Core.minimapToCamera(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, camera);
    showToast('CAMERA: MANUAL', 0.65);
    event.preventDefault();
  }

  function applyAdjustment(kind, step) {
    if (!match || match.phase !== 'aiming' || isComputerTurn()) return false;
    const input = kind === 'angle' ? ui.angle : ui.power;
    const min = Number(input.min);
    const max = Number(input.max);
    const player = activePlayer();
    const base = input.value.trim() === '' || !Number.isFinite(Number(input.value)) ? player[kind] : Number(input.value);
    const value = Core.clamp(Math.round(base) + Number(step), min, max);
    player[kind] = value;
    input.value = String(value);
    updateBlockedWarning();
    return true;
  }

  function repeatAdjustment() {
    if (!adjustRepeat || !applyAdjustment(adjustRepeat.kind, adjustRepeat.step)) {
      stopAdjustment();
      return;
    }
    const heldFor = performance.now() - adjustRepeat.startedAt;
    const interval = heldFor > 1500 ? 52 : heldFor > 800 ? 78 : 112;
    adjustRepeat.timer = window.setTimeout(repeatAdjustment, interval);
  }

  function beginAdjustment(event) {
    if (event.button != null && event.button !== 0) return;
    const button = event.currentTarget;
    if (button.disabled) return;
    event.preventDefault();
    stopAdjustment();
    applyAdjustment(button.dataset.adjust, Number(button.dataset.step));
    adjustRepeat = {
      button,
      pointerId: event.pointerId,
      kind: button.dataset.adjust,
      step: Number(button.dataset.step),
      startedAt: performance.now(),
      timer: window.setTimeout(repeatAdjustment, 360),
    };
    try { button.setPointerCapture(event.pointerId); } catch (_) { /* Optional capture. */ }
  }

  function stopAdjustment(event) {
    if (!adjustRepeat) return;
    if (event && event.pointerId != null && event.pointerId !== adjustRepeat.pointerId) return;
    window.clearTimeout(adjustRepeat.timer);
    try {
      if (adjustRepeat.button.hasPointerCapture(adjustRepeat.pointerId)) adjustRepeat.button.releasePointerCapture(adjustRepeat.pointerId);
    } catch (_) { /* Capture may already be released. */ }
    adjustRepeat = null;
  }

  function adjustmentClick(event) {
    if (event.detail !== 0) {
      event.preventDefault();
      return;
    }
    applyAdjustment(event.currentTarget.dataset.adjust, Number(event.currentTarget.dataset.step));
  }

  async function toggleFullscreen() {
    unlockAudio();
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
      } else {
        const enter = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
        if (!enter) {
          showToast('FULLSCREEN UNAVAILABLE', 1);
          return;
        }
        await enter.call(document.documentElement);
      }
    } catch (_) { showToast('FULLSCREEN UNAVAILABLE', 1); }
  }

  function bindEvents() {
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', () => window.setTimeout(resize, 120), { passive: true });
    canvas.addEventListener('pointerdown', startDrag);
    canvas.addEventListener('pointermove', moveDrag);
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    minimap.addEventListener('pointerdown', moveFromMinimap);
    ui.fire.addEventListener('click', () => fire(false));
    ui.left.addEventListener('click', () => setDirection(-1));
    ui.right.addEventListener('click', () => setDirection(1));
    ui.angle.addEventListener('change', commitControls);
    ui.power.addEventListener('change', commitControls);
    ui.angle.addEventListener('blur', commitControls);
    ui.power.addEventListener('blur', commitControls);
    ui.angle.addEventListener('input', () => previewControl('angle'));
    ui.power.addEventListener('input', () => previewControl('power'));
    document.querySelectorAll('[data-adjust]').forEach((button) => {
      button.addEventListener('pointerdown', beginAdjustment);
      button.addEventListener('pointerup', stopAdjustment);
      button.addEventListener('pointercancel', stopAdjustment);
      button.addEventListener('lostpointercapture', stopAdjustment);
      button.addEventListener('click', adjustmentClick);
    });
    ui.center.addEventListener('click', centerOnActive);
    ui.lastImpact.addEventListener('click', centerOnLastImpact);
    ui.sound.addEventListener('click', async () => {
      soundEnabled = !soundEnabled;
      ui.sound.setAttribute('aria-pressed', String(soundEnabled));
      ui.sound.innerHTML = `${soundEnabled ? '♪' : '×'} <span>${soundEnabled ? 'Sound' : 'Muted'}</span>`;
      if (soundEnabled) { await unlockAudio(); tone('sine', 440, 660, .12, .05); }
      else await closeAudioContext();
    });
    ui.fullscreen.addEventListener('click', toggleFullscreen);
    ui.newMatch.addEventListener('click', () => { unlockAudio(); showModeChooser(); });
    ui.playAgain.addEventListener('click', () => { unlockAudio(); newMatch(undefined, currentSettings); });
    ui.mainMenu.addEventListener('click', () => { unlockAudio(); showModeChooser(); });
    ui.startGame.addEventListener('click', () => { unlockAudio(); newMatch(undefined, chooserSettings()); });
    ui.modeOverlay.querySelectorAll('input[name="player-mode"]').forEach((input) => {
      input.addEventListener('change', updateDifficultyVisibility);
    });
    ui.weaponButtons.forEach((button) => {
      button.addEventListener('click', () => selectWeapon(button.dataset.weapon));
    });
    document.addEventListener('visibilitychange', () => {
      stopAdjustment();
      cancelDrag();
      lastFrameTime = performance.now() / 1000;
      accumulator = 0;
      if (!document.hidden && soundEnabled) unlockAudio();
    });
    window.addEventListener('blur', () => { stopAdjustment(); cancelDrag(); });
    window.addEventListener('pagehide', closeAudioContext);
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', (event) => {
      const target = event.target instanceof Element ? event.target : document.activeElement;
      const interactive = Boolean(target && target.closest('button, input, select, textarea, a, [contenteditable="true"]'));
      const keyValue = typeof event.key === 'string' ? event.key : '';
      const isSpace = event.code === 'Space' || keyValue === ' ' || keyValue === 'Spacebar';
      if (isSpace && !event.repeat && !modeChooserOpen && match.phase === 'aiming' && !isComputerTurn() && !interactive) {
        event.preventDefault(); fire(false);
      }
      const key = keyValue.toLowerCase();
      if (key === 'c' && !interactive) centerOnActive();
      if (key === 'i' && !interactive) centerOnLastImpact();
    });
  }

  function snapshot() {
    return {
      seed: match.seed,
      mode: match.mode,
      settings: { ...match.settings },
      teamSize: match.teamSize,
      phase: match.phase,
      activeIndex: match.activeIndex,
      activePlayerId: match.activePlayerId,
      activeTeamIndex: match.activeTeamIndex,
      turnNumber: match.turnNumber,
      wind: match.wind,
      names: match.players.map((player) => player.name),
      health: match.players.map((player) => player.health),
      aim: match.players.map((player) => ({ angle: player.angle, power: player.power, direction: player.direction })),
      previousPathPoints: match.players.map((player) => player.previousPath.length),
      previousImpacts: match.players.map((player) => player.previousImpact ? { ...player.previousImpact } : null),
      players: match.players.map((player) => ({ id: player.id, teamId: player.teamId, name: player.name, health: player.health, shotsFired: player.shotsFired, x: player.x, y: player.y })),
      teams: match.teams.map((team) => ({ id: team.id, name: team.name, controller: team.controller, shotsFired: team.shotsFired, memberIds: team.memberIds.slice(), ammunition: { ...team.ammunition } })),
      selectedWeaponId: match.selectedWeaponId,
      acceptedWeaponId: match.acceptedWeaponId || null,
      result: match.result,
      winnerTeamId: match.winnerTeamId,
      resultText: { title: ui.resultTitle.textContent, detail: ui.resultDetail.textContent },
      projectile: match.projectile ? { x: match.projectile.x, y: match.projectile.y, age: match.projectile.age, weaponId: match.projectile.weaponId } : null,
      camera: { x: camera.x, y: camera.y, mode: camera.mode, width: camera.viewWidth, height: camera.viewHeight, bottomAllowance: camera.bottomAllowance },
      overlayVisible: !ui.overlay.hidden,
      modeOverlayVisible: !ui.modeOverlay.hidden,
      fireDisabled: ui.fire.disabled,
      recentreDisabled: ui.center.disabled,
      lastImpactDisabled: ui.lastImpact.disabled,
      dragging: Boolean(dragging),
      repeatActive: Boolean(adjustRepeat),
      blockedWarning: !ui.blockedWarning.hidden,
      inputValues: { angle: ui.angle.value, power: ui.power.value },
      effectCounts: { particles: particles.length, damageNumbers: damageNumbers.length, reactions: reactions.length, debris: characterDebris.length },
      minimapLivingPlayers: match.players.filter((player) => player.health > 0).length,
      computer: computerTurn ? {
        stage: match.phase,
        elapsed: match.phase === 'computer-aiming' ? computerTurn.aimTime : computerTurn.thinkTime,
        evaluated: computerTurn.search ? computerTurn.search.evaluated : 0,
      } : null,
      weaponPanelVisible: !ui.weaponPanel.hidden,
    };
  }

  const testInterface = {
    snapshot,
    newMatch,
    fire,
    setAim(angle, power, direction) {
      const player = activePlayer();
      player.angle = Core.clamp(angle, 5, 85);
      player.power = Core.clamp(power, 20, 100);
      player.direction = direction < 0 ? -1 : 1;
      syncControlsFromPlayer();
    },
    advance(seconds) {
      const steps = Math.ceil(seconds / C.FIXED_STEP);
      for (let i = 0; i < steps; i += 1) updateSimulation(C.FIXED_STEP);
      render();
      return snapshot();
    },
    minimapTo(x, y) {
      const rect = minimap.getBoundingClientRect();
      Core.minimapToCamera(x, y, rect.width, rect.height, camera);
      return snapshot();
    },
    forceGameOver(winnerId) {
      const player = match.players.find((item) => item.id === winnerId) || match.players[0];
      endMatch({ type: 'win', winnerTeamId: player.teamId });
      return snapshot();
    },
    forceFatalImpact(loserId) {
      const loser = match.players.find((player) => player.id === loserId) || match.players[1];
      loser.health = 0;
      spawnDeathAnimation(loser, 70);
      spawnImpactParticles(loser.x, loser.y - 28, 70);
      startCameraShake(70);
      match.projectile = null;
      match.phase = 'impact';
      match.phaseTime = C.FATAL_IMPACT_PAUSE;
      camera.mode = 'impact';
      Core.cameraTargetFor(camera, loser.x, loser.y - 30, 0.52);
      updateUI();
      return snapshot();
    },
    forceFatalPlayers(playerIds) {
      const ids = new Set(playerIds);
      const defeated = match.players.filter((player) => ids.has(player.id) && player.health > 0);
      defeated.forEach((player) => {
        player.health = 0;
        spawnDeathAnimation(player, 70);
      });
      if (defeated.length) {
        const focus = defeated[Math.floor(defeated.length / 2)];
        spawnImpactParticles(focus.x, focus.y - 28, 70);
        startCameraShake(70);
        match.projectile = null;
        match.phase = 'impact';
        match.phaseTime = C.FATAL_IMPACT_PAUSE;
        camera.mode = 'impact';
        Core.cameraTargetFor(camera, focus.x, focus.y - 30, 0.52);
      }
      updateUI();
      return snapshot();
    },
    setHealth(playerId, health) {
      const player = playerById(playerId);
      if (player) player.health = Core.clamp(Math.round(health), 0, 100);
      updateUI();
      return snapshot();
    },
    setPlayerDepth(playerId, y) {
      const player = playerById(playerId);
      const depth = Core.clamp(Number(y), 0, C.CRATER_MAX_Y);
      if (player) {
        for (let terrainX = Math.max(0, Math.floor(player.x - 36)); terrainX <= Math.min(C.WORLD_WIDTH, Math.ceil(player.x + 36)); terrainX += 1) {
          match.terrain[terrainX] = depth;
        }
        player.y = depth;
        player.vy = 0;
      }
      return snapshot();
    },
    finishTurn() {
      advanceTurn();
      return snapshot();
    },
    endFromCurrentHealth() {
      const outcome = Core.matchOutcome(match);
      if (outcome) endMatch(outcome);
      return snapshot();
    },
    recentre: centerOnActive,
    lastImpact: centerOnLastImpact,
    selectWeapon,
    setPreviousImpact(playerId, previousImpact) {
      const player = playerById(playerId);
      if (player) player.previousImpact = previousImpact ? { ...previousImpact } : null;
      updateUI();
      return snapshot();
    },
    advanceComputerFrames(frameCount, elapsed) {
      const frameSeconds = elapsed || (1 / 60);
      for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
        updateComputerSearchFrame(frameSeconds);
        updateSimulation(frameSeconds);
      }
      render();
      return snapshot();
    },
    showModeChooser,
    commitControls,
    resize,
  };

  const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  if (loopbackHosts.has(window.location.hostname.toLowerCase())) window.__snowballTest = testInterface;

  resize();
  bindEvents();
  newMatch(undefined, currentSettings);
  showModeChooser();
  cancelAnimationFrame(frameRequest);
  frameRequest = requestAnimationFrame(frame);
})();
