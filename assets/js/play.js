// Crazy Build — a tiny playable level of Sharpen It! drawn on a canvas (no engine, no download).
// Drag pencils into the sharpener of their color; wheeled pencils can't be grabbed:
// push the joystick to tilt the pencil case and they roll.
// Usage: CrazyPlay.mount(containerEl, "en" | "fr", appStoreUrl?)  → returns false if the browser can't run it.
(function () {
  "use strict";

  var TXT = {
    en: { title: "Try it!", pencils: "Pencils", hintDrag: "Slide each pencil into the sharpener of its color",
          hintWheels: "Wheels can't be grabbed: push the stick!", win: "Nicely sharpened!",
          winSub: "300 levels are waiting in the full game.", store: "Get it on the App Store", again: "Play again", reset: "Restart" },
    fr: { title: "Essaie !", pencils: "Crayons", hintDrag: "Glisse chaque crayon dans le taille-crayon de sa couleur",
          hintWheels: "Les roulettes ne s'attrapent pas : pousse le manche !", win: "Bien taillé !",
          winSub: "300 niveaux t'attendent dans le jeu complet.", store: "Télécharger sur l'App Store", again: "Rejouer", reset: "Recommencer" }
  };

  var COLORS = {
    red: "#F2332E", blue: "#1E7BFF", yellow: "#FFC400", green: "#2FCB3F",
    purple: "#9B4DFF", orange: "#FF8A00", pink: "#FF4FA3"
  };

  // 5 × 6 pencil case. x,y = top-left cell; o = h|v; l = length; t = tip (+1 right/down, -1 left/up).
  var LEVEL = {
    w: 5, h: 6,
    pencils: [
      { c: "red",    o: "h", l: 3, x: 0, y: 1, t: 1 },
      { c: "blue",   o: "v", l: 2, x: 0, y: 3, t: -1, wheels: true },
      { c: "pink",   o: "h", l: 2, x: 2, y: 3, t: -1 },
      { c: "yellow", o: "h", l: 2, x: 1, y: 5, t: 1, wheels: true },
      { c: "green",  o: "v", l: 3, x: 4, y: 3, t: -1 }
    ],
    gates: [
      { side: "right", i: 1, c: "red" },
      { side: "top", i: 0, c: "blue" },
      { side: "left", i: 3, c: "pink" },
      { side: "right", i: 5, c: "yellow" },
      { side: "top", i: 4, c: "green" }
    ]
  };

  /* ---------- small helpers ---------- */
  function hex(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgb(a, k) { return "rgba(" + a[0] + "," + a[1] + "," + a[2] + "," + (k == null ? 1 : k) + ")"; }
  function mix(c, to, k) { var a = hex(c), b = hex(to); return rgb([0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * k); })); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOutBack(t) { var s = 1.7; t -= 1; return t * t * ((s + 1) * t + s) + 1; }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------- sound (generated, no files) ---------- */
  var audio = null;
  function ac() {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = false; } }
    if (audio && audio.state === "suspended") audio.resume();
    return audio || null;
  }
  function tone(f, d, type, vol, slide, delay) {
    var a = ac(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, vol, freq, delay) {
    var a = ac(); if (!a) return;
    var t = a.currentTime + (delay || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = freq || 2400; f.Q.value = 0.9; g.gain.value = vol || 0.25;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  }
  var SFX = {
    click: function () { tone(520, 0.05, "triangle", 0.12); },
    tonk: function () { tone(180, 0.12, "square", 0.08, 120); },
    sharpen: function () {
      for (var i = 0; i < 5; i++) noise(0.07, 0.22, 1800 + i * 300, i * 0.07);
      tone(1320, 0.35, "sine", 0.14, null, 0.4); tone(1980, 0.3, "sine", 0.06, null, 0.42);
    },
    boing: function () { tone(220, 0.28, "sine", 0.2, 520); },
    roll: function () { noise(0.3, 0.08, 500); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.25, "triangle", 0.16, null, i * 0.11); }); }
  };
  function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

  /* ---------- the game ---------- */
  function mount(host, lang, storeUrl) {
    var cv = document.createElement("canvas");
    var ctx = cv.getContext && cv.getContext("2d");
    if (!ctx) return false;
    var S = TXT[lang] || TXT.en;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    cv.className = "play-canvas";
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", S.title + " " + S.hintDrag);
    host.appendChild(cv);

    // Win card (DOM, so text is crisp and buttons are real buttons).
    var win = document.createElement("div");
    win.className = "play-win";
    win.innerHTML = '<div class="play-win-card"><p class="play-win-title"></p><p class="play-win-sub"></p><div class="play-win-btns"><a class="btn green play-store" target="_blank" rel="noopener"></a><button type="button" class="btn white play-again"></button></div></div>';
    win.querySelector(".play-win-title").textContent = S.win;
    win.querySelector(".play-win-sub").textContent = S.winSub;
    var againBtn = win.querySelector(".play-again"); againBtn.textContent = S.again;
    var storeBtn = win.querySelector(".play-store");
    if (storeUrl) { storeBtn.href = storeUrl; storeBtn.textContent = S.store; }
    else { storeBtn.remove(); againBtn.className = "btn green play-again"; }
    host.appendChild(win);

    var W = 0, H = 0, dpr = 1, cell = 40, bx = 0, by = 0;  // board inner rect origin
    var frame = 0.42;                                       // frame thickness in cells
    var stick = { x: 0, y: 0, r: 40, kx: 0, ky: 0, held: false, fired: false, lit: null, pulse: 0 };
    var pencils, done, busy, held, lean, parts, shake, tilted, startT, wonAt, gateFx, hintT;

    function reset() {
      pencils = LEVEL.pencils.map(function (p, k) {
        return { id: k, c: p.c, o: p.o, l: p.l, x: p.x, y: p.y, fx: p.x, fy: p.y, t: p.t, wheels: !!p.wheels,
                 alive: true, out: 0, anim: null, lift: 0, bump: 0, shake: 0 };
      });
      done = 0; busy = false; held = null; lean = { x: 0, y: 0, k: 0 }; parts = []; shake = 0;
      tilted = false; wonAt = 0; gateFx = {}; hintT = 0; startT = now();
      win.classList.remove("on");
    }
    againBtn.addEventListener("click", function () { SFX.click(); reset(); });

    function now() { return performance.now() / 1000; }
    function pw(p) { return p.o === "h" ? p.l : 1; }
    function ph(p) { return p.o === "v" ? p.l : 1; }

    /* ----- layout ----- */
    function layout() {
      var r = host.getBoundingClientRect();
      W = r.width; H = r.height; if (!W || !H) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      var span = LEVEL.w + 2 * (frame + 0.42);
      cell = Math.min(W * 0.94 / span, H * 0.52 / (LEVEL.h + 2 * (frame + 0.42)));
      bx = (W - LEVEL.w * cell) / 2;
      by = H * 0.17 + (frame + 0.5) * cell;
      stick.r = Math.min(W * 0.15, H * 0.075);
      stick.x = W / 2;
      stick.y = by + LEVEL.h * cell + (frame + 0.5) * cell + stick.r * 1.45;
    }

    /* ----- rules ----- */
    function gateAt(side, i) {
      for (var k = 0; k < LEVEL.gates.length; k++) { var g = LEVEL.gates[k]; if (g.side === side && g.i === i) return g; }
      return null;
    }
    function exitSide(p) { return p.o === "h" ? (p.t > 0 ? "right" : "left") : (p.t > 0 ? "bottom" : "top"); }
    function laneGate(p, line) {
      var g = gateAt(exitSide(p), line);
      return g && g.c === p.c ? g : null;
    }
    function occupied(cx, cy, self) {
      for (var k = 0; k < pencils.length; k++) {
        var q = pencils[k]; if (q === self || !q.alive || q.out) continue;
        if (cx >= q.x && cx < q.x + pw(q) && cy >= q.y && cy < q.y + ph(q)) return true;
      }
      return false;
    }
    // Is the pencil rectangle at (fx, fy) free? Cells beyond the edge are only free in its own open lane.
    function free(p, fx, fy) {
      var e = 0.001, x0 = Math.floor(fx + e), x1 = Math.ceil(fx + pw(p) - e) - 1;
      var y0 = Math.floor(fy + e), y1 = Math.ceil(fy + ph(p) - e) - 1;
      for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
        var outside = cx < 0 || cy < 0 || cx >= LEVEL.w || cy >= LEVEL.h;
        if (outside) {
          var side = cx < 0 ? "left" : cx >= LEVEL.w ? "right" : cy < 0 ? "top" : "bottom";
          if (side !== exitSide(p)) return false;
          var line = p.o === "h" ? cy : cx;
          if (y0 !== y1 && p.o === "h") return false;
          if (x0 !== x1 && p.o === "v") return false;
          if (!laneGate(p, line)) return false;
        } else if (occupied(cx, cy, p)) return false;
      }
      return true;
    }
    function outAmount(p) {
      switch (exitSide(p)) {
        case "right": return p.fx + pw(p) - LEVEL.w;
        case "left": return -p.fx;
        case "bottom": return p.fy + ph(p) - LEVEL.h;
        default: return -p.fy;
      }
    }

    /* ----- dragging ----- */
    var grab = null;   // { p, ox, oy, sx, sy, push }
    function toCell(px, py) { return { x: (px - bx) / cell, y: (py - by) / cell }; }
    function pencilAt(cx, cy) {
      for (var k = pencils.length - 1; k >= 0; k--) {
        var p = pencils[k]; if (!p.alive || p.anim) continue;
        if (cx >= p.fx - 0.12 && cx < p.fx + pw(p) + 0.12 && cy >= p.fy - 0.12 && cy < p.fy + ph(p) + 0.12) return p;
      }
      return null;
    }
    function moveAxis(p, axis, delta) {
      var step = 0.06, n = Math.ceil(Math.abs(delta) / step), s = delta / (n || 1);
      for (var i = 0; i < n; i++) {
        var nx = axis === "x" ? p.fx + s : p.fx, ny = axis === "y" ? p.fy + s : p.fy;
        if (free(p, nx, ny)) { p.fx = nx; p.fy = ny; continue; }
        // corner assist: slide gently onto the grid line so the pencil can enter a gap
        var other = axis === "x" ? "fy" : "fx", r = Math.round(p[other]), d = r - p[other];
        if (Math.abs(d) > 0.001 && Math.abs(d) < 0.45) {
          var nudge = Math.sign(d) * Math.min(Math.abs(d), Math.abs(s) * 1.2);
          var tx = other === "fx" ? p.fx + nudge : p.fx, ty = other === "fy" ? p.fy + nudge : p.fy;
          if (free(p, tx, ty)) { p.fx = tx; p.fy = ty; i--; n = Math.min(n + 1, 80); continue; }
        }
        break;
      }
    }
    function dragTo(px, py) {
      var p = grab.p, c = toCell(px, py);
      var tx = c.x - grab.ox, ty = c.y - grab.oy;
      var bx0 = p.fx, by0 = p.fy;
      // move along the bigger difference first: feels like the pencil follows the finger
      if (Math.abs(tx - p.fx) > Math.abs(ty - p.fy)) { moveAxis(p, "x", tx - p.fx); moveAxis(p, "y", ty - p.fy); }
      else { moveAxis(p, "y", ty - p.fy); moveAxis(p, "x", tx - p.fx); }
      var side = exitSide(p), dir = side === "right" || side === "bottom" ? 1 : -1;
      grab.push += ((p.o === "h" ? p.fx - bx0 : p.fy - by0) * dir);
      grab.push = Math.max(grab.push, -0.5);
      if (outAmount(p) > 0.45) { var q = p; endGrab(true); sharpen(q); }
    }
    function endGrab(silent) {
      if (!grab) return;
      var p = grab.p, pushed = grab.push; grab = null; held = null; p.lift = 0;
      if (silent) return;
      // Pushed toward its open sharpener with a clear path? It zips in by itself.
      var line = p.o === "h" ? Math.round(p.fy) : Math.round(p.fx);
      var aligned = Math.abs((p.o === "h" ? p.fy : p.fx) - line) < 0.2;
      if (pushed > 0.5 && aligned && laneGate(p, line)) {
        var save = { x: p.fx, y: p.fy };
        if (p.o === "h") p.fy = line; else p.fx = line;
        var side = exitSide(p), dx = side === "right" ? 1 : side === "left" ? -1 : 0, dy = side === "bottom" ? 1 : side === "top" ? -1 : 0;
        var ok = true, guard = 0;
        while (outAmount(p) < 0.5 && guard++ < 40) {
          var nx = p.fx + dx * 0.1, ny = p.fy + dy * 0.1;
          if (!free(p, nx, ny)) { ok = false; break; }
          p.fx = nx; p.fy = ny;
        }
        p.fx = save.x; p.fy = save.y;
        if (ok) { if (p.o === "h") p.fy = line; else p.fx = line; sharpen(p); return; }
      }
      // snap to the nearest cells (always free: they are inside what the pencil already covers)
      var sx = Math.round(p.fx), sy = Math.round(p.fy);
      if (!free(p, sx, sy)) { sx = p.x; sy = p.y; }
      var moved = sx !== p.x || sy !== p.y;
      p.anim = { kind: "snap", t0: now(), d: 0.09, fx0: p.fx, fy0: p.fy, fx1: sx, fy1: sy };
      p.x = sx; p.y = sy;
      SFX.click(); buzz(moved ? 8 : 4);
    }

    /* ----- sharpening ----- */
    function sharpen(p) {
      var side = exitSide(p);
      var dx = side === "right" ? 1 : side === "left" ? -1 : 0, dy = side === "bottom" ? 1 : side === "top" ? -1 : 0;
      p.out = 1; busy = true;
      p.anim = { kind: "swallow", t0: now(), d: 0.42, fx0: p.fx, fy0: p.fy, dx: dx, dy: dy, len: p.l + 0.6 - Math.max(0, outAmount(p)) };
      var line = p.o === "h" ? p.y : p.x;
      if (p.o === "h") line = Math.round(p.fy); else line = Math.round(p.fx);
      gateFx[side + line] = now();
      SFX.sharpen(); buzz([20, 40, 20, 40, 60]);
    }
    function gateMouth(side, i) {
      var x, y;
      if (side === "left") { x = bx; y = by + (i + 0.5) * cell; }
      else if (side === "right") { x = bx + LEVEL.w * cell; y = by + (i + 0.5) * cell; }
      else if (side === "top") { x = bx + (i + 0.5) * cell; y = by; }
      else { x = bx + (i + 0.5) * cell; y = by + LEVEL.h * cell; }
      return { x: x, y: y };
    }
    function spray(p, side, line) {
      var m = gateMouth(side, line), base = COLORS[p.c];
      var ox = side === "right" ? 1 : side === "left" ? -1 : 0, oy = side === "bottom" ? 1 : side === "top" ? -1 : 0;
      for (var i = 0; i < 26; i++) {
        var a = Math.atan2(oy, ox) + (Math.random() - 0.5) * 2.2, v = cell * (2 + Math.random() * 4);
        parts.push({ x: m.x + ox * cell * 0.4, y: m.y + oy * cell * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * 2,
                     life: 0.6 + Math.random() * 0.5, age: 0, s: cell * (0.07 + Math.random() * 0.09),
                     col: Math.random() < 0.3 ? mix(base, "#ffffff", 0.45) : base, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, curl: true });
      }
    }

    /* ----- tilting (wheels) ----- */
    function tilt(dir) {
      if (busy || grab || wonAt) { stick.shake = now(); SFX.tonk(); return; }
      var dx = dir === "right" ? 1 : dir === "left" ? -1 : 0, dy = dir === "down" ? 1 : dir === "up" ? -1 : 0;
      var side = dir === "down" ? "bottom" : dir === "up" ? "top" : dir;
      var wheels = pencils.filter(function (p) { return p.alive && !p.out && p.wheels; });
      wheels.sort(function (a, b) { return (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy); });
      tilted = true; lean = { x: dx, y: dy, t0: now() };
      SFX.boing(); buzz(25);
      var anyMove = false, longest = 0;
      wheels.forEach(function (p) {
        var sx = p.x, sy = p.y, exits = false;
        for (;;) {
          var nx = p.x + dx, ny = p.y + dy;
          var inside = nx >= 0 && ny >= 0 && nx + pw(p) <= LEVEL.w && ny + ph(p) <= LEVEL.h;
          if (inside) {
            var blocked = false;
            for (var yy = ny; yy < ny + ph(p) && !blocked; yy++) for (var xx = nx; xx < nx + pw(p); xx++) if (occupied(xx, yy, p)) { blocked = true; break; }
            if (blocked) break;
            p.x = nx; p.y = ny; continue;
          }
          if (side === exitSide(p) && laneGate(p, p.o === "h" ? p.y : p.x)) exits = true;
          break;
        }
        var dist = Math.abs(p.x - sx) + Math.abs(p.y - sy);
        if (dist || exits) anyMove = true;
        var d = dist ? 0.16 + 0.075 * dist : 0;
        longest = Math.max(longest, d + (exits ? 0.45 : 0));
        p.anim = { kind: "roll", t0: now(), d: Math.max(d, 0.001), fx0: sx, fy0: sy, fx1: p.x, fy1: p.y, exits: exits, dx: dx, dy: dy };
        if (exits) p.out = 1;
      });
      if (anyMove) { busy = true; SFX.roll(); }
      else wheels.forEach(function (p) { p.shake = now(); });
      lean.d = Math.max(0.35, longest + 0.1);
    }

    /* ----- input ----- */
    function point(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
    }
    function onStick(pt) { return Math.hypot(pt.x - stick.x, pt.y - stick.y) < stick.r * 1.25; }
    function hitsSomething(pt) {
      if (onStick(pt)) return true;
      var c = toCell(pt.x, pt.y);
      return c.x > -0.5 && c.y > -0.5 && c.x < LEVEL.w + 0.5 && c.y < LEVEL.h + 0.5;
    }
    var pointerId = null;
    cv.addEventListener("pointerdown", function (e) {
      if (pointerId !== null || wonAt) return;
      var pt = point(e); ac();
      if (onStick(pt)) {
        pointerId = e.pointerId; cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
        stick.held = true; stick.fired = false; stick.ax = pt.x; stick.ay = pt.y; stick.kx = 0; stick.ky = 0; stick.lit = null;
        return;
      }
      if (busy) return;
      var c = toCell(pt.x, pt.y), p = pencilAt(c.x, c.y);
      if (!p) return;
      e.preventDefault();
      if (p.wheels) { p.shake = now(); SFX.tonk(); buzz(10); hintT = now(); return; }
      pointerId = e.pointerId; cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      grab = { p: p, ox: c.x - p.fx, oy: c.y - p.fy, push: 0 }; held = p; p.lift = now();
      pencils.splice(pencils.indexOf(p), 1); pencils.push(p);   // draw on top
    });
    cv.addEventListener("pointermove", function (e) {
      if (e.pointerId !== pointerId) return;
      var pt = point(e);
      if (stick.held) {
        var dx = pt.x - stick.ax, dy = pt.y - stick.ay, len = Math.hypot(dx, dy), max = stick.r * 0.55;
        if (len > max) { dx *= max / len; dy *= max / len; }
        stick.kx = dx; stick.ky = dy;
        var ax = Math.abs(dx), ay = Math.abs(dy), dir = null;
        if (Math.max(ax, ay) > max * 0.2 && Math.max(ax, ay) > 1.35 * Math.min(ax, ay))
          dir = ax > ay ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
        stick.lit = dir;
        if (!stick.fired && dir && Math.max(ax, ay) > max * 0.45) { stick.fired = true; tilt(dir); }
        return;
      }
      if (grab) dragTo(pt.x, pt.y);
    });
    function up(e) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      if (stick.held) { stick.held = false; stick.lit = null; stick.release = now(); return; }
      if (grab) endGrab(false);
    }
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    // On phones: block page scrolling only when the finger lands on the game itself.
    cv.addEventListener("touchstart", function (e) {
      var t = e.touches[0]; if (!t) return;
      if (hitsSomething(point(t))) e.preventDefault();
    }, { passive: false });

    /* ----- drawing ----- */
    function drawWood() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#C98447"); g.addColorStop(1, "#A8652F");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.08; ctx.fillStyle = "#3b1d06";
      var lane = W / 4;
      for (var i = 1; i < 4; i++) ctx.fillRect(i * lane - 1, 0, 2, H);
      for (var j = 0; j < 14; j++) {
        var x = (j * 97) % W, y = (j * 173) % H;
        ctx.beginPath(); ctx.ellipse(x, y, lane * 0.3, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      var v = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.3, W / 2, H * 0.45, H * 0.75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(40,15,0,.45)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    function drawCase() {
      var f = frame * cell, x = bx - f, y = by - f, w = LEVEL.w * cell + 2 * f, h = LEVEL.h * cell + 2 * f;
      ctx.fillStyle = "rgba(30,10,0,.35)"; rr(ctx, x + cell * 0.08, y + cell * 0.22, w, h, f * 1.3); ctx.fill();
      ctx.fillStyle = "#1F4269"; rr(ctx, x, y + cell * 0.1, w, h, f * 1.3); ctx.fill();
      var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#4B7DB4"); g.addColorStop(1, "#33639A");
      ctx.fillStyle = g; rr(ctx, x, y, w, h, f * 1.3); ctx.fill();
      // orange stitching
      ctx.save(); ctx.strokeStyle = "#F59A2E"; ctx.lineWidth = Math.max(1.5, cell * 0.045); ctx.setLineDash([cell * 0.13, cell * 0.09]);
      rr(ctx, x + f * 0.45, y + f * 0.45, w - f * 0.9, h - f * 0.9, f * 0.8); ctx.stroke(); ctx.restore();
      // inside
      ctx.fillStyle = "#22396A"; rr(ctx, bx, by, LEVEL.w * cell, LEVEL.h * cell, cell * 0.12); ctx.fill();
      for (var cy = 0; cy < LEVEL.h; cy++) for (var cx = 0; cx < LEVEL.w; cx++) {
        ctx.fillStyle = "#1B2F55"; rr(ctx, bx + cx * cell + 2, by + cy * cell + 2, cell - 4, cell - 4, cell * 0.14); ctx.fill();
        ctx.fillStyle = "#264377"; rr(ctx, bx + cx * cell + 3.5, by + cy * cell + 4.5, cell - 6, cell - 7, cell * 0.12); ctx.fill();
      }
      var s = ctx.createLinearGradient(0, by, 0, by + cell * 0.5); s.addColorStop(0, "rgba(0,0,0,.35)"); s.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = s; ctx.fillRect(bx, by, LEVEL.w * cell, cell * 0.5);
    }
    function drawGate(g, tnow) {
      var col = COLORS[g.c], m = gateMouth(g.side, g.i);
      var horiz = g.side === "left" || g.side === "right";
      var gw = horiz ? cell * 0.62 : cell * 0.9, gh = horiz ? cell * 0.9 : cell * 0.62;
      var ox = g.side === "right" ? gw / 2 - cell * 0.06 : g.side === "left" ? -gw / 2 + cell * 0.06 : 0;
      var oy = g.side === "bottom" ? gh / 2 - cell * 0.06 : g.side === "top" ? -gh / 2 + cell * 0.06 : 0;
      var cx = m.x + ox, cy = m.y + oy;
      var fx = gateFx[g.side + g.i], k = fx ? clamp(1 - (tnow - fx) / 0.85, 0, 1) : 0;
      var chew = fx ? clamp((tnow - fx - 0.42) / 0.55, 0, 1) : 1;
      var sq = chew < 1 ? 1 + Math.sin(chew * Math.PI * 4) * 0.06 * (1 - chew) : 1;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sq, 2 - sq);
      ctx.fillStyle = mix(col, "#000000", 0.42); rr(ctx, -gw / 2, -gh / 2 + cell * 0.08, gw, gh, cell * 0.18); ctx.fill();
      var gg = ctx.createLinearGradient(0, -gh / 2, 0, gh / 2); gg.addColorStop(0, mix(col, "#ffffff", 0.3)); gg.addColorStop(1, col);
      ctx.fillStyle = gg; rr(ctx, -gw / 2, -gh / 2, gw, gh, cell * 0.18); ctx.fill();
      ctx.strokeStyle = mix(col, "#000000", 0.5); ctx.lineWidth = Math.max(1.5, cell * 0.04); ctx.stroke();
      // hole
      var hw = horiz ? gw * 0.42 : gw * 0.55, hh = horiz ? gh * 0.55 : gh * 0.42;
      ctx.fillStyle = "#120b1d"; ctx.beginPath(); ctx.ellipse(0, 0, hw / 2, hh / 2, 0, 0, Math.PI * 2); ctx.fill();
      if (k > 0) {
        ctx.globalCompositeOperation = "lighter";
        var r = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 1.2);
        r.addColorStop(0, rgb([255, 255, 240], 0.9 * k)); r.addColorStop(0.3, rgb(hex(col), 0.75 * k)); r.addColorStop(1, rgb(hex(col), 0));
        ctx.fillStyle = r; ctx.beginPath(); ctx.arc(0, 0, cell * 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.restore();
    }
    function drawPencil(p, tnow) {
      var x = bx + p.fx * cell, y = by + p.fy * cell, w = pw(p) * cell, h = ph(p) * cell;
      var col = COLORS[p.c], dark = mix(col, "#000000", 0.35), light = mix(col, "#ffffff", 0.35);
      var lifted = p === held ? 1 : 0;
      var shk = p.shake ? Math.max(0, 1 - (tnow - p.shake) / 0.3) : 0;
      var sx = shk ? Math.sin(tnow * 70) * cell * 0.06 * shk : 0;
      ctx.save();
      ctx.translate(x + w / 2 + sx, y + h / 2);
      if (p.o === "v") ctx.rotate(Math.PI / 2);
      var L = (p.o === "h" ? w : h), T = cell;           // length / thickness in local (horizontal) space
      if (p.t < 0) ctx.scale(-1, 1);                      // tip always drawn to the +x side
      var sc = lifted ? 1.06 : 1;
      ctx.scale(sc, sc);
      var m = cell * 0.1, bodyH = T * 0.62, tipL = T * 0.62;
      var x0 = -L / 2 + m, x1 = L / 2 - m - tipL, top = -bodyH / 2;
      // shadow
      ctx.fillStyle = lifted ? "rgba(5,10,30,.38)" : "rgba(5,10,30,.3)";
      var so = lifted ? cell * 0.16 : cell * 0.07;
      rr(ctx, x0 + so * 0.4, top + so, (x1 - x0) + tipL * 0.6, bodyH, bodyH * 0.35); ctx.fill();
      // wheels
      if (p.wheels) {
        [x0 + (x1 - x0) * 0.2, x0 + (x1 - x0) * 0.8].forEach(function (wx) {
          [-1, 1].forEach(function (s) {
            ctx.fillStyle = "#15151c"; rr(ctx, wx - T * 0.17, s * bodyH * 0.5 - T * 0.14 + s * T * 0.04, T * 0.34, T * 0.28, T * 0.09); ctx.fill();
            ctx.fillStyle = "#c8cdd6"; ctx.beginPath(); ctx.arc(wx, s * bodyH * 0.5 + s * T * 0.04, T * 0.05, 0, Math.PI * 2); ctx.fill();
          });
        });
      }
      // glow when held
      if (lifted) {
        ctx.save(); ctx.shadowColor = "rgba(255,255,255,.95)"; ctx.shadowBlur = cell * 0.35;
        ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = cell * 0.07;
        ctx.beginPath(); ctx.moveTo(x1, top); ctx.lineTo(x1 + tipL, 0); ctx.lineTo(x1, -top);
        ctx.arcTo(x0, -top, x0, top, bodyH * 0.3); ctx.arcTo(x0, top, x1, top, bodyH * 0.3); ctx.closePath(); ctx.stroke(); ctx.restore();
      }
      // wood tip + lead
      ctx.fillStyle = "#F3D9A8"; ctx.beginPath(); ctx.moveTo(x1 - 1, top); ctx.lineTo(x1 + tipL, 0); ctx.lineTo(x1 - 1, -top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#D9B47A"; ctx.beginPath(); ctx.moveTo(x1 - 1, 0); ctx.lineTo(x1 + tipL, 0); ctx.lineTo(x1 - 1, -top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(col, "#000000", 0.15); ctx.beginPath();
      ctx.moveTo(x1 + tipL * 0.62, top * 0.38); ctx.lineTo(x1 + tipL, 0); ctx.lineTo(x1 + tipL * 0.62, -top * 0.38); ctx.closePath(); ctx.fill();
      // body: 3 facets
      ctx.fillStyle = dark; rr(ctx, x0, top, x1 - x0, bodyH, bodyH * 0.22); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(x0 + bodyH * 0.12, top + bodyH * 0.18, x1 - x0 - bodyH * 0.12, bodyH * 0.5);
      ctx.fillStyle = light; ctx.fillRect(x0 + bodyH * 0.12, top + bodyH * 0.06, x1 - x0 - bodyH * 0.12, bodyH * 0.2);
      ctx.fillStyle = "rgba(255,255,255,.75)"; rr(ctx, x0 + bodyH * 0.35, top + bodyH * 0.1, (x1 - x0) * 0.45, bodyH * 0.08, bodyH * 0.04); ctx.fill();
      // end cap
      ctx.fillStyle = mix(col, "#000000", 0.5); rr(ctx, x0, top, bodyH * 0.16, bodyH, bodyH * 0.08); ctx.fill();
      ctx.restore();
    }
    function drawStick(tnow) {
      var s = stick, r = s.r;
      var shk = s.shake ? Math.max(0, 1 - (tnow - s.shake) / 0.3) : 0, sx = shk ? Math.sin(tnow * 60) * 4 * shk : 0;
      ctx.save(); ctx.translate(s.x + sx, s.y);
      // well in the wood
      ctx.fillStyle = "rgba(40,15,0,.55)"; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.12, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#14237A"; ctx.beginPath(); ctx.arc(0, r * 0.06, r, 0, Math.PI * 2); ctx.fill();
      var g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, "#3C7BFF"); g.addColorStop(1, "#1C3FC9");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill();
      // arrows
      [["up", 0, -1], ["down", 0, 1], ["left", -1, 0], ["right", 1, 0]].forEach(function (a) {
        var on = s.lit === a[0];
        ctx.save(); ctx.translate(a[1] * r * 0.72, a[2] * r * 0.72); ctx.rotate(Math.atan2(a[2], a[1]));
        var z = on ? 1.25 : 1; ctx.scale(z, z);
        ctx.fillStyle = on ? "#5BD23A" : "#ffffff";
        ctx.beginPath(); ctx.moveTo(r * 0.14, 0); ctx.lineTo(-r * 0.08, -r * 0.13); ctx.lineTo(-r * 0.08, r * 0.13); ctx.closePath(); ctx.fill();
        ctx.restore();
      });
      // ball (springs back on release)
      var kx = s.kx, ky = s.ky;
      if (!s.held && s.release) {
        var k = clamp((tnow - s.release) / 0.25, 0, 1), b = 1 - easeOutBack(k);
        kx = s.kx * b; ky = s.ky * b; if (k >= 1) { s.kx = 0; s.ky = 0; s.release = 0; }
      }
      ctx.fillStyle = "#14237A"; ctx.beginPath(); ctx.arc(kx * 0.45, ky * 0.45, r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.arc(kx + r * 0.06, ky + r * 0.1, r * 0.4, 0, Math.PI * 2); ctx.fill();
      var bg = ctx.createRadialGradient(kx - r * 0.13, ky - r * 0.15, r * 0.05, kx, ky, r * 0.42);
      bg.addColorStop(0, "#FF8A80"); bg.addColorStop(0.45, "#FF3B3B"); bg.addColorStop(1, "#B5121B");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(kx, ky, r * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(kx - r * 0.13, ky - r * 0.18, r * 0.11, r * 0.06, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function text(str, x, y, size, fill, stroke, align) {
      ctx.font = size + "px 'Titan One', 'Arial Rounded MT Bold', sans-serif";
      ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = size * 0.22; ctx.strokeText(str, x, y + size * 0.06); ctx.strokeText(str, x, y); }
      ctx.fillStyle = fill; ctx.fillText(str, x, y);
    }
    function wrapText(str, x, y, size, maxW, fill) {
      ctx.font = size + "px 'Fredoka', 'Arial Rounded MT Bold', sans-serif";
      var words = str.split(" "), lines = [], cur = "";
      words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
      lines.push(cur);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = fill;
      lines.forEach(function (l, i) { ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.2); });
    }
    function drawHud() {
      var top = H * 0.065;
      text(S.title, W / 2, top, Math.round(W * 0.085), "#ffffff", "#14237A");
      // counter pill
      var str = S.pencils + " " + done + " / " + pencils.length, fs = Math.round(W * 0.042);
      ctx.font = fs + "px 'Titan One', sans-serif";
      var pwid = ctx.measureText(str).width + fs * 1.6, py = top + W * 0.085;
      ctx.fillStyle = "rgba(20,35,122,.75)"; rr(ctx, W / 2 - pwid / 2, py - fs * 0.85, pwid, fs * 1.7, fs); ctx.fill();
      text(str, W / 2, py, fs, "#ffffff");
    }
    function drawHints(tnow) {
      var wheelsLeft = pencils.some(function (p) { return p.alive && !p.out && p.wheels; });
      var dragLeft = pencils.some(function (p) { return p.alive && !p.out && !p.wheels; });
      var showWheels = (hintT && tnow - hintT < 3) || (!dragLeft && wheelsLeft) || (done >= 2 && !tilted && wheelsLeft);
      var msg = showWheels ? S.hintWheels : S.hintDrag;
      if (wonAt) return;
      wrapText(msg, W / 2, Math.min(stick.y + stick.r * 1.75, H * 0.9), Math.round(W * 0.042), W * 0.8, "rgba(255,246,227,.95)");
      // first-time pointer: pulsing ring on the red pencil, arrow toward its sharpener
      if (done === 0 && !held && tnow - startT > 0.6) {
        var red = pencils[0].c === "red" ? pencils[0] : pencils.filter(function (p) { return p.c === "red"; })[0];
        if (red && red.alive && !red.out) {
          var cx = bx + (red.fx + pw(red) / 2) * cell, cy = by + (red.fy + 0.5) * cell, k = (tnow * 1.2) % 1;
          ctx.strokeStyle = "rgba(255,255,255," + (1 - k) + ")"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, cell * (0.3 + k * 0.5), 0, Math.PI * 2); ctx.stroke();
          var ax = cx + cell * (pw(red) / 2 + 0.25 + 0.2 * Math.sin(tnow * 5)), ay = cy;
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(ax + cell * 0.32, ay); ctx.lineTo(ax, ay - cell * 0.2); ctx.lineTo(ax, ay + cell * 0.2); ctx.closePath(); ctx.fill();
        }
      }
      if (showWheels && !stick.held) {
        var k2 = (tnow * 1.1) % 1;
        ctx.strokeStyle = "rgba(91,210,58," + (1 - k2) + ")"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(stick.x, stick.y, stick.r * (1 + k2 * 0.4), 0, Math.PI * 2); ctx.stroke();
      }
    }
    function confetti() {
      var cols = Object.keys(COLORS).map(function (k) { return COLORS[k]; });
      for (var i = 0; i < 110; i++) {
        parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.42, vx: (Math.random() - 0.5) * W * 2.2, vy: -H * (0.5 + Math.random() * 0.9),
                     life: 1.6 + Math.random(), age: 0, s: W * (0.012 + Math.random() * 0.014), col: cols[i % cols.length],
                     rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, flat: true });
      }
    }

    /* ----- animation step ----- */
    var last = now();
    function step() {
      var t = now(), dt = Math.min(0.05, t - last); last = t;
      if (!W) layout();
      // animations
      pencils.forEach(function (p) {
        var a = p.anim; if (!a) return;
        var k = clamp((t - a.t0) / a.d, 0, 1);
        if (a.kind === "snap") {
          p.fx = a.fx0 + (a.fx1 - a.fx0) * k; p.fy = a.fy0 + (a.fy1 - a.fy0) * k;
          if (k >= 1) p.anim = null;
        } else if (a.kind === "roll") {
          var e = k * k;                                   // gravity: speeds up
          var bounce = k >= 1 ? 0 : 0;
          p.fx = a.fx0 + (a.fx1 - a.fx0) * e + bounce; p.fy = a.fy0 + (a.fy1 - a.fy0) * e;
          if (k >= 1) {
            if (a.exits) { p.fx = a.fx1; p.fy = a.fy1; sharpen(p); }
            else { p.anim = { kind: "settle", t0: t, d: 0.18, dx: a.dx, dy: a.dy, fx1: a.fx1, fy1: a.fy1 }; if (a.fx1 !== a.fx0 || a.fy1 !== a.fy0) { SFX.click(); buzz(8); } }
          }
        } else if (a.kind === "settle") {
          var s = Math.sin(k * Math.PI) * 0.08 * (1 - k);
          p.fx = a.fx1 - a.dx * s; p.fy = a.fy1 - a.dy * s;
          if (k >= 1) { p.fx = a.fx1; p.fy = a.fy1; p.anim = null; }
        } else if (a.kind === "swallow") {
          var ee = k * k * (3 - 2 * k) * 0.35 + k * k * 0.65;
          p.fx = a.fx0 + a.dx * a.len * ee; p.fy = a.fy0 + a.dy * a.len * ee;
          if (!a.sprayed && k > 0.15) {
            a.sprayed = true;
            spray(p, exitSide(p), p.o === "h" ? Math.round(a.fy0) : Math.round(a.fx0));
          }
          if (k >= 1) {
            p.alive = false; p.anim = null; done++;
            spray(p, exitSide(p), p.o === "h" ? Math.round(a.fy0) : Math.round(a.fx0));
            buzz(35);
          }
        }
      });
      busy = pencils.some(function (p) { return p.anim && p.anim.kind !== "snap"; });
      if (!wonAt && done === pencils.length) {
        wonAt = t; SFX.win(); buzz([30, 60, 30, 60, 80]); if (!reduced) confetti();
        setTimeout(function () { win.classList.add("on"); }, 650);
      }
      // particles
      parts = parts.filter(function (q) {
        q.age += dt; if (q.age > q.life) return false;
        q.vy += (q.flat ? H * 0.9 : cell * 14) * dt; q.vx *= q.flat ? 0.985 : 0.97;
        q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; return true;
      });

      // draw
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWood();
      drawHud();
      var lk = lean.t0 ? clamp(1 - (t - lean.t0) / (lean.d || 0.4), 0, 1) : 0;
      var holdLean = stick.held && stick.fired && busy ? 1 : lk;
      var lx = lean.x * cell * 0.12 * Math.sin(Math.min(1, holdLean) * Math.PI / 2), ly = lean.y * cell * 0.12 * Math.sin(Math.min(1, holdLean) * Math.PI / 2);
      ctx.save();
      var cxm = bx + LEVEL.w * cell / 2, cym = by + LEVEL.h * cell / 2;
      ctx.translate(cxm + lx, cym + ly);
      ctx.transform(1, ly ? 0 : 0, 0, 1, 0, 0);
      ctx.rotate(lean.x * 0.035 * holdLean);
      ctx.translate(-cxm, -cym);
      drawCase();
      // pencils, clipped to the inside so they vanish into the sharpeners
      ctx.save(); rr(ctx, bx, by, LEVEL.w * cell, LEVEL.h * cell, cell * 0.12); ctx.clip();
      pencils.forEach(function (p) { if (p.alive && p !== held) drawPencil(p, t); });
      if (held) drawPencil(held, t);
      ctx.restore();
      LEVEL.gates.forEach(function (g) { drawGate(g, t); });
      ctx.restore();
      drawStick(t);
      drawHints(t);
      parts.forEach(function (q) {
        var a = 1 - Math.max(0, (q.age - q.life * 0.6) / (q.life * 0.4));
        ctx.save(); ctx.globalAlpha = a; ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.col;
        if (q.flat) ctx.fillRect(-q.s, -q.s * 0.5, q.s * 2, q.s);
        else { ctx.beginPath(); ctx.ellipse(0, 0, q.s * 1.4, q.s * 0.7, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      });
      raf = visible ? requestAnimationFrame(step) : 0;
    }

    var raf = 0, visible = true;
    reset(); layout();
    if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(host);
    else window.addEventListener("resize", layout);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !raf) { last = now(); raf = requestAnimationFrame(step); }
      }).observe(host);
    }
    if (document.fonts && document.fonts.load) { document.fonts.load("20px 'Titan One'"); document.fonts.load("20px 'Fredoka'"); }
    raf = requestAnimationFrame(step);
    return true;
  }

  window.CrazyPlay = { mount: mount };
})();
