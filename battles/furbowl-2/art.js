// Hand-drawn pieces. Shared symbols keep the team sheet and pitch silhouettes identical.
(() => {
  const ink = '#141931';
  const mirror = shape => shape + `<g transform="translate(100 0) scale(-1 1)">${shape}</g>`;
  const path = (fill, d, w = 4) => `<path stroke-width="${w}" fill="${fill}" d="${d}"/>`;
  const dot = (x, y, r, color = ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="none"/>`;
  const eye = (x, y) => mirror(dot(x, y, 5.5) + dot(x-1, y-2, 1.9, '#fff'));
  const brow = (x,y) => mirror(path(ink,`M${x} ${y}l13 5-2 1-11-2Z`,2));
  const nose = (y) => path(ink, `M42 ${y}q8 -3 16 0q-1 7 -8 8q-7 -1 -8 -8`,1) + dot(47,y+1,1.6,'#fff');
  const smile = (y) => mirror(path('none', `M50 ${y}q-4 6 -10 1`,3));
  const shapes = {
    // Coach Hoot — pencilled-in tactics, gold spectacles and a Green visor.
    Hoot:
      path('#995337','M17 84Q2 65 13 36L7 9Q22 12 34 20Q49 14 68 20L92 9L87 38Q99 68 81 86Z') +
      path('#058056','M10 96Q10 72 37 71H63Q91 72 90 96Z') +
      mirror(path('#9bf65e','M16 92Q22 78 32 77L36 82Q26 83 24 92Z',0)) +
      path('#ffe7bb','M50 39C22 13 0 49 20 67Q30 77 50 86Q70 77 80 67C100 49 78 13 50 39Z',3) +
      path('#af5b37','M44 76L50 80L56 76L50 87Z',0) +
      '<g transform="rotate(15 87 49)">'+
        path('#ffc83a','M84 56V20L87 12L90 20V56Z',2)+path('#ffa397','M84 49H90V56H84Z',2)+
      '</g>'+
      mirror(dot(31,52,19.4)+dot(31,52,16.5,'#ffbe30')+dot(31,52,13.7,'#fffaf0')+
        dot(33,53,8.3)+dot(31,50,2.7,'white')+dot(21,69,2,'#df885b')+dot(26,72,1.6,'#df885b'))+
      path('#ff9c18','M42 62Q50 54 58 62L50 73Z',3)+
      path('#fff191','M45 62Q49 59 53 61L47 64Z',0)+
      path(ink,'M16 42Q22 33 40 39L41 44Q26 38 16 42Z',1)+
      path(ink,'M55 43L81 36L79 41L55 47Z',1)+
      path('#16ae68','M16 27Q22 4 50 5Q76 4 83 27L51 33Z')+
      path('#6fe770','M23 23Q28 11 42 10L35 21Z',0)+
      path('#ffda43','M46 10H50V14H54V10H58V21H54V17H50V21H46Z',0)+
      path('#04734d','M11 26Q50 17 87 26L80 34Q58 30 31 34Q15 36 11 26Z',3)+
      path('none','M17 28Q51 22 83 28',1.6).replace('stroke-width','stroke="#98ff74" stroke-width')+
      path('#ffda43','M45 89L54 86L57 95L48 97Z',2),
    Bee:
      mirror(path('#bdebff','M34 58C-9 60 -3 3 19 21Q35 34 34 58Z') +
        path('#fff','M8 34Q5 19 17 25Q12 25 8 34',0) +
        path('#89d7f2','M27 52Q2 43 6 62Q11 77 32 66Z') +
        path('none','M41 32Q40 16 31 9',4) + dot(30,9,5.7) + dot(28,7,1.6,'white')) +
      path(ink,'M42 83L50 97L58 83Z',2) +
      path('#ffbc17','M19 55C17 10 83 10 81 55C81 103 19 103 19 55Z') +
      path('#ffe55b','M22 53Q23 24 50 24T78 53Q71 36 50 40T22 53',0) +
      path(ink,'M21 62Q50 76 79 62L75 75Q50 86 25 75Z',1) +
      mirror(dot(28,57,3.6,'#ff8836') + dot(36,49,6.5) + dot(34,47,2,'white')) +
      brow(29,35) + path('none','M44 58Q51 63 57 56',3),
    Rabbit:
      mirror(path('#fffaf0','M33 53C19 41 8 5 21 3Q38 -1 45 47Z') +
        path('#ff919c','M33 43Q16 10 23 10Q30 11 39 43',0)) +
      path('#fffaf0','M19 61Q21 40 40 38L36 31L51 36L60 30L59 38Q80 41 81 61Q99 81 67 91Q50 96 33 91Q1 81 19 61Z') +
      path('#c3d5e3','M16 71Q20 85 50 86T84 71Q81 91 50 91T16 71',0) +
      mirror(dot(25,73,5,'#ffb7b6')) + eye(34,61) + brow(27,49) +
      path('white','M44 76v9h12v-9Z',2.5) + nose(66) + smile(74),
    Fox:
      mirror(path('#ff7a20','M13 57L6 10Q8 6 33 23L44 36Z') +
        path('#502432','M16 45L12 20L33 37Z',1)) +
      path('#ff8423','M13 46Q20 29 40 27L35 18L49 24L62 15L60 27Q79 27 87 46L96 51L88 56L96 65L58 91Q50 96 42 91L4 65L12 56L4 51Z') +
      path('#ffbc46','M23 38Q38 27 53 31L50 26L57 23L56 31Q67 30 77 38Q53 31 50 54Q47 31 23 38',0) +
      path('#fff3d7','M9 65L23 65L19 59Q35 58 50 74Q65 58 81 59L77 65H91L55 90Q50 94 45 90Z',0) +
      eye(32,53) + brow(22,39) + nose(68) + smile(77),
    Bear:
      mirror(path('#a9572c','M8 45C-6 14 27 3 37 25L30 44Z') + dot(21,30,9,'#592935')) +
      path('#af6038','M12 52Q15 20 50 21T88 52Q104 93 50 93T12 52') +
      path('#d9884c','M18 46Q23 23 50 24T82 46Q70 32 50 34T18 46',0) +
      path('#ffcd88','M24 72C24 50 76 50 76 72Q75 89 50 89T24 72',0) +
      eye(28,54) + brow(20,39) + nose(62) + path('none','M40 80Q50 74 60 80',3),
    Tortoise:
      path('#4b8668','M5 75Q4 22 50 21T95 75L75 86H25Z') +
      mirror(path('none','M6 67L23 53L18 36',3)) +
      path('#ffe180','M5 69Q48 79 95 69L88 83Q50 101 12 83Z') +
      path('#a7d94a','M16 60Q13 17 50 17T84 60Q90 89 50 89T16 60Z') +
      path('#dcf672','M21 42Q24 19 50 20T79 42Q52 25 21 42',0) +
      path('#fff292','M18 66Q46 79 82 66Q75 88 50 87T18 66',0) +
      mirror(dot(28,66,3,'#669542')+dot(22,61,2,'#669542')+dot(45,60,2.1)) +
      eye(33,49) + mirror(path('none','M24 40L41 41',3)) + path('none','M31 71Q51 79 68 69',3),
    Cat:
      path('#91acda','M12 49L10 12Q12 9 35 26Q50 22 65 26Q88 9 90 12L88 49C104 102 -4 102 12 49Z') +
      mirror(path('#ffacb2','M18 39V22L30 31Z',0) +
        path('#465785','M36 28L40 40L43 27M13 51L23 55L13 59',0)) +
      path('#465785','M46 27L50 42L54 27',0) +
      path('#fff9e9','M18 70Q33 70 50 57Q67 70 82 70Q74 87 50 87T18 70',0) +
      mirror(path('none','M12 69L4 70M16 76L8 81',3)) +
      eye(31,55) + brow(23,43) + nose(62) + smile(71),
    Booth:
      path('#8fa6c5','M15 54Q-1 5 30 24Q50 19 70 24Q101 5 85 54L96 71L62 89H38L4 71Z') +
      mirror(path('#323954','M11 64Q25 33 45 55L38 78Z',0) + dot(32,58,7,'white') + dot(34,58,4)) +
      path('#fff3d7','M25 76L50 57L75 76L54 89H46Z',0) + nose(65) + smile(73) +
      path('none','M8 56C2 -10 98 -10 92 56',7) +
      mirror(path('#ffbf27','M4 51Q11 45 14 52V69Q9 74 4 69Z',3)) +
      path('none','M90 65Q92 82 72 82',4) + dot(69,82,6),
    ball: `<g transform="rotate(-40 50 50)">` +
      path('#d56028','M1 50Q12 20 50 20T99 50Q88 80 50 80T1 50',4) +
      path('#8d351e','M5 52Q46 79 95 48Q85 76 50 77T5 52',0) +
      path('#ffad4a','M12 43Q23 21 55 24T89 42Q52 27 12 43',0) +
      mirror(path('white','M18 32L24 29Q16 49 25 71L18 68Q11 51 18 32',0)) +
      '<path d="M32 46H68M39 40V52M50 40V52M61 40V52" fill="none" stroke="white" stroke-width="4"/></g>',
    paw: mirror(dot(17,43,12,'currentColor')+dot(35,20,13,'currentColor')) +
      path('currentColor','M19 79Q16 71 27 60Q50 24 73 60Q90 77 75 87Q68 92 50 86Q21 95 19 79',0)
  };
  const icons = {
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
    help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M9 9a3 3 0 1 1 5 2.3l-2 1.8V14m0 3v.1',
    log:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    restart:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    next:'M9 6l6 6-6 6', close:'M6 6l12 12M18 6 6 18',
    pass:'M3 19q0-14 18-14l-6-3m6 3-4 6M9 19h2m4 0h2m4 0h1',
    tackle:'M12 5 16 2v6l6 1-5 4 3 7-8-3-8 3 3-7-5-4 6-1V2z',
    sprint:'M14 2 4 14h7l-1 8 10-12h-7z',
    end:'M4 12h12m-5-5 5 5-5 5M20 5v14',
    dice:'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1M8 8v.4M16 8v.4M12 12v.4M8 16v.4M16 16v.4'
  };
  const sprite = document.createElementNS('http://www.w3.org/2000/svg','svg');
  sprite.setAttribute('aria-hidden','true');
  sprite.style.cssText = 'position:absolute;width:0;height:0';
  sprite.innerHTML = Object.entries(shapes).map(([key,shape]) =>
    `<symbol id="art-${key}" viewBox="0 0 100 100"><g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${shape}</g></symbol>`).join('');
  document.body.prepend(sprite);
  window.art = key => icons[key] ?
    `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>` :
    `<svg class="art" aria-hidden="true" viewBox="0 0 100 100"><use href="#art-${key}"/></svg>`;
})();
