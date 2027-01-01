// Adapted from the supplied design/coast-theme/source/life.js.
// Living scene: birds, clouds, plane, passing boats, dolphins, water glints, stars, lightning. One canvas, one clock.
export function makeLife() {
  const r = Math.random,
    TAU = Math.PI * 2,
    L = {
      w: 0,
      h: 0,
      sea: 0,
      ptr: null,
      clouds: [],
      flocks: [],
      boats: [],
      glints: [],
      stars: [],
      pods: [],
      drops: [],
      plane: null,
      planeIn: 4,
      podIn: 3,
      bolt: 0,
      boltIn: 2,
      sunX: 0,
      onGull: null,
      onSplash: null,
    };
  const flock = (x, near) => {
    const dir = r() < 0.5 ? 1 : -1,
      n = near ? 1 + Math.floor(r() * 2) : 5 + Math.floor(r() * 5),
      s = near ? 11 + r() * 5 : 4.5 + r() * 2.5;
    return {
      near,
      dir,
      s,
      x: x == null ? (dir > 0 ? -60 : L.w + 60) : x,
      y: L.sea * (near ? 0.3 + r() * 0.25 : 0.14 + r() * 0.3),
      v: (near ? 46 : 30) + r() * 16,
      t: r() * 9,
      called: x != null,
      b: Array.from({ length: n }, (_, i) => {
        const side = i % 2 ? 1 : -1,
          k = Math.ceil(i / 2);
        return {
          dx: -dir * k * s * (3.4 + r() * 0.8),
          dy: side * k * s * 1.7 + r() * 4,
          ox: 0,
          oy: 0,
          vx: 0,
          vy: 0,
          p: r() * TAU,
          f: 6 + r() * 2.4,
        };
      }),
    };
  };
  L.size = (w, h, sea, sunX) => {
    const same = L.w === w && L.h === h && L.sea === sea;
    L.sunX = sunX;
    if (same) return;
    L.w = w;
    L.h = h;
    L.sea = sea;
    const small = w < 760,
      low = h < 300;
    L.clouds = Array.from({ length: low ? 4 : small ? 4 : 7 }, () => ({
      x: r() * w,
      y: sea * (0.08 + r() * 0.44),
      v: 3 + r() * 7,
      s: (low ? 0.6 : 1) * (0.7 + r() * 0.9),
      a: 0.1 + r() * 0.14,
      e: Array.from({ length: 5 }, (_, i) => [
        (i - 2) * 30 + r() * 12,
        r() * 8 - 4,
        34 + r() * 30,
        5 + r() * 7,
      ]),
    }));
    L.flocks = [
      flock(w * (0.3 + r() * 0.3)),
      flock(w * (0.62 + r() * 0.25), true),
    ];
    if (!low && !small) L.flocks.push(flock(w * 0.8));
    L.boats = low
      ? []
      : [
          { x: w * 0.16, v: 6, s: 0.5 },
          { x: w * 0.74, v: -4, s: 0.38 },
        ];
    L.glints = Array.from({ length: Math.round(w / (low ? 34 : 22)) }, () => ({
      x: r() * w,
      y: sea + 7 + r() * (h - sea) * 0.62,
      l: 5 + r() * 18,
      p: r() * TAU,
      f: 0.8 + r() * 1.6,
    }));
    L.stars = Array.from({ length: Math.round(w / 20) }, () => ({
      x: r() * w,
      y: r() * sea * 0.46,
      s: 0.5 + r() * 1.1,
      p: r() * TAU,
    }));
    L.pods = [];
    L.drops = [];
    L.plane = null;
  };
  const gull = (c, x, y, s, k, dir) => {
    const t = y - s * (0.15 + k * 0.95),
      m = y - s * (0.5 + k * 0.32);
    c.beginPath();
    c.moveTo(x - s * 1.7, t);
    c.quadraticCurveTo(x - s * 0.8, m, x, y - s * 0.06);
    c.quadraticCurveTo(x + s * 0.8, m, x + s * 1.7, t);
    c.quadraticCurveTo(x + s * 0.7, m + s * 0.3, x + s * 0.12, y + s * 0.22);
    c.lineTo(x - s * 0.12, y + s * 0.22);
    c.quadraticCurveTo(x - s * 0.7, m + s * 0.3, x - s * 1.7, t);
    c.fill();
    c.beginPath();
    c.ellipse(
      x + dir * s * 0.12,
      y + s * 0.08,
      s * 0.46,
      s * 0.15,
      dir * -0.12,
      0,
      TAU,
    );
    c.fill();
  };
  const dolphin = (c, x, y, a, s, dir) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s * dir, s);
    c.beginPath();
    c.moveTo(-26, 5);
    c.quadraticCurveTo(-8, -13, 16, -4);
    c.quadraticCurveTo(22, -3, 28, 1);
    c.quadraticCurveTo(20, 3, 14, 4);
    c.quadraticCurveTo(-6, 8, -20, 7);
    c.lineTo(-33, 13);
    c.quadraticCurveTo(-29, 6, -34, -1);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(-3, -8);
    c.quadraticCurveTo(-8, -17, -12, -17);
    c.quadraticCurveTo(-9, -11, -12, -6);
    c.closePath();
    c.fill();
    c.restore();
  };
  const splash = (x, y, n) => {
    for (let i = 0; i < n; i++)
      L.drops.push({
        x: x + r() * 14 - 7,
        y,
        vx: r() * 70 - 35,
        vy: -50 - r() * 90,
        l: 0.7 + r() * 0.4,
      });
    if (L.onSplash) L.onSplash();
  };
  L.step = (dt) => {
    for (const k of L.clouds) {
      k.x += k.v * dt;
      if (k.x > L.w + 150) {
        k.x = -160;
        k.y = L.sea * (0.08 + r() * 0.44);
      }
    }
    L.flocks.forEach((f, i) => {
      f.t += dt;
      f.x += f.dir * f.v * dt;
      if (!f.called && f.x > 20 && f.x < L.w - 20) {
        f.called = true;
        if (L.onGull) L.onGull();
      }
      for (const b of f.b) {
        const x = f.x + b.dx + b.ox,
          y = f.y + b.dy + b.oy + Math.sin(f.t * 0.8) * 7;
        if (L.ptr) {
          const ax = x - L.ptr.x,
            ay = y - L.ptr.y,
            q = Math.hypot(ax, ay);
          if (q < 95) {
            b.vx += (ax / (q + 1)) * 620 * dt;
            b.vy += (ay / (q + 1)) * 620 * dt;
            if (!f.scared) {
              f.scared = 3;
              if (L.onGull) L.onGull();
            }
          }
        }
        b.vx *= 1 - 1.8 * dt;
        b.vy *= 1 - 1.8 * dt;
        b.ox += (b.vx - b.ox * 0.7) * dt;
        b.oy += (b.vy - b.oy * 0.7) * dt;
        b.fast = Math.hypot(b.vx, b.vy) > 24;
      }
      if (f.scared) f.scared = Math.max(0, f.scared - dt);
      if (f.dir > 0 ? f.x > L.w + 140 : f.x < -140) {
        const n = flock(null, f.near);
        n.x += -n.dir * r() * 320;
        L.flocks[i] = n;
      }
    });
    for (const b of L.boats) {
      b.x += b.v * dt;
      if (b.v > 0 && b.x > L.w + 40) b.x = -40;
      if (b.v < 0 && b.x < -40) b.x = L.w + 40;
    }
    if (L.plane) {
      L.plane.x += L.plane.d * 88 * dt;
      L.plane.t += dt;
      if (L.plane.x < -260 || L.plane.x > L.w + 260) {
        L.plane = null;
        L.planeIn = 16 + r() * 18;
      }
    } else if ((L.planeIn -= dt) < 0) {
      const d = r() < 0.5 ? 1 : -1;
      L.plane = {
        d,
        x: d > 0 ? -60 : L.w + 60,
        y: L.sea * (0.1 + r() * 0.14),
        t: 0,
      };
    }
    if ((L.podIn -= dt) < 0) {
      L.podIn = 7 + r() * 9;
      const d = r() < 0.5 ? 1 : -1,
        x =
          L.w *
          (L.road
            ? r() < 0.5
              ? 0.08 + r() * 0.2
              : 0.72 + r() * 0.18
            : 0.18 + r() * 0.6),
        deep = L.h - L.sea;
      for (let i = 0; i < 2 + (r() < 0.4); i++)
        L.pods.push({
          x: x - d * i * 46,
          d,
          t: -i * 0.28,
          y: L.sea + Math.min(54, deep * 0.5) + i * 3,
          s: L.h < 300 ? 0.55 : 0.85,
        });
    }
    L.pods = L.pods.filter((p) => {
      const was = p.t;
      p.t += dt / 1.25;
      if (was < 0 && p.t >= 0) splash(p.x, p.y, 8);
      if (p.t >= 1) {
        splash(p.x + p.d * 110 * p.s, p.y, 11);
        return false;
      }
      return true;
    });
    L.drops = L.drops.filter((d) => {
      d.l -= dt;
      d.vy += 240 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      return d.l > 0;
    });
    if (L.bolt > 0) L.bolt -= dt;
  };
  L.draw = (c, t, o) => {
    const night = o.night || 0,
      wet = o.wet || 0;
    c.clearRect(0, 0, L.w, L.h);
    if (night > 0.05)
      for (const s of L.stars) {
        c.globalAlpha = night * (0.45 + 0.45 * Math.sin(t * 1.7 + s.p));
        c.fillStyle = '#fff6d8';
        c.beginPath();
        c.arc(s.x, s.y, s.s, 0, TAU);
        c.fill();
      }
    for (const k of L.clouds) {
      c.globalAlpha = Math.min(0.6, k.a + wet * 0.22);
      c.fillStyle = wet > 0.4 ? '#c3b6ea' : '#ffc4e0';
      c.beginPath();
      for (const e of k.e) {
        c.moveTo(k.x + (e[0] + e[2]) * k.s, k.y + e[1]);
        c.ellipse(
          k.x + e[0] * k.s,
          k.y + e[1],
          e[2] * k.s,
          e[3] * k.s,
          0,
          0,
          TAU,
        );
      }
      c.fill();
    }
    if (L.plane) {
      const p = L.plane,
        g = c.createLinearGradient(p.x - p.d * 220, 0, p.x, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,.5)');
      c.globalAlpha = 0.8;
      c.strokeStyle = g;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x - p.d * 220, p.y + 1);
      c.lineTo(p.x - p.d * 16, p.y + 1);
      c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#2a0f55';
      c.save();
      c.translate(p.x, p.y);
      c.scale(p.d, 1);
      c.beginPath();
      c.ellipse(0, 0, 16, 3, 0, 0, TAU);
      c.moveTo(-14, -1);
      c.lineTo(-20, -9);
      c.lineTo(-15, -9);
      c.lineTo(-8, -2);
      c.moveTo(3, 1);
      c.lineTo(-8, 9);
      c.lineTo(-3, 9);
      c.lineTo(8, 1);
      c.fill();
      c.restore();
      if (p.t % 1 < 0.14) {
        c.fillStyle = '#ff4d3d';
        c.beginPath();
        c.arc(p.x - p.d * 3, p.y + 8, 2.4, 0, TAU);
        c.fill();
      }
    }
    for (const b of L.boats) {
      const d = Math.sign(b.v),
        y = L.sea + 2 + Math.sin(t + b.x * 0.02) * 0.8;
      c.globalAlpha = 0.9;
      c.save();
      c.translate(b.x, y);
      c.scale(b.s * d, b.s);
      c.fillStyle = '#fff4ee';
      c.beginPath();
      c.moveTo(2, -46);
      c.quadraticCurveTo(24, -26, 22, -6);
      c.lineTo(2, -6);
      c.closePath();
      c.moveTo(-3, -38);
      c.lineTo(-20, -6);
      c.lineTo(-3, -6);
      c.closePath();
      c.fill();
      c.fillStyle = '#2a0f55';
      c.beginPath();
      c.moveTo(-26, -3);
      c.lineTo(28, -3);
      c.lineTo(18, 7);
      c.lineTo(-18, 7);
      c.closePath();
      c.fill();
      c.restore();
    }
    for (const g of L.glints) {
      const a = Math.sin(t * g.f + g.p);
      if (a < 0.1) continue;
      const near = Math.abs(g.x - L.sunX) < L.w * 0.12;
      c.globalAlpha = a * (near ? 0.85 : 0.34) * (1 - wet * 0.5);
      c.fillStyle = near ? '#ffe27a' : '#d7fbff';
      c.fillRect(g.x - g.l / 2, g.y, g.l * (near ? 1.5 : 1), 1.7);
    }
    c.fillStyle = '#1b0a38';
    for (const p of L.pods) {
      if (p.t < 0) continue;
      const s = p.s,
        x = p.x + p.d * 110 * s * p.t,
        lift = Math.sin(Math.PI * p.t) * 62 * s,
        a = Math.atan2(-Math.cos(Math.PI * p.t) * 62 * Math.PI, 110) * p.d;
      c.globalAlpha = 1;
      dolphin(c, x, p.y - lift, a, s, p.d);
    }
    c.fillStyle = '#e6fbff';
    for (const d of L.drops) {
      c.globalAlpha = Math.min(1, d.l * 1.6);
      c.beginPath();
      c.arc(d.x, d.y, 1.7, 0, TAU);
      c.fill();
    }
    for (const f of L.flocks) {
      c.globalAlpha = f.near ? 0.96 : 0.8;
      c.fillStyle = f.near ? '#1b0a38' : '#35125f';
      for (const b of f.b) {
        const beat = Math.sin(t * b.f * (b.fast || f.scared ? 2.1 : 1) + b.p),
          glide = Math.sin(f.t * 0.55 + b.p) > 0.45 && !f.scared ? 0.28 : beat;
        gull(
          c,
          f.x + b.dx + b.ox,
          f.y + b.dy + b.oy + Math.sin(f.t * 0.8) * 7 - beat * f.s * 0.12,
          f.s,
          glide,
          f.dir,
        );
      }
    }
    if (wet > 0.7 && o.storm) {
      L.boltIn -= o.dt || 0;
      if (L.boltIn < 0 && L.bolt <= 0) {
        L.bolt = 0.42;
        L.boltIn = 4.5 + r() * 4;
        const p = [[L.w * (0.2 + r() * 0.6), 0]];
        while (p[p.length - 1][1] < L.sea * 0.8) {
          const q = p[p.length - 1];
          p.push([q[0] + r() * 54 - 27, q[1] + 22 + r() * 26]);
        }
        L.path = p;
        if (o.onBolt) o.onBolt();
      }
    }
    if (L.bolt > 0 && L.path) {
      const k = L.bolt / 0.42;
      c.globalAlpha = k * 0.16;
      c.fillStyle = '#e9e2ff';
      c.fillRect(0, 0, L.w, L.h);
      c.globalAlpha = k;
      c.strokeStyle = '#fff6d8';
      c.lineWidth = 2.6;
      c.lineJoin = 'round';
      c.beginPath();
      L.path.forEach((q, i) =>
        i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]),
      );
      c.stroke();
    }
    c.globalAlpha = 1;
  };
  return L;
}

