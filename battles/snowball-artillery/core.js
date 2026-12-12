// Copyright © 2026 esheets.io. All rights reserved.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SnowballCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CONFIG = Object.freeze({
    WORLD_WIDTH: 3200,
    WORLD_HEIGHT: 1200,
    FIXED_STEP: 1 / 120,
    MAX_FRAME_DELTA: 0.25,
    MAX_STEPS_PER_FRAME: 30,
    GRAVITY: 250,
    WIND_MAX: 32,
    MIN_LAUNCH_SPEED: 300,
    MAX_LAUNCH_SPEED: 900,
    PROJECTILE_RADIUS: 7,
    PROJECTILE_LIFETIME: 13,
    COLLISION_SAMPLE_DISTANCE: 4,
    CRATER_RADIUS: 53,
    CRATER_MAX_Y: 1192,
    BLAST_RADIUS: 108,
    PLAYER_HEIGHT: 60,
    PLAYER_RADIUS: 17,
    PLAYER_FALL_GRAVITY: 720,
    IMPACT_PAUSE: 0.9,
    FATAL_IMPACT_PAUSE: 2.35,
    TURN_CAMERA_TIME: 0.65,
    CAMERA_MIN_Y: -1250,
    CAMERA_BOTTOM_ALLOWANCE: 190,
    AI_THINK_MIN: 0.38,
    AI_AIM_TIME: 0.82,
    TERRAIN_BUILD_MIN_Y: 360,
  });

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const SNOWMAN_NAMES = Object.freeze([
    'Brrr-nard', 'Chilly Billy', 'Flurry', 'Frostina', 'Mittens', 'Slush',
    'Snowbert', 'Snowphie', 'Sprinkles', 'Tundra', 'Wobble', 'Yeti Spaghetti',
  ]);
  const HAT_STYLES = Object.freeze(['beanie', 'top-hat', 'earmuffs']);
  const TEAM_DEFINITIONS = Object.freeze([
    Object.freeze({ id: 'ember', name: 'Team Avalanche', color: '#ff6b4a', direction: 1 }),
    Object.freeze({ id: 'frost', name: 'Team Blizzard', color: '#58d7ff', direction: -1 }),
  ]);
  const MATCH_LENGTHS = Object.freeze({ short: 1, medium: 2, long: 3 });
  const WEAPONS = Object.freeze({
    standard: Object.freeze({
      id: 'standard', name: 'Standard Snowball', icon: '●', purpose: 'Reliable all-round shot',
      craterRadius: 53, blastRadius: 108, splashDamage: 62, directDamage: 70, aiCost: 0,
    }),
    ice: Object.freeze({
      id: 'ice', name: 'Ice Ball', icon: '◆', purpose: 'Precision direct-hit damage',
      craterRadius: 25, blastRadius: 54, splashDamage: 28, directDamage: 92, aiCost: 12,
    }),
    mega: Object.freeze({
      id: 'mega', name: 'Mega Snowball', icon: '◉', purpose: 'Wide blast and deep crater',
      craterRadius: 82, blastRadius: 154, splashDamage: 78, directDamage: 84, aiCost: 18,
    }),
    drift: Object.freeze({
      id: 'drift', name: 'Snow Drift', icon: '▲', purpose: 'Build a snow barrier',
      craterRadius: 0, blastRadius: 0, splashDamage: 0, directDamage: 0,
      moundWidth: 140, moundHeight: 90, aiCost: 0,
    }),
  });
  const AMMUNITION_BY_LENGTH = Object.freeze({
    short: Object.freeze({ standard: null, ice: 1, mega: 1, drift: 1 }),
    medium: Object.freeze({ standard: null, ice: 2, mega: 1, drift: 2 }),
    long: Object.freeze({ standard: null, ice: 3, mega: 2, drift: 3 }),
  });
  const AI_DIFFICULTIES = Object.freeze({
    easy: Object.freeze({ angleStep: 10, powerStep: 10, maxCandidates: 42, refine: 4, aimError: 4.8, powerError: 7.5, friendlyPenalty: 0.65 }),
    medium: Object.freeze({ angleStep: 6, powerStep: 6, maxCandidates: 105, refine: 8, aimError: 2.6, powerError: 4.5, friendlyPenalty: 1.05 }),
    hard: Object.freeze({ angleStep: 4, powerStep: 4, maxCandidates: 220, refine: 14, aimError: 1.25, powerError: 2.4, friendlyPenalty: 1.7 }),
  });

  function makeRandom(seed) {
    let value = (Number(seed) || 1) >>> 0;
    return function random() {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function terrainAt(terrain, x) {
    if (!terrain.length) return CONFIG.WORLD_HEIGHT;
    const position = clamp(x, 0, terrain.length - 1);
    const left = Math.floor(position);
    const right = Math.min(terrain.length - 1, left + 1);
    return lerp(terrain[left], terrain[right], position - left);
  }

  function generateTerrain(seed) {
    const random = makeRandom(seed);
    const width = CONFIG.WORLD_WIDTH;
    const terrain = new Float64Array(width + 1);
    const phaseA = random() * Math.PI * 2;
    const phaseB = random() * Math.PI * 2;
    const phaseC = random() * Math.PI * 2;
    const phaseD = random() * Math.PI * 2;
    const broad = 125 + random() * 45;
    const medium = 62 + random() * 30;
    const ridge = 22 + random() * 15;
    const base = 790 + random() * 55;
    const broadWavelength = 490 + random() * 55;

    for (let x = 0; x <= width; x += 1) {
      const edgeLift = 35 * Math.cos(((x / width) - 0.5) * Math.PI * 2);
      const y = base
        + broad * Math.sin(x / broadWavelength + phaseA)
        + medium * Math.sin(x / 205 + phaseB)
        + ridge * Math.sin(x / 78 + phaseC)
        + 12 * Math.cos(x / 37 + phaseD)
        + edgeLift;
      terrain[x] = clamp(y, 535, 1005);
    }

    // A few smoothing passes keep the height map natural and avoid needle-thin obstacles.
    for (let pass = 0; pass < 3; pass += 1) {
      let previous = terrain[0];
      for (let x = 1; x < width; x += 1) {
        const current = terrain[x];
        terrain[x] = previous * 0.25 + current * 0.5 + terrain[x + 1] * 0.25;
        previous = current;
      }
    }
    return terrain;
  }

  function choosePlayerX(terrain, min, max, random) {
    let bestX = Math.round((min + max) / 2);
    let bestScore = Infinity;
    for (let i = 0; i < 100; i += 1) {
      const x = Math.round(min + random() * (max - min));
      const slope = Math.abs(terrainAt(terrain, x + 24) - terrainAt(terrain, x - 24));
      const localPeakPenalty = Math.max(0, 630 - terrainAt(terrain, x)) * 0.2;
      const score = slope + localPeakPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestX = x;
      }
    }
    return bestX;
  }

  function createSnowman(options) {
    return {
      id: options.id,
      teamId: options.teamId,
      teamColor: options.color,
      color: options.color,
      name: options.name,
      x: options.x,
      y: options.y,
      vy: 0,
      health: 100,
      angle: 45,
      power: 70,
      direction: options.direction,
      previousPath: [],
      previousImpact: null,
      hat: options.hat,
      shotsFired: 0,
      aiMemory: null,
    };
  }

  function teamSpawnRanges(teamIndex, count) {
    if (count === 1) return teamIndex === 0 ? [[250, 650]] : [[2550, 2950]];
    if (count === 2) {
      return teamIndex === 0
        ? [[280, 610], [1030, 1360]]
        : [[1840, 2170], [2590, 2920]];
    }
    return teamIndex === 0
      ? [[250, 480], [700, 930], [1150, 1380]]
      : [[1820, 2050], [2270, 2500], [2720, 2950]];
  }

  function normalizeMatchSettings(requested) {
    if (requested === 'classic') return { playerMode: 'two', length: 'short', difficulty: 'medium', rules: 'classic' };
    if (requested === 'team') return { playerMode: 'two', length: 'long', difficulty: 'medium', rules: 'classic' };
    const source = requested && typeof requested === 'object' ? requested : {};
    return {
      playerMode: source.playerMode === 'two' ? 'two' : 'single',
      length: Object.prototype.hasOwnProperty.call(MATCH_LENGTHS, source.length) ? source.length : 'medium',
      difficulty: Object.prototype.hasOwnProperty.call(AI_DIFFICULTIES, source.difficulty) ? source.difficulty : 'medium',
      rules: source.rules === 'tactical' ? 'tactical' : 'classic',
    };
  }

  function createMatch(seed, requestedSettings) {
    const matchSeed = (Number(seed) || Date.now()) >>> 0;
    const settings = normalizeMatchSettings(requestedSettings);
    const teamSize = MATCH_LENGTHS[settings.length];
    const mode = teamSize === 1 ? 'classic' : 'team';
    const random = makeRandom(matchSeed ^ 0x91e10da5);
    const cosmeticRandom = makeRandom(matchSeed ^ 0x4f1bbcdc);
    const terrain = generateTerrain(matchSeed);
    const availableNames = SNOWMAN_NAMES.slice();
    for (let index = availableNames.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(cosmeticRandom() * (index + 1));
      [availableNames[index], availableNames[swapIndex]] = [availableNames[swapIndex], availableNames[index]];
    }
    const players = [];
    const teams = TEAM_DEFINITIONS.map((definition, teamIndex) => {
      const ranges = teamSpawnRanges(teamIndex, teamSize);
      const memberIds = [];
      for (let memberIndex = 0; memberIndex < teamSize; memberIndex += 1) {
        const id = `${definition.id}-${memberIndex + 1}`;
        const range = ranges[memberIndex];
        const x = choosePlayerX(terrain, range[0], range[1], random);
        memberIds.push(id);
        players.push(createSnowman({
          id,
          teamId: definition.id,
          color: definition.color,
          name: availableNames[players.length],
          x,
          y: terrainAt(terrain, x),
          direction: definition.direction,
          hat: HAT_STYLES[Math.floor(cosmeticRandom() * HAT_STYLES.length)],
        }));
      }
      return {
        id: definition.id,
        name: definition.name,
        color: definition.color,
        memberIds,
        nextMemberIndex: 0,
        shotsFired: 0,
        ammunition: { ...AMMUNITION_BY_LENGTH[settings.length] },
        controller: settings.playerMode === 'single' && definition.id === 'frost' ? 'computer' : 'human',
      };
    });
    const activeTeamIndex = random() < 0.5 ? 0 : 1;
    const activeTeam = teams[activeTeamIndex];
    const activePlayerId = activeTeam.memberIds[0];
    activeTeam.nextMemberIndex = teamSize > 1 ? 1 : 0;
    const match = {
      seed: matchSeed,
      mode,
      settings,
      teamSize,
      terrain,
      players,
      teams,
      activeTeamIndex,
      activePlayerId,
      activeIndex: players.findIndex((player) => player.id === activePlayerId),
      wind: (random() * 2 - 1) * CONFIG.WIND_MAX,
      projectile: null,
      phase: 'aiming',
      phaseTime: 0,
      turnNumber: 1,
      winner: null,
      winnerTeamId: null,
      result: null,
      shotAcceptedForTurn: false,
      gameplayRandom: random,
      aiDecisionCount: 0,
      selectedWeaponId: 'standard',
    };
    return match;
  }

  function playerById(match, playerId) {
    return match.players.find((player) => player.id === playerId) || null;
  }

  function teamById(match, teamId) {
    return match.teams.find((team) => team.id === teamId) || null;
  }

  function activePlayer(match) {
    return playerById(match, match.activePlayerId);
  }

  function livingTeamMembers(match, teamId) {
    return match.players.filter((player) => player.teamId === teamId && player.health > 0);
  }

  function matchOutcome(match) {
    const livingCounts = match.teams.map((team) => livingTeamMembers(match, team.id).length);
    if (livingCounts.every((count) => count === 0)) return { type: 'draw', winnerTeamId: null };
    const surviving = livingCounts.reduce((result, count, index) => count > 0 ? result.concat(index) : result, []);
    if (surviving.length === 1) return { type: 'win', winnerTeamId: match.teams[surviving[0]].id };
    return null;
  }

  function nextLivingMember(match, team) {
    const count = team.memberIds.length;
    for (let offset = 0; offset < count; offset += 1) {
      const index = (team.nextMemberIndex + offset) % count;
      const player = playerById(match, team.memberIds[index]);
      if (player && player.health > 0) {
        team.nextMemberIndex = (index + 1) % count;
        return player;
      }
    }
    return null;
  }

  function advanceTurn(match) {
    const outcome = matchOutcome(match);
    if (outcome) return { outcome, player: null };
    const nextTeamIndex = match.activeTeamIndex === 0 ? 1 : 0;
    const nextPlayer = nextLivingMember(match, match.teams[nextTeamIndex]);
    if (!nextPlayer) return { outcome: matchOutcome(match), player: null };
    match.activeTeamIndex = nextTeamIndex;
    match.activePlayerId = nextPlayer.id;
    match.activeIndex = match.players.findIndex((player) => player.id === nextPlayer.id);
    match.turnNumber += 1;
    match.shotAcceptedForTurn = false;
    return { outcome: null, player: nextPlayer };
  }

  function weaponById(weaponId) {
    return WEAPONS[weaponId] || WEAPONS.standard;
  }

  function weaponAvailable(match, teamId, weaponId) {
    const id = Object.prototype.hasOwnProperty.call(WEAPONS, weaponId) ? weaponId : 'standard';
    if (match.settings.rules !== 'tactical') return id === 'standard';
    if (id === 'standard') return true;
    const team = teamById(match, teamId);
    return Boolean(team && Number(team.ammunition[id]) > 0);
  }

  function acceptShot(match, requestedWeaponId) {
    const player = activePlayer(match);
    if (!player || player.health <= 0 || match.phase !== 'aiming' || match.projectile || match.shotAcceptedForTurn || matchOutcome(match)) return false;
    const team = teamById(match, player.teamId);
    const weaponId = Object.prototype.hasOwnProperty.call(WEAPONS, requestedWeaponId) ? requestedWeaponId : 'standard';
    if (!weaponAvailable(match, player.teamId, weaponId)) return false;
    player.shotsFired += 1;
    team.shotsFired += 1;
    if (weaponId !== 'standard') team.ammunition[weaponId] -= 1;
    match.shotAcceptedForTurn = true;
    match.acceptedWeaponId = weaponId;
    return true;
  }

  function nextWind(match) {
    const random = match && typeof match.gameplayRandom === 'function'
      ? match.gameplayRandom
      : makeRandom(((match && match.seed) || 1) ^ 0x91e10da5);
    return (random() * 2 - 1) * CONFIG.WIND_MAX;
  }

  function launchSpeed(power) {
    const normalized = (clamp(Number(power), 20, 100) - 20) / 80;
    return lerp(CONFIG.MIN_LAUNCH_SPEED, CONFIG.MAX_LAUNCH_SPEED, normalized);
  }

  function createProjectile(player, wind, requestedWeaponId) {
    const weaponId = Object.prototype.hasOwnProperty.call(WEAPONS, requestedWeaponId) ? requestedWeaponId : 'standard';
    const direction = player.direction < 0 ? -1 : 1;
    const angle = clamp(Number(player.angle), 5, 85) * Math.PI / 180;
    const speed = launchSpeed(player.power);
    const vx = Math.cos(angle) * speed * direction;
    const vy = -Math.sin(angle) * speed;
    const centerY = player.y - 39;
    return {
      x: player.x + Math.cos(angle) * direction * 34,
      y: centerY - Math.sin(angle) * 34,
      previousX: player.x,
      previousY: centerY,
      vx,
      vy,
      wind,
      radius: CONFIG.PROJECTILE_RADIUS,
      age: 0,
      owner: player.id,
      path: [{ x: player.x, y: centerY }],
      pathClock: 0,
      needsLaunchSweep: true,
      weaponId,
    };
  }

  function pointSegmentDistanceSquared(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lengthSq = abx * abx + aby * aby;
    const t = lengthSq ? clamp(((px - ax) * abx + (py - ay) * aby) / lengthSq, 0, 1) : 0;
    const dx = px - (ax + abx * t);
    const dy = py - (ay + aby * t);
    return dx * dx + dy * dy;
  }

  function playerCollision(projectile, players) {
    for (const player of players) {
      if (player.health <= 0 || (player.id === projectile.owner && projectile.age < 0.38)) continue;
      const bodyX = player.x;
      const bodyY = player.y - 30;
      const radius = CONFIG.PLAYER_RADIUS + projectile.radius;
      if (pointSegmentDistanceSquared(bodyX, bodyY, projectile.previousX, projectile.previousY, projectile.x, projectile.y) <= radius * radius) {
        return player;
      }
    }
    return null;
  }

  function terrainCollision(projectile, terrain) {
    const dx = projectile.x - projectile.previousX;
    const dy = projectile.y - projectile.previousY;
    const length = Math.hypot(dx, dy);
    const samples = Math.max(1, Math.ceil(length / CONFIG.COLLISION_SAMPLE_DISTANCE));
    for (let i = 1; i <= samples; i += 1) {
      const amount = i / samples;
      const x = lerp(projectile.previousX, projectile.x, amount);
      const y = lerp(projectile.previousY, projectile.y, amount);
      if (x >= 0 && x <= CONFIG.WORLD_WIDTH && y + projectile.radius >= terrainAt(terrain, x)) {
        return { x, y: Math.min(y, terrainAt(terrain, x)) };
      }
    }
    return null;
  }

  function stepProjectile(projectile, terrain, players, dt) {
    const fromX = projectile.needsLaunchSweep ? projectile.previousX : projectile.x;
    const fromY = projectile.needsLaunchSweep ? projectile.previousY : projectile.y;
    projectile.previousX = fromX;
    projectile.previousY = fromY;
    projectile.needsLaunchSweep = false;
    projectile.vx += projectile.wind * dt;
    projectile.vy += CONFIG.GRAVITY * dt;
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.age += dt;
    projectile.pathClock += dt;
    if (projectile.pathClock >= 0.04) {
      projectile.pathClock = 0;
      projectile.path.push({ x: projectile.x, y: projectile.y });
    }

    const hitPlayer = playerCollision(projectile, players);
    if (hitPlayer) return { type: 'impact', x: projectile.x, y: projectile.y, directPlayerId: hitPlayer.id };
    const hitTerrain = terrainCollision(projectile, terrain);
    if (hitTerrain) return { type: 'impact', x: hitTerrain.x, y: hitTerrain.y, directPlayerId: null };

    const out = projectile.x < -220 || projectile.x > CONFIG.WORLD_WIDTH + 220 || projectile.y > CONFIG.WORLD_HEIGHT + 240 || projectile.y < -1400;
    if (out || projectile.age >= CONFIG.PROJECTILE_LIFETIME) return { type: 'expired', x: projectile.x, y: projectile.y };
    return null;
  }

  function isLaunchBlocked(player, terrain) {
    const projectile = createProjectile(player, 0);
    const speed = Math.hypot(projectile.vx, projectile.vy) || 1;
    const probe = {
      ...projectile,
      previousX: projectile.previousX,
      previousY: projectile.previousY,
      x: projectile.x + projectile.vx / speed * 22,
      y: projectile.y + projectile.vy / speed * 22,
    };
    return Boolean(terrainCollision(probe, terrain));
  }

  function deformTerrain(terrain, impactX, impactY, radius = CONFIG.CRATER_RADIUS) {
    const start = Math.max(0, Math.floor(impactX - radius));
    const end = Math.min(terrain.length - 1, Math.ceil(impactX + radius));
    let changed = 0;
    for (let x = start; x <= end; x += 1) {
      const dx = x - impactX;
      const depth = Math.sqrt(Math.max(0, radius * radius - dx * dx)) * 0.92;
      const craterFloor = impactY + depth;
      if (craterFloor > terrain[x]) {
        terrain[x] = Math.min(CONFIG.CRATER_MAX_Y, craterFloor);
        changed += 1;
      }
    }
    return changed;
  }

  function depositTerrain(terrain, impactX, width = WEAPONS.drift.moundWidth, height = WEAPONS.drift.moundHeight) {
    const halfWidth = Math.max(1, width / 2);
    const start = Math.max(0, Math.floor(impactX - halfWidth));
    const end = Math.min(terrain.length - 1, Math.ceil(impactX + halfWidth));
    let changed = 0;
    for (let x = start; x <= end; x += 1) {
      const normalized = Math.abs(x - impactX) / halfWidth;
      if (normalized > 1) continue;
      const rise = height * 0.5 * (1 + Math.cos(normalized * Math.PI));
      const raised = Math.max(CONFIG.TERRAIN_BUILD_MIN_Y, terrain[x] - rise);
      if (raised < terrain[x]) {
        terrain[x] = raised;
        changed += 1;
      }
    }
    return changed;
  }

  function calculateDamage(distance, directHit, requestedWeaponId) {
    const weapon = weaponById(requestedWeaponId);
    if (weapon.id === 'drift') return 0;
    const splash = Math.round(weapon.splashDamage * Math.max(0, 1 - distance / weapon.blastRadius));
    return directHit ? Math.max(weapon.directDamage, splash) : splash;
  }

  function applyExplosion(players, x, y, directPlayerId, requestedWeaponId) {
    const results = [];
    for (const player of players) {
      if (player.health <= 0) continue;
      const distance = Math.hypot(player.x - x, (player.y - 28) - y);
      const direct = player.id === directPlayerId;
      const damage = calculateDamage(distance, direct, requestedWeaponId);
      if (damage > 0) {
        player.health = Math.max(0, player.health - damage);
        results.push({ playerId: player.id, damage, direct, remaining: player.health });
      }
    }
    return results;
  }

  function stepFallingPlayers(players, terrain, dt) {
    for (const player of players) {
      const ground = terrainAt(terrain, player.x);
      if (player.y < ground - 0.5) {
        player.vy += CONFIG.PLAYER_FALL_GRAVITY * dt;
        player.y = Math.min(ground, player.y + player.vy * dt);
      } else {
        player.y = ground;
        player.vy = 0;
      }
    }
  }

  function createCamera(viewWidth, viewHeight) {
    return {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      viewWidth,
      viewHeight,
      bottomAllowance: CONFIG.CAMERA_BOTTOM_ALLOWANCE,
      mode: 'player',
    };
  }

  function clampCamera(camera) {
    const bottomAllowance = Math.max(0, Number(camera.bottomAllowance) || 0);
    const maximumY = Math.max(CONFIG.CAMERA_MIN_Y, CONFIG.WORLD_HEIGHT + bottomAllowance - camera.viewHeight);
    camera.x = clamp(camera.x, 0, Math.max(0, CONFIG.WORLD_WIDTH - camera.viewWidth));
    camera.y = clamp(camera.y, CONFIG.CAMERA_MIN_Y, maximumY);
    camera.targetX = clamp(camera.targetX, 0, Math.max(0, CONFIG.WORLD_WIDTH - camera.viewWidth));
    camera.targetY = clamp(camera.targetY, CONFIG.CAMERA_MIN_Y, maximumY);
    return camera;
  }

  function cameraTargetFor(camera, x, y, verticalBias) {
    camera.targetX = x - camera.viewWidth * 0.5;
    camera.targetY = y - camera.viewHeight * (verticalBias == null ? 0.52 : verticalBias);
    return clampCamera(camera);
  }

  function smoothCamera(camera, dt, responsiveness) {
    const amount = 1 - Math.exp(-(responsiveness || 5.5) * dt);
    camera.x = lerp(camera.x, camera.targetX, amount);
    camera.y = lerp(camera.y, camera.targetY, amount);
    return clampCamera(camera);
  }

  function minimapToCamera(pointX, pointY, mapWidth, mapHeight, camera) {
    const worldX = clamp(pointX / mapWidth, 0, 1) * CONFIG.WORLD_WIDTH;
    const worldY = clamp(pointY / mapHeight, 0, 1) * CONFIG.WORLD_HEIGHT;
    camera.targetX = worldX - camera.viewWidth / 2;
    camera.targetY = worldY - camera.viewHeight / 2;
    camera.x = camera.targetX;
    camera.y = camera.targetY;
    camera.mode = 'manual';
    return clampCamera(camera);
  }

  function simulateShot(options) {
    const terrain = options.terrain;
    const players = options.players || [];
    const shooter = Object.assign({}, options.player);
    const projectile = createProjectile(shooter, Number(options.wind) || 0, options.weaponId);
    const dt = options.dt || CONFIG.FIXED_STEP;
    const maxSteps = Math.ceil(CONFIG.PROJECTILE_LIFETIME / dt) + 2;
    let event = null;
    for (let i = 0; i < maxSteps && !event; i += 1) event = stepProjectile(projectile, terrain, players, dt);
    return { projectile, event };
  }

  function indicatorLayout(player) {
    return {
      health: { x: player.x - 26, y: player.y + 7, width: 52, height: 8 },
      name: { x: player.x, y: player.y + 28 },
    };
  }

  function skyColorsForAltitude(altitude) {
    const amount = clamp(Number(altitude) || 0, 0, 1);
    const smooth = amount * amount * (3 - 2 * amount);
    const mix = (low, high) => low.map((value, index) => Math.round(lerp(value, high[index], smooth)));
    return {
      top: mix([102, 185, 223], [79, 153, 195]),
      middle: mix([189, 231, 244], [165, 214, 234]),
      bottom: mix([237, 248, 251], [222, 241, 247]),
    };
  }

  function hashText(text) {
    let hash = 2166136261;
    for (const character of String(text)) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function candidateScore(match, shooter, target, result, difficulty, random, requestedWeaponId) {
    const profile = AI_DIFFICULTIES[difficulty];
    const weapon = weaponById(requestedWeaponId);
    if (!result.event || result.event.type !== 'impact') {
      const endpoint = result.projectile.path[result.projectile.path.length - 1] || result.projectile;
      const miss = Math.hypot(endpoint.x - target.x, endpoint.y - (target.y - 28));
      return -130 - miss * 0.03 - (weapon.aiCost || 0) + (random() - 0.5) * (difficulty === 'easy' ? 32 : difficulty === 'medium' ? 12 : 5);
    }
    let score = 0;
    for (const player of match.players) {
      if (player.health <= 0) continue;
      const direct = result.event.directPlayerId === player.id;
      const distance = Math.hypot(player.x - result.event.x, (player.y - 28) - result.event.y);
      const damage = Math.min(player.health, calculateDamage(distance, direct, weapon.id));
      if (damage <= 0) continue;
      if (player.teamId !== shooter.teamId) {
        score += damage + (damage >= player.health ? 38 : 0) + (direct ? 12 : 0);
      } else {
        const selfMultiplier = player.id === shooter.id ? 1.35 : 1;
        score -= damage * profile.friendlyPenalty * selfMultiplier + (damage >= player.health ? 45 : 0);
      }
    }
    const targetDistance = Math.hypot(target.x - result.event.x, (target.y - 28) - result.event.y);
    score -= targetDistance * 0.025;
    score -= weapon.aiCost || 0;
    score += (random() - 0.5) * (difficulty === 'easy' ? 32 : difficulty === 'medium' ? 12 : 5);
    return score;
  }

  function createAiSearch(match, requestedDifficulty) {
    const difficulty = Object.prototype.hasOwnProperty.call(AI_DIFFICULTIES, requestedDifficulty) ? requestedDifficulty : 'medium';
    const profile = AI_DIFFICULTIES[difficulty];
    const shooter = activePlayer(match);
    const opponents = livingTeamMembers(match, shooter.teamId === 'ember' ? 'frost' : 'ember')
      .slice().sort((a, b) => Math.abs(a.x - shooter.x) - Math.abs(b.x - shooter.x));
    const targets = difficulty === 'easy' ? opponents.slice(0, 1) : opponents;
    const team = teamById(match, shooter.teamId);
    const weaponIds = ['standard'];
    if (match.settings.rules === 'tactical') {
      for (const weaponId of ['ice', 'mega']) {
        if (Number(team.ammunition[weaponId]) > 0) weaponIds.push(weaponId);
      }
    }
    const random = makeRandom(match.seed ^ hashText(shooter.id) ^ Math.imul((match.aiDecisionCount || 0) + 1, 0x9e3779b1) ^ hashText(difficulty));
    const candidates = [];
    for (const target of targets) {
      const direction = target.x >= shooter.x ? 1 : -1;
      const horizontalDistance = Math.abs(target.x - shooter.x);
      for (let angle = 20; angle <= 82; angle += profile.angleStep) {
        for (let power = 35; power <= 100; power += profile.powerStep) {
          const speed = launchSpeed(power);
          const estimatedRange = speed * speed * Math.sin(angle * Math.PI / 90) / CONFIG.GRAVITY;
          candidates.push({ angle, power, direction, targetId: target.id, estimateError: Math.abs(estimatedRange - horizontalDistance) });
        }
      }
    }
    if (shooter.aiMemory) {
      const memoryTarget = playerById(match, shooter.aiMemory.targetId) || targets[0];
      if (memoryTarget && memoryTarget.health > 0) {
        const direction = memoryTarget.x >= shooter.x ? 1 : -1;
        for (const angleOffset of [-profile.angleStep / 2, 0, profile.angleStep / 2]) {
          for (const powerOffset of [-profile.powerStep / 2, 0, profile.powerStep / 2]) {
            candidates.unshift({
              angle: clamp(Math.round(shooter.aiMemory.angle + angleOffset), 5, 85),
              power: clamp(Math.round(shooter.aiMemory.power + powerOffset), 20, 100),
              direction,
              targetId: memoryTarget.id,
              estimateError: -1,
            });
          }
        }
      }
    }
    candidates.sort((a, b) => a.estimateError - b.estimateError);
    const deduplicated = [];
    const keys = new Set();
    for (const candidate of candidates) {
      const key = `${candidate.angle}:${candidate.power}:${candidate.direction}:${candidate.targetId}`;
      if (keys.has(key)) continue;
      keys.add(key);
      deduplicated.push(candidate);
      if (deduplicated.length >= profile.maxCandidates) break;
    }
    return {
      difficulty,
      profile,
      shooterId: shooter.id,
      terrain: match.terrain,
      players: match.players.map((player) => ({ ...player, previousPath: [] })),
      wind: match.wind,
      candidates: deduplicated,
      index: 0,
      evaluated: 0,
      best: null,
      refined: false,
      done: false,
      random,
      seed: match.seed,
      decisionIndex: match.aiDecisionCount || 0,
      weaponIds,
    };
  }

  function stepAiSearch(search, match, budget) {
    if (!search || search.done) return true;
    const shooter = playerById(match, search.shooterId);
    const count = Math.max(1, Math.floor(budget || 1));
    for (let processed = 0; processed < count && search.index < search.candidates.length; processed += 1) {
      const candidate = search.candidates[search.index];
      search.index += 1;
      const target = playerById(match, candidate.targetId);
      if (!target || target.health <= 0) continue;
      const simulatedShooter = { ...shooter, angle: candidate.angle, power: candidate.power, direction: candidate.direction };
      const result = simulateShot({ terrain: search.terrain, players: search.players, player: simulatedShooter, wind: search.wind });
      search.evaluated += 1;
      for (const weaponId of search.weaponIds) {
        const score = candidateScore(match, shooter, target, result, search.difficulty, search.random, weaponId);
        if (!search.best || score > search.best.score) search.best = { ...candidate, weaponId, score };
      }
    }
    if (search.index >= search.candidates.length && !search.refined && search.best) {
      search.refined = true;
      const additions = [];
      const angleDelta = Math.max(1, Math.round(search.profile.angleStep / 2));
      const powerDelta = Math.max(1, Math.round(search.profile.powerStep / 2));
      for (const angleOffset of [-angleDelta, 0, angleDelta]) {
        for (const powerOffset of [-powerDelta, 0, powerDelta]) {
          if (angleOffset === 0 && powerOffset === 0) continue;
          additions.push({
            angle: clamp(search.best.angle + angleOffset, 5, 85),
            power: clamp(search.best.power + powerOffset, 20, 100),
            direction: search.best.direction,
            targetId: search.best.targetId,
          });
        }
      }
      search.candidates.push(...additions.slice(0, search.profile.refine));
    } else if (search.index >= search.candidates.length) {
      search.done = true;
    }
    return search.done;
  }

  function finishAiSearch(search, match) {
    const shooter = playerById(match, search.shooterId);
    const opponents = match.players.filter((player) => player.teamId !== shooter.teamId && player.health > 0);
    const fallbackTarget = opponents[0];
    const best = search.best || {
      angle: 45,
      power: 70,
      direction: fallbackTarget && fallbackTarget.x < shooter.x ? -1 : 1,
      targetId: fallbackTarget ? fallbackTarget.id : null,
      score: -999,
      weaponId: 'standard',
    };
    const angleError = (search.random() - 0.5) * search.profile.aimError * 2;
    const powerError = (search.random() - 0.5) * search.profile.powerError * 2;
    return {
      angle: clamp(Math.round(best.angle + angleError), 5, 85),
      power: clamp(Math.round(best.power + powerError), 20, 100),
      direction: best.direction < 0 ? -1 : 1,
      targetId: best.targetId,
      score: best.score,
      candidatesEvaluated: search.evaluated,
      difficulty: search.difficulty,
      weaponId: best.weaponId || 'standard',
    };
  }

  return {
    CONFIG,
    MATCH_LENGTHS,
    AI_DIFFICULTIES,
    WEAPONS,
    AMMUNITION_BY_LENGTH,
    clamp,
    lerp,
    makeRandom,
    terrainAt,
    generateTerrain,
    normalizeMatchSettings,
    createMatch,
    playerById,
    teamById,
    activePlayer,
    livingTeamMembers,
    matchOutcome,
    advanceTurn,
    acceptShot,
    weaponById,
    weaponAvailable,
    nextWind,
    launchSpeed,
    createProjectile,
    stepProjectile,
    isLaunchBlocked,
    deformTerrain,
    depositTerrain,
    calculateDamage,
    applyExplosion,
    stepFallingPlayers,
    createCamera,
    clampCamera,
    cameraTargetFor,
    smoothCamera,
    minimapToCamera,
    simulateShot,
    indicatorLayout,
    skyColorsForAltitude,
    createAiSearch,
    stepAiSearch,
    finishAiSearch,
  };
});
