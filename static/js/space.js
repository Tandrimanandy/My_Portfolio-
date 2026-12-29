(() => {
  const SKY = {
    hazeSpeed: 1.5, hazeOpacity: .075,
    micro: { density: 1 / 1150, limit: 1700, speed: [3, 5] },
    bright: { density: 1 / 14500, limit: 120, speed: [9, 15] },
    planets: [
      { name: 'Mercury', radius: 29, color: [159, 149, 138] },
      { name: 'Venus', radius: 42, color: [223, 185, 125] },
      { name: 'Earth', radius: 47, color: [65, 124, 182] },
      { name: 'Moon', radius: 26, color: [182, 181, 175] },
      { name: 'Mars', radius: 36, color: [188, 96, 67] },
      { name: 'Jupiter', radius: 67, color: [199, 164, 132] },
      { name: 'Saturn', radius: 48, color: [201, 183, 149], rings: true },
      { name: 'Uranus', radius: 43, color: [148, 209, 212] },
      { name: 'Neptune', radius: 45, color: [72, 112, 202] },
    ],
    positions: [{ x: .045, y: .29 }, { x: .96, y: .62 }],
    scenes: {
      home: 'Mercury', about: 'Venus', skills: 'Earth', projects: 'Moon',
      n8n: 'Mars', experience: 'Jupiter', education: 'Saturn', resume: 'Uranus',
      certifications: 'Neptune', journey: 'Earth', contact: 'Moon',
    },
    damping: .04,
    scatterRadius: 145,
    scatterDistance: 80,
    springRate: 3.8,
  };
  const canvas = document.querySelector('#space');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const earthImage = new Image();
  earthImage.onload = () => schedule();
  earthImage.src = '/static/images/earth-real.png';
  const venusImage = new Image();
  venusImage.onload = () => schedule();
  venusImage.src = '/static/images/venus-real.png';
  const moonImage = new Image();
  moonImage.onload = () => schedule();
  moonImage.src = '/static/images/moon-real.png?v=2';
  const jupiterImage = new Image();
  jupiterImage.onload = () => schedule();
  jupiterImage.src = '/static/images/jupiter-real.png';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const wrap = (x, size) => ((x % size) + size) % size;
  const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  let width, height, base, haze, stars, frame, previous, elapsed = 0;
  let zoom = 1, targetZoom = 1, pointerX = 0, pointerY = 0;
  let drag, panX = 0, panY = 0, offsetX = 0, offsetY = 0;
  let cursorMovedAt = -Infinity;

  // Bake lighting and dust into sprites once; no per-frame shadow or blur passes.
  function planetSprite({ name, color, rings }) {
    const sprite = surface(480, 480), g = sprite.getContext('2d');
    const radius = 126, size = radius * 2;
    const disk = surface(size, size), d = disk.getContext('2d');
    const pixels = d.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x + .5 - radius) / radius, ny = (y + .5 - radius) / radius;
        const r2 = nx * nx + ny * ny;
        if (r2 >= 1) continue;
        const z = Math.sqrt(1 - r2);
        const light = Math.max(0, -.74 * nx - .47 * ny + .36 * z);
        const latitude = ny + .09 * z + .014 * Math.sin(nx * 13 + ny * 9);
        const terrain = Math.sin(nx*8 + ny*3 + z*5) + .56*Math.cos(ny*13 - nx*4) + .25*Math.sin(nx*26 + ny*17);
        let pigment = color;
        let bands = 1 + .09 * Math.sin(latitude * 44) + .035 * Math.cos(latitude * 117);
        if (name === 'Earth') {
          if (terrain > .35) pigment = [99, 143, 96];
          if (Math.abs(ny) > .89 || Math.sin(latitude*29 + terrain*3) > .89) pigment = [207, 220, 222];
          bands = 1 + terrain * .04;
        } else if (name === 'Mars' || name === 'Mercury' || name === 'Moon') {
          bands = .92 + terrain * .12 + .045 * Math.sin(nx*106 + Math.cos(ny*83));
        } else if (name === 'Jupiter' && ((nx+.32)/.22)**2 + ((ny-.26)/.09)**2 < 1) {
          pigment = [192, 116, 84];
        }
        // Keep the night side readable while retaining a strong lit-side
        // gradient. This makes the planets look like objects, rather than
        // faint flat dots against the nebula.
        const illumination = .28 + light * 1.18;
        const rim = Math.pow(1 - z, 3) * (.28 + light * .9);
        const i = 4 * (y * size + x);
        for (let c = 0; c < 3; c++) pixels.data[i+c] = Math.min(255, pigment[c] * (illumination * bands + rim));
        pixels.data[i+3] = 255 * Math.min(1, radius * (1 - Math.sqrt(r2)));
      }
    }
    d.putImageData(pixels, 0, 0);
    // A baked halo keeps the edge crisp without paying for blur every frame.
    const halo = g.createRadialGradient(240, 240, radius * .72, 240, 240, radius * 1.7);
    halo.addColorStop(0, `rgba(${color.join(',')},.24)`);
    halo.addColorStop(.58, `rgba(${color.join(',')},.08)`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 480, 480);
    g.translate(240, 240);
    g.rotate(-.32);
    function ringHalf(start) {
      if (!rings) return;
      for (let r = 158; r < 246; r += 1.4) {
        if (r > 201 && r < 210) continue;
        g.strokeStyle = 'rgba(235,218,182,' + (.2 + .12 * Math.cos(r * .56)) + ')';
        g.beginPath(); g.ellipse(0, 0, r, r * .24, 0, start, start + Math.PI); g.stroke();
      }
    }
    ringHalf(Math.PI);
    g.drawImage(disk, -radius, -radius);
    ringHalf(0);
    g.strokeStyle = 'rgba(255,255,255,.42)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, radius - 1, Math.PI * 1.12, Math.PI * 1.72); g.stroke();
    return sprite;
  }
  const planets = SKY.planets.map((p, index) => ({
    ...p,
    sprite: planetSprite(p),
    // Different phases prevent the worlds from looking like they are locked
    // to the same position while the user scrolls through the portfolio.
    drift: {
      phase: index * 1.73,
      x: 18 + (index % 3) * 5,
      y: 18 + (index % 4) * 4,
      rotate: .035 + (index % 3) * .012,
    },
  }));
  function drawReferencePlanet(image, side, glow, fillRatio = .82) {
    const radius = side / 2;
    const sourceScale = side / fillRatio;
    const halo = ctx.createRadialGradient(0, 0, radius * .72, 0, 0, radius * 1.5);
    halo.addColorStop(0, `rgba(${glow},.3)`);
    halo.addColorStop(.6, `rgba(${glow},.1)`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, radius * 1.5, 0, tau); ctx.fill();
    if (!image.complete || !image.naturalWidth) return false;
    // The reference image has a black square background. Scale it slightly
    // past the clip so only the circular Earth remains visible.
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, tau); ctx.clip();
    if (image === venusImage) {
      // Venus is a wide source image, so use its centered square crop.
      const crop = image.naturalHeight;
      const cropX = (image.naturalWidth - crop) / 2;
      ctx.drawImage(image, cropX, 0, crop, crop,
        -sourceScale / 2, -sourceScale / 2, sourceScale, sourceScale);
    } else {
      ctx.drawImage(image, -sourceScale / 2, -sourceScale / 2, sourceScale, sourceScale);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(215,242,255,.82)';
    ctx.lineWidth = Math.max(1.5, side * .008);
    ctx.beginPath(); ctx.arc(0, 0, radius - ctx.lineWidth, 0, tau); ctx.stroke();
    return true;
  }
  const scenes = Array.from(document.querySelectorAll('main section[id]'), section => ({
    section, planet: planets.find(p => p.name === SKY.scenes[section.id]),
  })).filter(scene => scene.planet);

  function makeStars(layer, bright) {
    return Array.from({ length: Math.min(layer.limit, Math.round(width * height * layer.density)) }, () => {
      const tint = Math.random();
      return { x: Math.random(), y: Math.random(), bright,
        speed: layer.speed[0] + Math.random() * (layer.speed[1] - layer.speed[0]),
        radius: bright ? 1.6 + Math.random() ** 2 * 2 : .65 + Math.random() * .45,
        phase: Math.random() * tau, alpha: (bright ? .72 : .44) + Math.random() * .26,
        shiftX: 0, shiftY: 0, velocityX: 0, velocityY: 0,
        color: tint < .16 ? '#ffd2a1' : tint < .56 ? '#fff4e8' : tint < .96 ? '#eef4ff' : '#b9d3ff' };
    });
  }
  function resize() {
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, '#04060d'); base.addColorStop(.53, '#080d1a'); base.addColorStop(1, '#0d1324');
    haze = surface(640, 420);
    const g = haze.getContext('2d');
    for (const [x,y,r,color] of [[130,110,170,'#4a2b3d'],[385,200,205,'#1c3557'],[495,315,150,'#59422b']]) {
      for (let i = 0; i < 4; i++) {
        const cx = x + i * 29, cy = y - i * 17 + Math.sin(i * 2) * 22;
        const cloud = g.createRadialGradient(cx,cy,0,cx,cy,r);
        cloud.addColorStop(0,color); cloud.addColorStop(1,color + '00');
        g.fillStyle = cloud; g.fillRect(0,0,640,420);
      }
    }
    stars = [...makeStars(SKY.micro, false), ...makeStars(SKY.bright, true)];
    cancelAnimationFrame(frame);
    previous = undefined;
    draw(performance.now());
  }
  function draw(now) {
    frame = undefined;
    const dt = motion.matches || previous === undefined ? 0 : Math.min((now - previous) / 1000, .05);
    previous = now; elapsed += dt;
    const ease = motion.matches ? 1 : 1 - Math.pow(1 - SKY.damping, dt * 60);
    zoom += (targetZoom - zoom) * ease;
    offsetX += (panX + pointerX * 16 - offsetX) * ease;
    offsetY += (panY + pointerY * 12 - offsetY) * ease;
    ctx.fillStyle = base; ctx.fillRect(0,0,width,height);
    ctx.globalAlpha = SKY.hazeOpacity;
    // Mirror adjacent cloud tiles so a long page never exposes a hard seam.
    const tileHeight = height + 128;
    const cloudTravel = scrollY * .12 + 64 + 32 * Math.sin(elapsed / 35);
    const firstTile = Math.floor(cloudTravel / tileHeight);
    for (let tile = firstTile; tile <= firstTile + 1; tile++) {
      ctx.save();
      const flip = tile % 2 !== 0;
      ctx.translate(-64 + 36 * Math.sin(elapsed * SKY.hazeSpeed / 36),
        tile * tileHeight - cloudTravel + (flip ? tileHeight : 0));
      if (flip) ctx.scale(1, -1);
      ctx.drawImage(haze, 0, 0, width+128, tileHeight);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    const decay = Math.exp(-SKY.springRate * dt);
    const wake = Math.exp(-Math.max(0, now - cursorMovedAt) / 140);
    for (const s of stars) {
      if (wake > .01 && Number.isFinite(s.screenX)) {
        const dx = s.screenX - (pointerX + .5) * width;
        const dy = s.screenY - (pointerY + .5) * height;
        const distance = Math.hypot(dx, dy);
        const reach = SKY.scatterRadius * (s.bright ? 1.8 : 1);
        if (distance < reach) {
          const angle = distance ? Math.atan2(dy, dx) : s.phase;
          const displacement = SKY.scatterDistance * (s.bright ? 2 : 1);
          const push = displacement * SKY.springRate ** 2 *
            (1 - distance / reach) ** 2 * wake * dt;
          s.velocityX += Math.cos(angle) * push;
          s.velocityY += Math.sin(angle) * push;
        }
      }
      const travel = elapsed * s.speed, depth = s.bright ? .65 : .22;
      // Exact critically damped spring, relative to the star's moving orbit.
      const rateX = s.velocityX + SKY.springRate * s.shiftX;
      const rateY = s.velocityY + SKY.springRate * s.shiftY;
      s.shiftX = (s.shiftX + rateX * dt) * decay;
      s.shiftY = (s.shiftY + rateY * dt) * decay;
      s.velocityX = (s.velocityX - SKY.springRate * rateX * dt) * decay;
      s.velocityY = (s.velocityY - SKY.springRate * rateY * dt) * decay;
      const x = wrap((s.x * width - width/2) * zoom + width/2 + travel * .8 + offsetX * depth + s.shiftX, width+16)-8;
      const y = wrap((s.y * height - height/2) * zoom + height/2 + travel * .6 + (offsetY - scrollY) * depth + s.shiftY, height+16)-8;
      s.screenX = x; s.screenY = y;
      const r = s.radius * Math.sqrt(zoom);
      ctx.fillStyle = s.color; ctx.globalAlpha = s.alpha * (.93 + .07 * Math.sin(elapsed * .9 + s.phase));
      if (s.bright) {
        ctx.beginPath(); ctx.arc(x,y,r,0,tau); ctx.fill();
        ctx.globalAlpha *= .1;
        ctx.fillRect(x-r*3,y-.5,r*6,1); ctx.fillRect(x-.5,y-r*3,1,r*6);
        ctx.beginPath(); ctx.arc(x,y,r*2.5,0,tau); ctx.fill();
      } else ctx.fillRect(x,y,r*1.5,r*1.5);
    }
    ctx.globalAlpha = 1;
    for (const [index, { section, planet: p }] of scenes.entries()) {
      const bounds = section.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > height) continue;
      const { x, y } = SKY.positions[index % 2];
      // Each world enters from below with its section and leaves through the top.
      const fraction = (height - bounds.top) / (height + bounds.height);
      const side = Math.min(p.radius, width * .075) * 480/126 * Math.sqrt(zoom);
      const edge = side / 2 + 28;
      const orbitY = height + edge - fraction * (height + 2 * edge);
      const drift = p.drift;
      const phase = elapsed * .55 + drift.phase + index * .2;
      ctx.save();
      ctx.translate(x*width + drift.x*Math.sin(phase) + 8*Math.tanh(offsetX/30),
        orbitY + drift.y*Math.cos(phase * .86) + 12*Math.tanh(offsetY/30));
      ctx.rotate(drift.rotate * Math.sin(phase * .7));
      if (p.name === 'Earth') drawReferencePlanet(earthImage, side, '119,190,255');
      else if (p.name === 'Venus') drawReferencePlanet(venusImage, side, '255,173,58');
      else if (p.name === 'Moon') drawReferencePlanet(moonImage, side, '205,215,232');
      else if (p.name === 'Jupiter') drawReferencePlanet(jupiterImage, side, '236,181,116', .7);
      else ctx.drawImage(p.sprite,-side/2,-side/2,side,side);
      ctx.restore();
    }
    if (!motion.matches) schedule();
  }
  function schedule() {
    if (!document.hidden && frame === undefined) frame = requestAnimationFrame(draw);
  }
  function restart() {
    cancelAnimationFrame(frame); frame = previous = undefined; schedule();
  }
  function setZoom(value) { targetZoom = Math.max(.6, Math.min(2.5,value)); schedule(); }
  document.querySelector('#zin').onclick = () => setZoom(targetZoom + .25);
  document.querySelector('#zout').onclick = () => setZoom(targetZoom - .25);
  document.querySelector('#zreset').onclick = () => { panX = panY = 0; setZoom(1); };
  addEventListener('wheel', e => {
    if (e.ctrlKey) { e.preventDefault(); setZoom(targetZoom - e.deltaY * .002); }
  }, { passive: false });
  addEventListener('mousedown', e => {
    if (!e.button && !e.target.closest('.card,a,button,input,textarea,.nav,.hero-text,.portrait-wrap')) drag = [e.clientX,e.clientY];
  });
  addEventListener('mouseup', () => { drag = null; });
  addEventListener('blur', () => { drag = null; });
  addEventListener('mousemove', e => {
    if (!motion.matches) {
      pointerX = e.clientX / width - .5;
      pointerY = e.clientY / height - .5;
      cursorMovedAt = performance.now();
    }
    if (drag) { panX += e.clientX-drag[0]; panY += e.clientY-drag[1]; drag = [e.clientX,e.clientY]; schedule(); }
  });
  document.addEventListener('visibilitychange', restart);
  motion.addEventListener('change', restart);
  addEventListener('scroll', () => { if (motion.matches) schedule(); }, { passive: true });
  addEventListener('resize', resize);
  resize();
})();