// One-off effects drawn over the page: fireworks for a win, a storm for a loss, a splash for a delete, a swirl for undo.
export function makeFx() {
  const r = Math.random,
    TAU = Math.PI * 2,
    F = { p: [], q: [], rings: [], text: [], dark: 0 },
    COL = ['#ffd23f', '#ff4f98', '#2ee6c5', '#fff4ee', '#ff9a3d'];
  const boom = (x, y) => {
    const col = COL[Math.floor(r() * 5)],
      n = 44;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.2,
        v = 90 + r() * 170;
      F.p.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        l: 1 + r() * 0.5,
        m: 1.5,
        c: r() < 0.7 ? col : COL[Math.floor(r() * 5)],
        g: 120,
        s: 2.4,
      });
    }
  };
  F.play = (kind, x, y, label, w, h) => {
    if (kind === 'win') {
      const s = Math.min(1, w / 900);
      [
        [0, 0, 120],
        [0.18, -190 * s, 210],
        [0.36, 180 * s, 180],
        [0.58, 20 * s, 270],
      ].forEach(([d, dx, dy]) =>
        F.q.push({
          d,
          f: () =>
            boom(Math.max(40, Math.min(w - 40, x + dx)), Math.max(60, y - dy)),
        }),
      );
    }
    if (kind === 'loss') {
      F.dark = 1;
      for (let i = 0; i < 130; i++)
        F.p.push({
          x: r() * w,
          y: -r() * h * 0.9,
          vx: -60,
          vy: 760 + r() * 240,
          l: 1.5,
          m: 1.5,
          c: '#c9dcff',
          g: 0,
          line: 1,
        });
    }
    if (kind === 'splash') {
      for (let i = 0; i < 3; i++)
        F.rings.push({ x, y, r: 6, d: i * 0.12, l: 1 });
      for (let i = 0; i < 38; i++) {
        const a = -Math.PI * (0.12 + r() * 0.76),
          v = 120 + r() * 230;
        F.p.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          l: 0.9 + r() * 0.4,
          m: 1.3,
          c: r() < 0.6 ? '#18b9bf' : '#d7fbff',
          g: 520,
          s: 2.8,
        });
      }
    }
    if (kind === 'undo')
      for (let i = 0; i < 34; i++) {
        const a = r() * TAU,
          q = 70 + r() * 90;
        F.p.push({
          x: x + Math.cos(a) * q,
          y: y + Math.sin(a) * q,
          vx: -Math.cos(a) * q * 1.7,
          vy: -Math.sin(a) * q * 1.7,
          l: 0.55,
          m: 0.55,
          c: COL[i % 5],
          g: 0,
          s: 2.6,
        });
      }
    if (label)
      F.text.push({
        x: Math.max(70, Math.min(w - 70, x)),
        y: y - 26,
        t: label,
        l: 1.7,
        up: kind !== 'loss',
        c:
          kind === 'loss'
            ? '#ffb79c'
            : kind === 'splash'
              ? '#d7fbff'
              : '#ffe27a',
      });
  };
  F.busy = () =>
    F.p.length || F.q.length || F.rings.length || F.text.length || F.dark > 0;
  F.step = (c, dt, w, h) => {
    c.clearRect(0, 0, w, h);
    F.q = F.q.filter((q) => (q.d -= dt) > 0 || (q.f(), false));
    if (F.dark > 0) {
      c.globalAlpha = Math.min(0.42, F.dark * 0.6);
      c.fillStyle = '#12062c';
      c.fillRect(0, 0, w, h);
      F.dark = Math.max(0, F.dark - dt * 0.7);
    }
    F.rings = F.rings.filter((g) => {
      if ((g.d -= dt) > 0) return true;
      g.l -= dt * 1.2;
      g.r += 150 * dt;
      if (g.l <= 0) return false;
      c.globalAlpha = g.l;
      c.strokeStyle = '#d7fbff';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(g.x, g.y, g.r, g.r * 0.32, 0, 0, TAU);
      c.stroke();
      return true;
    });
    F.p = F.p.filter((p) => {
      p.l -= dt;
      if (p.l <= 0 || p.y > h + 30) return false;
      p.vy += p.g * dt;
      if (!p.line) {
        p.vx *= 1 - 0.9 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, (p.l / p.m) * 1.5);
      if (p.line) {
        c.strokeStyle = p.c;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x + 2, p.y - 22);
        c.stroke();
      } else {
        c.fillStyle = p.c;
        c.beginPath();
        c.arc(p.x, p.y, p.s, 0, TAU);
        c.fill();
      }
      return true;
    });
    F.text = F.text.filter((t) => {
      t.l -= dt;
      if (t.l <= 0) return false;
      t.y += (t.up ? -46 : 30) * dt;
      c.globalAlpha = Math.min(1, t.l * 1.5);
      c.font = "800 44px Archivo, 'Helvetica Neue', Arial, sans-serif";
      c.textAlign = 'center';
      c.lineWidth = 8;
      c.strokeStyle = '#1b0a38';
      c.lineJoin = 'round';
      c.strokeText(t.t, t.x, t.y);
      c.fillStyle = t.c;
      c.fillText(t.t, t.x, t.y);
      return true;
    });
    c.globalAlpha = 1;
  };
  return F;
}

