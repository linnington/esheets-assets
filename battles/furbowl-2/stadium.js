// A single painted backdrop. The seating follows the viewport, with no idle draw loop.
(() => {
  const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
  function paint() {
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    let seed = 833;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const sky = ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#141c44');
    sky.addColorStop(.2,'#344e90');
    sky.addColorStop(.65,'#152243');
    sky.addColorStop(1,'#080f24');
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,w,h);
    const crowd = ['#635eb0','#39948b','#355ea1','#9e86ce','#5383b2','#ecaaa0','#fbd45e','#132041'];
    for (let row=0; row<h/12; row++) {
      for (let x=-5;x<w+10;x+=10+random()*4) {
        const y = 70+row*12+random()*6 + 35*Math.sin(Math.PI*x/w);
        const size = 3.4 + random()*1.1 + Math.min(row/65,1);
        const lean = random()*2-1;
        const shirt = crowd[Math.floor(random()*crowd.length)];
        const oval = (cx,cy,rx,ry) => {
          ctx.beginPath();
          ctx.ellipse(cx,cy,rx,ry,lean*.24,0,Math.PI*2);
          ctx.fill();
        };
        ctx.fillStyle = '#111b39';
        oval(x,y+8,size+3,6);
        oval(x+lean,y,size+1,size+1.5);
        ctx.globalAlpha = .16 + random()*.38;
        ctx.fillStyle = shirt;
        oval(x,y+8,size+2,4.5);
        ctx.fillStyle = random()<.5 ? shirt : '#bda1a4';
        oval(x+lean,y-.5,size-.5,size);
        ctx.globalAlpha=1;
      }
    }
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side===1?0:w,0);
      ctx.scale(side,1);
      ctx.translate(w*.085,63);
      ctx.rotate(.13);
      ctx.fillStyle='#15213c';
      ctx.fillRect(-47,-17,94,34);
      ctx.shadowColor='#92eaff';
      ctx.shadowBlur=11;
      ctx.fillStyle='#dffdff';
      for(let i=0;i<10;i++) for(let j=0;j<3;j++) ctx.fillRect(-44+i*9,-14+j*10,7,8);
      ctx.shadowBlur=0;
      const lights = ctx.createRadialGradient(0,0,0,0,0,255);
      lights.addColorStop(0,'#a3ebffb0');
      lights.addColorStop(1,'#639aff00');
      ctx.fillStyle=lights;
      ctx.fillRect(-255,-255,510,510);
      ctx.restore();
    }
  }
  paint();
  addEventListener('resize',paint);
})();
