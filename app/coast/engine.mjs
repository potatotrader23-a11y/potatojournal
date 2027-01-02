// Adapted from the supplied design/coast-theme/source/life.js.
const TAPER = (c, dx, dy, tint, alpha) => {
  const g = c.createLinearGradient(-dx, -dy, 0, 0);
  g.addColorStop(0, `rgba(${tint},0)`);
  g.addColorStop(0.7, `rgba(${tint},${alpha * 0.55})`);
  g.addColorStop(1, `rgba(${tint},${alpha})`);
  return g;
};

// Jagged bolt with forks, as a list of polylines. The first one is the trunk.
function forkedBolt(x, top, bottom) {
  const r = Math.random;
  const trunk = [[x, top]];
  const forks = [];
  while (trunk[trunk.length - 1][1] < bottom) {
    const [px, py] = trunk[trunk.length - 1];
    const next = [px + r() * 44 - 22, py + 12 + r() * 20];
    trunk.push(next);
    if (r() < 0.24 && forks.length < 4) {
      const fork = [next];
      const side = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3 + r() * 4; i++) {
        const [fx, fy] = fork[fork.length - 1];
        fork.push([fx + side * (8 + r() * 20), fy + 8 + r() * 14]);
      }
      forks.push(fork);
    }
  }
  return [trunk, ...forks];
}