// All sound is made in the browser: no audio files. Starts only from a click.
export function makeSound() {
  const S = { on: false, ctx: null };
  let out, fxb, noise, waves, rain, hum, humF;
  const ready = () => {
    if (S.ctx) return true;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return false;
    const x = (S.ctx = new A());
    out = x.createGain();
    out.gain.value = 0;
    const lim = x.createDynamicsCompressor();
    lim.threshold.value = -14;
    lim.ratio.value = 8;
    out.connect(lim);
    lim.connect(x.destination);
    fxb = x.createGain();
    fxb.gain.value = 2.1;
    fxb.connect(out);
    noise = x.createBuffer(1, x.sampleRate * 3, x.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + 0.03 * w) / 1.03;
      d[i] = w * 0.35 + b * 2.4;
    }
    const bed = (type, f, g) => {
      const s = x.createBufferSource(),
        q = x.createBiquadFilter(),
        v = x.createGain();
      s.buffer = noise;
      s.loop = true;
      q.type = type;
      q.frequency.value = f;
      v.gain.value = g;
      s.connect(q);
      q.connect(v);
      v.connect(out);
      s.start();
      return v;
    };
    waves = bed('lowpass', 520, 0.05);
    rain = bed('highpass', 2400, 0);
    const lfo = x.createOscillator(),
      lg = x.createGain();
    lfo.frequency.value = 0.11;
    lg.gain.value = 0.032;
    lfo.connect(lg);
    lg.connect(waves.gain);
    lfo.start();
    const o = x.createOscillator();
    humF = x.createBiquadFilter();
    hum = x.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 62;
    humF.type = 'lowpass';
    humF.frequency.value = 190;
    hum.gain.value = 0;
    o.connect(humF);
    humF.connect(hum);
    hum.connect(out);
    o.start();
    return true;
  };
  const tone = (f, to, at, len, vol, type) => {
    const x = S.ctx,
      t = x.currentTime + at,
      o = x.createOscillator(),
      g = x.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(fxb);
    o.start(t);
    o.stop(t + len + 0.05);
  };
  const hiss = (type, f, to, at, len, vol) => {
    const x = S.ctx,
      t = x.currentTime + at,
      s = x.createBufferSource(),
      q = x.createBiquadFilter(),
      g = x.createGain();
    s.buffer = noise;
    q.type = type;
    q.frequency.setValueAtTime(f, t);
    q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(q);
    q.connect(g);
    g.connect(fxb);
    s.start(t, Math.random());
    s.stop(t + len + 0.05);
  };
  const FX = {
    tap: () => tone(620, 760, 0, 0.07, 0.09, 'triangle'),
    go: () => {
      hiss('bandpass', 500, 2200, 0, 0.38, 0.22);
      tone(330, 494, 0.02, 0.22, 0.07, 'triangle');
    },
    open: () => {
      tone(392, 523, 0, 0.14, 0.09, 'triangle');
      tone(784, 784, 0.07, 0.16, 0.05);
    },
    shut: () => tone(523, 349, 0, 0.14, 0.08, 'triangle'),
    win: () => {
      [523, 659, 784, 1047, 1319].forEach((f, i) =>
        tone(f, f, i * 0.085, 0.5, 0.13, 'triangle'),
      );
      [0, 0.18, 0.36, 0.58].forEach((d) =>
        hiss('bandpass', 1800, 300, 0.12 + d, 0.5, 0.22),
      );
    },
    loss: () => {
      hiss('lowpass', 260, 60, 0, 1.7, 0.9);
      hiss('lowpass', 420, 90, 0.22, 1.1, 0.5);
      tone(220, 147, 0, 0.5, 0.1, 'triangle');
    },
    splash: () => {
      hiss('bandpass', 1400, 380, 0, 0.55, 0.5);
      tone(520, 130, 0, 0.2, 0.14);
      [0.16, 0.24, 0.34].forEach((d, i) =>
        tone(700 + i * 190, 1100 + i * 220, d, 0.07, 0.06),
      );
    },
    undo: () => {
      tone(262, 784, 0, 0.26, 0.11, 'triangle');
      hiss('bandpass', 400, 2400, 0, 0.28, 0.14);
    },
    error: () => {
      tone(196, 185, 0, 0.13, 0.13, 'square');
      tone(165, 156, 0.15, 0.18, 0.12, 'square');
    },
    save: () => {
      tone(587, 587, 0, 0.16, 0.1, 'triangle');
      tone(880, 880, 0.09, 0.3, 0.1, 'triangle');
    },
    tick: () => tone(1250, 1250, 0, 0.025, 0.035, 'square'),
    thunder: () => hiss('lowpass', 200, 50, 0.12, 1.9, 0.8),
    gull: () => {
      const n = 2 + Math.floor(Math.random() * 3),
        b = 1050 + Math.random() * 350;
      for (let i = 0; i < n; i++) {
        tone(b * 0.82, b * 1.24, i * 0.24, 0.08, 0.03, 'triangle');
        tone(b * 1.24, b * 0.74, i * 0.24 + 0.07, 0.15, 0.035, 'triangle');
      }
    },
    dive: () => hiss('bandpass', 1100, 420, 0, 0.3, 0.1),
  };
  S.toggle = () => {
    if (!S.on && !ready()) return false;
    S.on = !S.on;
    const t = S.ctx.currentTime;
    if (S.on) void S.ctx.resume().catch(() => {});
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(S.on ? 0.8 : 0, t, 0.12);
    return S.on;
  };
  S.play = (k) => {
    if (S.on && FX[k]) {
      try {
        FX[k]();
      } catch (e) {
        void e;
      }
    }
  };
  S.mood = (wet, speed) => {
    if (!S.on) return;
    const t = S.ctx.currentTime;
    rain.gain.setTargetAtTime(wet * 0.13, t, 0.2);
    hum.gain.setTargetAtTime(speed * 0.05, t, 0.12);
    humF.frequency.setTargetAtTime(170 + speed * 260, t, 0.12);
  };
  S.rest = (v) => {
    if (S.ctx && S.on) {
      if (v) void S.ctx.suspend().catch(() => {});
      else void S.ctx.resume().catch(() => {});
    }
  };
  S.stop = () => {
    if (S.ctx) S.ctx.close().catch(() => {});
    S.ctx = null;
    S.on = false;
  };
  return S;
}
