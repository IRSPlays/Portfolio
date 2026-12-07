// Small helpers shared by the wallpapers: mouse (Wallpaper Engine passes the cursor as normal mouse events),
// a smoothed pointer for parallax, a clock, and a star field.
window.KIT = (() => {
  const m = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, idle: 0 };
  addEventListener("mousemove", (e) => { m.x = e.clientX / innerWidth; m.y = e.clientY / innerHeight; m.idle = 0; });
  const tick = (dt) => { const k = 1 - Math.pow(0.002, dt); m.sx += (m.x - m.sx) * k; m.sy += (m.y - m.sy) * k; m.idle += dt; };
  const pad = (n) => String(n).padStart(2, "0");
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"], MONTHS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  const clock = () => { const d = new Date(); return { hh: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()), day: DAYS[d.getDay()], date: `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`, h: d.getHours() + d.getMinutes() / 60 }; };
  function stars(canvas, n = 220) {
    const c = canvas.getContext("2d"); let W, H, S = [];
    const fit = () => { const r = Math.min(devicePixelRatio, 1.5); W = canvas.width = innerWidth * r; H = canvas.height = innerHeight * r;
      S = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.85, r: (Math.random() ** 3 * 1.6 + 0.4) * r, p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8, d: Math.random() })); };
    fit(); addEventListener("resize", fit);
    let shoot = null, next = 3;
    return (t, dt) => {
      c.clearRect(0, 0, W, H);
      for (const s of S) { const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)); c.globalAlpha = a;
        c.fillStyle = s.d > 0.85 ? "#7cf2b0" : "#eef3ea"; c.beginPath(); c.arc(s.x - (m.sx - 0.5) * 30 * s.d, s.y - (m.sy - 0.5) * 18 * s.d, s.r, 0, 6.28); c.fill(); }
      next -= dt; if (next < 0 && !shoot) { shoot = { x: W * (0.2 + Math.random() * 0.6), y: H * Math.random() * 0.3, t: 0 }; next = 6 + Math.random() * 10; }
      if (shoot) { shoot.t += dt; const k = shoot.t / 0.9, x = shoot.x + k * W * 0.25, y = shoot.y + k * H * 0.12;
        const g = c.createLinearGradient(x, y, x - W * 0.08, y - H * 0.04); g.addColorStop(0, "rgba(238,243,234,.9)"); g.addColorStop(1, "rgba(238,243,234,0)");
        c.globalAlpha = 1 - k; c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - W * 0.08, y - H * 0.04); c.stroke(); if (k >= 1) shoot = null; }
      c.globalAlpha = 1;
    };
  }
  function loop(fn) { let last = performance.now(); const f = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; tick(dt); fn(now / 1000, dt); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  return { m, clock, stars, loop };
})();
