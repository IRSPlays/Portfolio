// Sticker behaviour: idle float, cursor parallax by depth (data-d), hover lift, pop; plus a mint sparkle layer.
window.STICKERS = {
  init(sel = ".st") {
    return [...document.querySelectorAll(sel)].map((el) => {
      const s = { el, d: +(el.dataset.d || .5), rot: +(el.dataset.r || (Math.random() * 8 - 4)), ph: Math.random() * 6.28, lift: 0, hover: false };
      el.addEventListener("mouseenter", () => { s.hover = true; el.classList.add("lift"); });
      el.addEventListener("mouseleave", () => { s.hover = false; el.classList.remove("lift"); });
      return s;
    });
  },
  tick(list, t, px, py) {
    for (const s of list) {
      s.lift += ((s.hover ? 1 : 0) - s.lift) * .15;
      const bob = Math.sin(t * .9 + s.ph) * .6 * s.d, sway = Math.sin(t * .6 + s.ph) * 1.3 * s.d;
      s.el.style.transform = `translate(${-px * 3 * s.d}vw, ${-py * 2 * s.d + bob - s.lift * 1.2}vh) rotate(${s.rot + sway - s.lift * 2}deg) scale(${1 + s.lift * .06})`;
      s.el.style.filter = s.lift > .02 ? `drop-shadow(0 ${s.lift * 2.2}vh ${s.lift * 1.6}vh rgba(0,0,0,.35))` : "";
    }
  },
  pop(el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); },
  sparkles(canvas) {
    const g = canvas.getContext("2d"); let P = [];
    const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; }; fit(); addEventListener("resize", fit);
    let lx = 0, ly = 0;
    addEventListener("mousemove", (e) => { if (Math.hypot(e.clientX - lx, e.clientY - ly) > 16) { lx = e.clientX; ly = e.clientY;
      P.push({ x: lx, y: ly, vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 40, life: 1, s: 3 + Math.random() * 5 }); } });
    const star = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); };
    return {
      burst(x, y, n = 12) { for (let i = 0; i < n; i++) { const a = i / n * 6.28; P.push({ x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 - 60, life: 1, s: 6 + Math.random() * 6, drag: true }); } },
      tick(dt) { g.clearRect(0, 0, canvas.width, canvas.height); P = P.filter((p) => (p.life -= dt * .9) > 0);
        for (const p of P) { if (p.drag) { p.vx *= .92; p.vy = p.vy * .92 + 6; } p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = p.life; g.fillStyle = "#7cf2b0"; star(p.x, p.y, p.s * p.life); }
        g.globalAlpha = 1; },
    };
  },
};
