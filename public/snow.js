// Gentle snow on the public pages. It lies over the page, lets every click through,
// and stays away from the admin app and from people who switched movement off.
(() => {
  if (/^\/login(\.html$|\/|$)/.test(location.pathname) || new URLSearchParams(location.search).has('facebook')) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) return;
  canvas.setAttribute('aria-hidden', 'true');
  // 100lvh keeps the height still while a phone's address bar slides in and out.
  canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100vh;height:100lvh;pointer-events:none;z-index:2147483647';

  // One flake is painted once and then only copied. The bluish edge keeps it visible on white.
  const flake = document.createElement('canvas');
  flake.width = flake.height = 32;
  const brush = flake.getContext('2d');
  const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.2, '#f4f9ff');
  glow.addColorStop(0.62, 'rgba(176,207,244,.95)');
  glow.addColorStop(1, 'rgba(150,188,232,0)');
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 32, 32);

  let flakes = [], width = 0, height = 0, frame = 0, last = 0, time = 0;
  // depth runs from 0 (far: small, faint, slow) to 1 (near).
  const make = y => {
    const depth = Math.random();
    return {
      x: Math.random() * width, y, depth,
      size: 4 + depth * 6,
      fall: 28 + depth * 48,
      sway: 6 + Math.random() * 12,
      turn: 0.4 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2
    };
  };
  function fit() {
    const ratio = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Flakes keep their places, spread over the new size.
    for (const f of flakes) {
      f.x *= w / (width || w);
      f.y *= h / (height || h);
    }
    width = w;
    height = h;
    // A phone, upright or on its side, gets only a few. Larger screens get more the bigger they are.
    const count = Math.min(w, h) < 600 ? 30 : Math.max(60, Math.min(200, Math.round(w * h / 6000)));
    while (flakes.length < count) flakes.push(make(Math.random() * h));
    flakes.length = count;
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    // After a hidden tab the snow goes on from where it was, without a jump.
    const step = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    time += step;
    // A steady breeze to the right, with two slow waves of gusts that never quite repeat.
    const wind = 30 + 22 * Math.sin(time * 0.35) + 14 * Math.sin(time * 0.13 + 1.7);
    pen.clearRect(0, 0, width, height);
    for (const f of flakes) {
      f.y += f.fall * step;
      f.x += (wind * (0.4 + f.depth) + f.sway * Math.sin(time * f.turn + f.phase)) * step;
      if (f.y > height + f.size) Object.assign(f, make(-f.size));
      // Blown out on one side, it comes back on the other.
      if (f.x > width + f.size) f.x = -f.size;
      else if (f.x < -f.size) f.x = width + f.size;
      pen.globalAlpha = 0.55 + f.depth * 0.4;
      pen.drawImage(flake, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }
  }
  function start() {
    cancelAnimationFrame(frame);
    last = 0;
    if (calm.matches) return canvas.remove();
    document.body.appendChild(canvas);
    fit();
    frame = requestAnimationFrame(draw);
  }
  addEventListener('resize', () => canvas.isConnected && fit());
  calm.addEventListener('change', start);
  const print = document.createElement('style');
  print.textContent = '@media print{canvas[aria-hidden]{display:none!important}}';
  document.head.appendChild(print);
  start();
})();