function strokeBolt(c, bolt, strength) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const [width, alpha, color] of [
    [17, 0.13, '#a98bff'],
    [7, 0.3, '#cdbcff'],
    [2.3, 1, '#fffaf0'],
  ]) {
    c.globalAlpha = alpha * strength;
    c.strokeStyle = color;
    bolt.forEach((line, i) => {
      c.lineWidth = i ? width * 0.5 : width;
      c.beginPath();
      line.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    });
  }
  c.lineCap = 'butt';
}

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
      rain: [],
      ripples: [],
      deck: [],
      sparks: [],
      shells: [],
      traffic: [],
      // Shared with the city: how full the street is, and its light on the water.
      city: null,
      blimp: null,
      // Words on the page that the airship must not fly behind.
      words: [],
      sign: '',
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
    const dense = Math.min(1.5, (w * h) / 820000);
    // Far rain falls at the horizon, near rain lands close to the viewer.
    L.rain = [
      { n: 150, len: 15, v: 430, width: 0.8, a: 0.34, from: 0, to: 0.12 },
      { n: 150, len: 34, v: 760, width: 1.25, a: 0.5, from: 0.08, to: 0.6 },
      { n: 56, len: 74, v: 1240, width: 2.1, a: 0.5, from: 0.5, to: 1.15 },
    ].map((layer) => ({
      ...layer,
      drops: Array.from({ length: Math.round(layer.n * dense) }, () => {
        const end =
          sea + (h - sea) * (layer.from + r() * (layer.to - layer.from));
        return { x: r() * w * 1.35, y: r() * end, end };
      }),
    }));
    L.ripples = [];
    const puffs = Math.max(5, Math.round(w / 150));
    L.deck = [0, 1].map((row) =>
      Array.from({ length: puffs }, (_, i) => ({
        x: ((i + r() * 0.6) / puffs) * (w + 300) - 150,
        y: sea * (row ? 0.0 : 0.07) + r() * sea * 0.05,
        v: (row ? 11 : 6) + r() * 3,
        e: Array.from({ length: 6 }, (_, j) => [
          (j - 2.5) * 38 + r() * 16,
          r() * 18,
          34 + r() * 30,
        ]),
      })),
    );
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
    L.traffic =
      L.road || low || h < 420
        ? []
        : Array.from({ length: Math.round(w / 42) }, (_, i) => ({
            x: r() * w,
            v: (i % 2 ? -1 : 1) * (26 + r() * 34),
            s: 0.8 + r() * 0.5,
          }));
    L.blimp =
      L.road || low || h < 420
        ? null
        : { x: w * (small ? 0.9 : 0.56), y: sea * 0.34, t: 0, a: 0 };
    L.sparks = [];
    L.shells = [];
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
  // Gold sparks for a winning day, fireworks over the city for a new equity high.
  L.cheer = (x, y, big) => {
    for (let i = 0; i < (big ? 16 : 11); i++) {
      const a = -Math.PI * r();
      L.sparks.push({
        x,
        y,
        vx: Math.cos(a) * (40 + r() * 90),
        vy: Math.sin(a) * (50 + r() * 110),
        l: 0.5 + r() * 0.5,
        c: r() < 0.6 ? '#ffe27a' : '#2ee6c5',
      });
    }
    if (!big || (big < 2 && L.shells.length > 2)) return;
    for (let i = 0; i < (big > 1 ? 8 : 3); i++)
      L.shells.push({
        in: i * (big > 1 ? 0.2 : 0.32),
        x: L.w * (0.34 + r() * 0.5),
        y: L.sea,
        to: L.sea * (0.2 + r() * 0.26),
        c: ['#ff4f98', '#ffd23f', '#2ee6c5', '#ff9a3d', '#c69bff'][
          Math.floor(r() * 5)
        ],
      });
  };
  const behindWords = () => {
    const b = L.blimp,
      s = L.w < 760 ? 0.62 : 1;
    return L.words.some(
      (one) =>
        b.x + 72 * s + 26 > one.left &&
        b.x - 82 * s - 26 < one.right &&
        b.y + 33 * s + 14 > one.top &&
        b.y - 27 * s - 14 < one.bottom,
    );
  };
  // For a still picture: no movement, only what belongs in it.
  L.rest = () => {
    if (L.blimp) L.blimp.a = behindWords() ? 0 : 1;
  };
  L.step = (dt) => {
    for (const k of L.traffic) {
      k.x += k.v * dt;
      if (k.x > L.w + 12) k.x = -12;
      if (k.x < -12) k.x = L.w + 12;
    }
    if (L.blimp) {
      L.blimp.t += dt;
      L.blimp.x += 9 * dt;
      const b = L.blimp,
        s = L.w < 760 ? 0.62 : 1;
      if (b.x > L.w + 130) {
        b.y = L.sea * (0.22 + r() * 0.2);
        // Back in from the left, or from behind the words when they are in
        // the way and leave it room.
        const past = L.words.reduce(
          (most, one) =>
            b.y + 33 * s + 16 > one.top && b.y - 27 * s - 16 < one.bottom
              ? Math.max(most, one.right + 82 * s + 27)
              : most,
          -130,
        );
        b.x = past < L.w - 90 ? past : -130;
        b.a = 0;
      }
      b.a += ((behindWords() ? 0 : 1) - b.a) * Math.min(1, dt * 1.6);
    }
    L.shells = L.shells.filter((s) => {
      if ((s.in -= dt) > 0) return true;
      s.y += (s.to - s.y) * Math.min(1, dt * 4.4);
      if (s.y - s.to > 7) return true;
      const n = 46;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          v = (i % 2 ? 62 : 104) + r() * 16;
        L.sparks.push({
          x: s.x,
          y: s.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          l: 0.9 + r() * 0.6,
          c: i % 2 ? '#fff4ee' : s.c,
          slow: 1,
        });
      }
      return false;
    });
    L.sparks = L.sparks.filter((s) => {
      s.l -= dt;
      const drag = 1 - (s.slow ? 1.5 : 0.7) * dt;
      s.vx *= drag;
      s.vy = s.vy * drag + 82 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return s.l > 0;
    });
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
    if (night * (1 - wet) > 0.05)
      for (const s of L.stars) {
        c.globalAlpha =
          night * (1 - wet) * (0.45 + 0.45 * Math.sin(t * 1.7 + s.p));
        c.fillStyle = '#fff6d8';
        c.beginPath();
        c.arc(s.x, s.y, s.s, 0, TAU);
        c.fill();
      }
    for (const k of L.clouds) {
      c.globalAlpha = k.a * (1 - wet * 0.85);
      c.fillStyle = o.cloud || '#ffc4e0';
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
    if (wet > 0.01) stormSky(c, t, wet, o.dt || 0);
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
    if (L.blimp && !L.quiet && L.blimp.a > 0.01)
      airship(c, t, wet, night, L.blimp.a);
    const cars = L.traffic.length * (L.city ? L.city.busy : 1);
    for (const [i, k] of L.traffic.entries()) {
      if (i >= cars) break;
      const ahead = k.v > 0;
      c.globalAlpha = (0.42 + night * 0.5) * Math.min(1, cars - i);
      const beam = c.createLinearGradient(k.x, 0, k.x + (ahead ? 15 : -11), 0);
      beam.addColorStop(0, ahead ? '#fff3c4' : '#ff6a8f');
      beam.addColorStop(
        1,
        ahead ? 'rgba(255,243,196,0)' : 'rgba(255,106,143,0)',
      );
      c.fillStyle = beam;
      c.fillRect(
        ahead ? k.x : k.x - 11,
        L.sea - 4.4 * k.s,
        ahead ? 15 : 11,
        2.3 * k.s,
      );
      c.fillStyle = ahead ? '#fffbe9' : '#ff8fa9';
      c.fillRect(k.x - 1, L.sea - 4.6 * k.s, 2.4, 2.7 * k.s);
      c.globalAlpha *= 0.34;
      c.fillRect(k.x - 1, L.sea + 2, 1.7, 9 + night * 9);
    }
    for (const s of L.shells) {
      if (s.in > 0) continue;
      c.globalAlpha = 0.9;
      c.fillStyle = s.c;
      c.fillRect(s.x - 1, s.y, 2, 15);
    }
    for (const s of L.sparks) {
      c.globalAlpha = Math.min(1, s.l * 1.7);
      c.fillStyle = s.c;
      c.beginPath();
      c.arc(s.x, s.y, 1.9, 0, TAU);
      c.fill();
      if (s.slow) {
        c.globalAlpha *= 0.24;
        c.fillRect(s.x - 3, L.sea + (L.sea - s.y) * 0.34 + 5, 6, 1.5);
      }
    }
    if (L.city) {
      c.fillStyle = '#ffd27a';
      for (const g of L.city.lights) {
        for (let i = 0; i < 4; i++) {
          const wave = Math.sin(t * (1.1 + i * 0.23) + g.x * 0.07 + i * 1.9);
          c.globalAlpha =
            g.a * (0.5 - i * 0.1) * (0.35 + night * 0.65) * (0.7 + wave * 0.3);
          const l = g.w * (0.75 + wave * 0.25) * (1 - i * 0.12);
          c.fillRect(g.x - l / 2 + wave * 2, L.sea + 5 + i * 6.5, l, 1.8);
        }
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
      c.globalAlpha = (f.near ? 0.96 : 0.8) * (1 - wet * 0.75);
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
    if (wet > 0.01) rainfall(c, t, wet, o.dt || 0);
    if (wet > 0.7 && o.storm) {
      L.boltIn -= o.dt || 0;
      if (L.boltIn < 0 && L.bolt <= 0) {
        L.bolt = 0.6;
        L.boltIn = 4.8 + r() * 4;
        L.boltX = L.w * (0.3 + r() * 0.55);
        L.path = forkedBolt(L.boltX, L.sea * 0.14, L.sea * 0.95);
        if (o.onBolt) o.onBolt();
      }
    }
    c.globalAlpha = 1;
  };
  function airship(c, t, wet, night, seen) {
    const b = L.blimp,
      rock = Math.sin(t * 0.7) * 3 + wet * Math.sin(t * 2.6) * 5,
      s = L.w < 760 ? 0.62 : 1;
    c.save();
    c.globalAlpha = seen;
    c.translate(b.x, b.y + rock);
    c.rotate(Math.sin(t * 0.5) * 0.02 + wet * Math.sin(t * 1.9) * 0.05);
    c.scale(s, s);
    c.fillStyle = '#24105a';
    c.beginPath();
    c.moveTo(-58, -4);
    c.lineTo(-82, -24);
    c.lineTo(-68, -2);
    c.lineTo(-82, 20);
    c.lineTo(-58, 5);
    c.fill();
    const hull = c.createLinearGradient(0, -26, 0, 26);
    hull.addColorStop(0, '#ff8cc0');
    hull.addColorStop(0.45, '#c0348f');
    hull.addColorStop(1, '#4a1b7a');
    c.fillStyle = hull;
    c.beginPath();
    c.ellipse(0, 0, 72, 25, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,226,122,.75)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(0, 0, 71, 9, 0, Math.PI, TAU);
    c.moveTo(71, 0);
    c.ellipse(0, 0, 71, 9, 0, 0, Math.PI);
    c.stroke();
    c.fillStyle = '#1b0a38';
    c.beginPath();
    c.roundRect(-16, 23, 34, 10, 4);
    c.fill();
    c.fillStyle = '#ffe27a';
    for (let i = 0; i < 4; i++) c.fillRect(-11 + i * 7, 26, 4, 3);
    if (L.sign) {
      c.fillStyle = '#170a31';
      c.beginPath();
      c.roundRect(-43, -11, 86, 22, 5);
      c.fill();
      c.globalAlpha = seen * (0.9 + 0.1 * Math.sin(t * 9));
      c.fillStyle = L.sign.startsWith('-') ? '#ffa07d' : '#5df5d8';
      c.font = "800 16px Archivo, 'Helvetica Neue', Arial, sans-serif";
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(L.sign, 0, 1, 78);
      c.textBaseline = 'alphabetic';
    }
    c.globalAlpha =
      seen * (Math.sin(t * 3.4) > 0.3 ? 1 : 0.15) * (0.5 + night * 0.5);
    c.fillStyle = '#ff5b4d';
    c.beginPath();
    c.arc(0, -27, 2.3, 0, TAU);
    c.fill();
    c.restore();
  }
  // Behind the rain: rolling cloud deck, drifting curtains, sea mist, and the lightning.
  function stormSky(c, t, wet, dt) {
    const { w, h, sea } = L;
    const flash = L.bolt > 0 ? L.bolt / 0.6 : 0;
    if (flash && L.path) {
      const glow = c.createRadialGradient(
        L.boltX,
        sea * 0.16,
        10,
        L.boltX,
        sea * 0.16,
        Math.max(w, h) * 0.55,
      );
      glow.addColorStop(0, 'rgba(226,214,255,.62)');
      glow.addColorStop(0.35, 'rgba(178,150,255,.24)');
      glow.addColorStop(1, 'rgba(178,150,255,0)');
      c.globalAlpha = flash;
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      strokeBolt(c, L.path, Math.min(1, flash * 1.5));
      // Its light runs down the water.
      const run = c.createLinearGradient(0, sea, 0, h);
      run.addColorStop(0, 'rgba(240,232,255,.75)');
      run.addColorStop(1, 'rgba(240,232,255,0)');
      c.globalAlpha = flash * 0.8;
      c.fillStyle = run;
      for (let i = 0; i < 9; i++) {
        const y = sea + 3 + (i * (h - sea)) / 10,
          span = 8 + i * 5 + Math.sin(t * 9 + i * 2) * 6;
        c.fillRect(
          L.boltX - span / 2 + Math.sin(i * 3 + t * 6) * 4,
          y,
          span,
          2,
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const span = w * (0.13 + (i % 2) * 0.06),
        x = ((i * 0.31 * w - t * (9 + i * 3)) % (w * 1.3)) + w * 0.28,
        at = x < -span ? x + w * 1.3 : x,
        lean = sea * 0.17,
        g = c.createLinearGradient(0, sea * 0.16, 0, sea);
      g.addColorStop(0, 'rgba(196,184,246,.26)');
      g.addColorStop(1, 'rgba(196,184,246,0)');
      c.globalAlpha = wet * 0.55;
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(at, sea * 0.14);
      c.lineTo(at + span, sea * 0.14);
      c.lineTo(at + span - lean, sea);
      c.lineTo(at - lean * 1.25, sea);
      c.fill();
    }
    L.deck.forEach((row, front) => {
      const g = c.createLinearGradient(0, 0, 0, sea * (front ? 0.24 : 0.3));
      if (front) {
        g.addColorStop(0, '#10062a');
        g.addColorStop(0.6, flash ? '#4a3590' : '#25104d');
        g.addColorStop(1, flash ? '#a48be8' : '#4c2374');
      } else {
        g.addColorStop(0, '#1d0c40');
        g.addColorStop(0.65, flash ? '#6d55b8' : '#41206d');
        g.addColorStop(1, flash ? '#c3b0f7' : '#7b3a8d');
      }
      c.globalAlpha = Math.min(1, wet * 1.15) * (front ? 0.96 : 0.84);
      c.fillStyle = g;
      c.beginPath();
      c.rect(0, 0, w, sea * 0.035);
      for (const k of row) {
        k.x -= k.v * dt;
        if (k.x < -190) k.x += w + 380;
        for (const [dx, dy, radius] of k.e) {
          c.moveTo(k.x + dx + radius, k.y + dy);
          c.arc(k.x + dx, k.y + dy, radius, 0, TAU);
        }
      }
      c.fill();
    });
    const mist = c.createLinearGradient(0, sea - 46, 0, sea + 34);
    mist.addColorStop(0, 'rgba(214,196,255,0)');
    mist.addColorStop(0.58, 'rgba(214,196,255,.34)');
    mist.addColorStop(1, 'rgba(214,196,255,0)');
    c.globalAlpha = wet;
    c.fillStyle = mist;
    c.fillRect(0, sea - 46, w, 80);
  }
  function rainfall(c, t, wet, dt) {
    const { w, h, sea } = L;
    const wind = 0.2 + Math.sin(t * 0.37) * 0.07 + Math.sin(t * 1.4) * 0.035;
    for (const k of L.ripples) k.t += dt * k.v;
    L.ripples = L.ripples.filter((k) => k.t < 1);
    L.rain.forEach((layer, depth) => {
      const dx = -wind * layer.len,
        shown = Math.round(layer.drops.length * Math.min(1, wet * 1.05));
      c.globalAlpha = 1;
      c.lineWidth = layer.width;
      c.strokeStyle = TAPER(c, dx, layer.len, '222,233,255', layer.a);
      for (let i = 0; i < shown; i++) {
        const d = layer.drops[i];
        d.y += layer.v * dt;
        d.x -= wind * layer.v * dt;
        if (d.y > d.end) {
          if (depth && d.end < h && d.x > -10 && d.x < w + 10)
            L.ripples.push({
              x: d.x,
              y: d.end,
              t: 0,
              v: 1.5 + r() * 0.5,
              s: 0.35 + ((d.end - sea) / (h - sea)) * 1.05,
              c: depth === 2 || r() < 0.3,
            });
          d.y = -layer.len - r() * 90;
          d.x = r() * w * 1.35;
          d.end =
            sea + (h - sea) * (layer.from + r() * (layer.to - layer.from));
        }
        c.save();
        c.translate(d.x, d.y);
        c.beginPath();
        c.moveTo(-dx, -layer.len);
        c.lineTo(0, 0);
        c.stroke();
        c.restore();
      }
    });
    c.strokeStyle = '#dff3ff';
    for (const k of L.ripples) {
      c.globalAlpha = (1 - k.t) * 0.62;
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(k.x, k.y, 2 + k.t * 21 * k.s, 0.8 + k.t * 5.2 * k.s, 0, 0, TAU);
      c.stroke();
      if (k.c && k.t < 0.42) {
        const up = Math.sin((k.t / 0.42) * Math.PI) * 9 * k.s;
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(k.x - 2, k.y);
        c.lineTo(k.x - 5 * k.s - 2, k.y - up);
        c.moveTo(k.x, k.y);
        c.lineTo(k.x, k.y - up * 1.5);
        c.moveTo(k.x + 2, k.y);
        c.lineTo(k.x + 5 * k.s + 2, k.y - up);
        c.stroke();
      }
    }
  }
  return L;
}

// One-off effects drawn over the page: fireworks for a win, a storm for a loss, a splash for a delete, a swirl for undo.
export function makeFx() {
  const r = Math.random,
    TAU = Math.PI * 2,
    F = { p: [], q: [], rings: [], text: [], storm: null },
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
      const dense = Math.min(1.4, Math.max(0.45, (w * h) / 1300000));
      F.storm = {
        t: 0,
        for: 2.7,
        bolt: forkedBolt(w * (0.25 + r() * 0.5), -10, h * 0.52),
        layers: [
          { n: 130, len: 20, v: 620, width: 0.9, a: 0.34 },
          { n: 80, len: 48, v: 1050, width: 1.5, a: 0.5 },
          { n: 26, len: 104, v: 1700, width: 2.5, a: 0.48 },
        ].map((layer) => ({
          ...layer,
          drops: Array.from({ length: Math.round(layer.n * dense) }, () => ({
            x: r() * w * 1.3,
            y: -r() * h * 1.1,
          })),
        })),
        beads: Array.from({ length: Math.round(26 * dense) }, () => ({
          x: r() * w,
          y: r() * h * 0.86,
          r: 2.6 + r() * r() * 9,
          in: 0.15 + r() * 0.9,
          go: 0.9 + r() * 1.1,
          v: 0,
          from: 0,
        })),
        puffs: Array.from({ length: Math.ceil(w / 62) + 2 }, (_, i) => [
          i * 62 - 40 + r() * 20,
          r() * 26,
          44 + r() * 34,
        ]),
      };
    }
    if (kind === 'tap') {
      F.rings.push({ x, y, r: 3, d: 0, l: 0.62, thin: 1 });
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.1 + r() * 0.8),
          v = 46 + r() * 74;
        F.p.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          l: 0.34 + r() * 0.16,
          m: 0.5,
          c: r() < 0.5 ? '#8fe9ee' : '#fff4ee',
          g: 260,
          s: 1.6,
        });
      }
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
    if (kind === 'milestone') {
      const s = Math.min(1, w / 900);
      for (let i = 0; i < 13; i++)
        F.q.push({
          d: i * 0.19,
          f: () => boom(w * (0.1 + r() * 0.8), h * (0.12 + r() * 0.42)),
        });
      for (let i = 0; i < 90 * s + 30; i++)
        F.p.push({
          x: r() * w,
          y: -20 - r() * h * 0.5,
          vx: r() * 60 - 30,
          vy: 90 + r() * 120,
          l: 3.6 + r(),
          m: 4,
          c: COL[i % 5],
          g: 26,
          s: 2.2 + r() * 2.4,
        });
      F.text.push({
        x: w / 2,
        y: h * 0.42,
        t: label,
        l: 3.2,
        up: true,
        c: '#ffe27a',
        size: Math.min(150, w * 0.2),
      });
      return;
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
    F.p.length || F.q.length || F.rings.length || F.text.length || F.storm;
  F.step = (c, dt, w, h) => {
    c.clearRect(0, 0, w, h);
    F.q = F.q.filter((q) => (q.d -= dt) > 0 || (q.f(), false));
    if (F.storm) drawStorm(c, dt, w, h);
    F.rings = F.rings.filter((g) => {
      if ((g.d -= dt) > 0) return true;
      g.l -= dt * 1.2;
      g.r += (g.thin ? 86 : 150) * dt;
      if (g.l <= 0) return false;
      c.globalAlpha = g.l;
      c.strokeStyle = '#d7fbff';
      c.lineWidth = g.thin ? 1.4 : 3;
      c.beginPath();
      c.ellipse(g.x, g.y, g.r, g.r * 0.32, 0, 0, TAU);
      c.stroke();
      return true;
    });
    F.p = F.p.filter((p) => {
      p.l -= dt;
      if (p.l <= 0 || p.y > h + 30) return false;
      p.vy += p.g * dt;
      p.vx *= 1 - 0.9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, (p.l / p.m) * 1.5);
      c.fillStyle = p.c;
      c.beginPath();
      c.arc(p.x, p.y, p.s, 0, TAU);
      c.fill();
      return true;
    });
    F.text = F.text.filter((t) => {
      t.l -= dt;
      if (t.l <= 0) return false;
      t.y += (t.size ? -7 : t.up ? -46 : 30) * dt;
      c.globalAlpha = Math.min(1, t.l * 1.5);
      const grow = t.size ? Math.min(1, (3.2 - t.l) / 0.3) : 1;
      c.font = `800 ${Math.round((t.size || 44) * (0.6 + 0.4 * grow))}px Archivo, 'Helvetica Neue', Arial, sans-serif`;
      c.textAlign = 'center';
      c.lineWidth = t.size ? 18 : 8;
      c.strokeStyle = '#1b0a38';
      c.lineJoin = 'round';
      c.strokeText(t.t, t.x, t.y);
      c.fillStyle = t.c;
      c.fillText(t.t, t.x, t.y);
      return true;
    });
    c.globalAlpha = 1;
  };
  function drawStorm(c, dt, w, h) {
    const s = F.storm;
    s.t += dt;
    if (s.t > s.for) {
      F.storm = null;
      return;
    }
    // Rolls in quickly, holds, then clears.
    const k = Math.min(1, s.t / 0.3, (s.for - s.t) / 0.8);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(12,4,32,.82)');
    shade.addColorStop(0.45, 'rgba(18,7,46,.5)');
    shade.addColorStop(1, 'rgba(24,12,64,.34)');
    c.globalAlpha = k;
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    const flash = s.t > 0.28 && s.t < 0.86 ? 1 - (s.t - 0.28) / 0.58 : 0;
    if (flash) {
      const [x] = s.bolt[0][0];
      const glow = c.createRadialGradient(x, 0, 10, x, 0, h * 0.95);
      glow.addColorStop(0, 'rgba(226,214,255,.5)');
      glow.addColorStop(1, 'rgba(178,150,255,0)');
      c.globalAlpha = flash;
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      strokeBolt(c, s.bolt, Math.min(1, flash * 1.5));
    }
    const cloud = c.createLinearGradient(0, 0, 0, 92);
    cloud.addColorStop(0, '#10062a');
    cloud.addColorStop(1, flash ? '#9c84e2' : '#4c2374');
    c.globalAlpha = k * 0.94;
    c.fillStyle = cloud;
    c.beginPath();
    for (const [x, y, radius] of s.puffs) {
      const at = x - s.t * 16;
      const top = y - 46 - (1 - k) * 70;
      c.moveTo(at + radius, top);
      c.arc(at, top, radius, 0, TAU);
    }
    c.fill();
    const wind = 0.2 + Math.sin(s.t * 2.2) * 0.06;
    for (const layer of s.layers) {
      const dx = -wind * layer.len;
      c.globalAlpha = k;
      c.lineWidth = layer.width;
      c.strokeStyle = TAPER(c, dx, layer.len, '222,233,255', layer.a);
      for (const d of layer.drops) {
        d.y += layer.v * dt;
        d.x -= wind * layer.v * dt;
        if (d.y > h + layer.len) {
          d.y = -layer.len - r() * 120;
          d.x = r() * w * 1.3;
        }
        c.save();
        c.translate(d.x, d.y);
        c.beginPath();
        c.moveTo(-dx, -layer.len);
        c.lineTo(0, 0);
        c.stroke();
        c.restore();
      }
    }
    // Drops on the glass: they land, swell, then run.
    for (const b of s.beads) {
      if (s.t < b.in) continue;
      const grow = Math.min(1, (s.t - b.in) / 0.12);
      const size = b.r * grow;
      if (s.t > b.go && b.r > 4.5) {
        if (!b.from) b.from = b.y;
        b.v = Math.min(420, b.v + 620 * dt);
        b.y += b.v * dt;
        const trail = c.createLinearGradient(0, b.from, 0, b.y);
        trail.addColorStop(0, 'rgba(225,236,255,0)');
        trail.addColorStop(1, 'rgba(225,236,255,.34)');
        c.globalAlpha = k;
        c.fillStyle = trail;
        c.fillRect(b.x - size * 0.34, b.from, size * 0.68, b.y - b.from);
      }
      c.globalAlpha = k;
      const body = c.createLinearGradient(0, b.y - size, 0, b.y + size);
      body.addColorStop(0, 'rgba(20,8,48,.42)');
      body.addColorStop(0.55, 'rgba(160,178,235,.28)');
      body.addColorStop(1, 'rgba(235,243,255,.72)');
      c.fillStyle = body;
      c.beginPath();
      c.ellipse(b.x, b.y, size * 0.86, size, 0, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)';
      c.beginPath();
      c.arc(b.x - size * 0.3, b.y - size * 0.4, size * 0.17, 0, TAU);
      c.fill();
    }
  }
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
    milestone: () => {
      [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) =>
        tone(f, f, i * 0.11, 0.9, 0.13, 'triangle'),
      );
      [1047, 1319, 1568].forEach((f) => tone(f, f, 0.9, 1.5, 0.08, 'triangle'));
      for (let i = 0; i < 9; i++)
        hiss('bandpass', 1900, 280, 0.2 + i * 0.22, 0.55, 0.2);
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
    bell: () => {
      [659, 523, 587, 392].forEach((f, i) => {
        tone(f, f, i * 0.42, 1.6, 0.1);
        tone(f * 2.76, f * 2.76, i * 0.42, 0.5, 0.02);
      });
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
