// Crazy Build — playful bits: bouncing letters, googly eyes, app list, the big red button.
// Each page sets <body data-lang="en|fr" data-root="./|../">.
(function () {
  var body = document.body;
  var lang = body.dataset.lang || "en";
  var root = body.dataset.root || "./";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var T = {
    en: {
      live: "Out now!", soon: "Coming soon to the App Store", dev: "In the workshop",
      store: "Get it on the App Store", storeSoon: "App Store: soon", support: "Support", privacy: "Privacy",
      secretTitle: "Next build", buildZone: "BUILD ZONE",
      red: [
        "Hey! It literally says DON'T.",
        "Okay, that one was kind of fun.",
        "Stop. We're serious. (We're not.)",
        "You have unlocked: absolutely nothing.",
        "Fine. Confetti forever.",
        "Achievement: professional button presser."
      ]
    },
    fr: {
      live: "Disponible !", soon: "Bientôt sur l'App Store", dev: "À l'atelier",
      store: "Télécharger sur l'App Store", storeSoon: "App Store : bientôt", support: "Assistance", privacy: "Confidentialité",
      secretTitle: "Prochain chantier", buildZone: "ZONE DE CHANTIER",
      red: [
        "Hé ! Il y a écrit NE PAS.",
        "Bon, celle-là était marrante.",
        "Arrête. On est sérieux. (Non.)",
        "Tu as débloqué : absolument rien.",
        "D'accord. Confettis pour toujours.",
        "Succès : appuyeur de bouton professionnel."
      ]
    }
  }[lang];

  /* ---------- Bouncing letters ---------- */
  // Drop the letters in, then pin them in place even if animations are paused or throttled.
  if (document.querySelector(".letter") && !reduced) {
    body.classList.add("dropping");
    setTimeout(function () { body.classList.add("settled"); }, 2600);
  }
  document.querySelectorAll(".letter").forEach(function (l) {
    l.addEventListener("animationend", function () { l.classList.remove("boing"); });
    l.addEventListener("pointerdown", function () {
      l.style.animationDelay = "0s";
      l.classList.remove("boing"); void l.offsetWidth; l.classList.add("boing");
    });
  });

  /* ---------- Googly eyes that follow the pointer ---------- */
  var pupils = document.querySelectorAll(".pupil");
  function look(x, y) {
    pupils.forEach(function (p) {
      var eye = p.parentElement.getBoundingClientRect();
      var cx = eye.left + eye.width / 2, cy = eye.top + eye.height / 2;
      var a = Math.atan2(y - cy, x - cx);
      var d = Math.min(eye.width * 0.22, Math.hypot(x - cx, y - cy) / 8);
      p.style.setProperty("--px", Math.cos(a) * d + "px");
      p.style.setProperty("--py", Math.sin(a) * d + "px");
    });
  }
  if (pupils.length) {
    window.addEventListener("pointermove", function (e) { look(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener("pointerdown", function (e) { look(e.clientX, e.clientY); }, { passive: true });
    var bricko = document.querySelector(".bricko");
    if (bricko && !reduced) {
      setInterval(function () {
        bricko.classList.add("blink");
        setTimeout(function () { bricko.classList.remove("blink"); }, 200);
      }, 3800);
      // On touch screens nobody moves a cursor: let the eyes wander a bit.
      if (window.matchMedia("(hover: none)").matches) {
        setInterval(function () {
          look(Math.random() * window.innerWidth, Math.random() * window.innerHeight);
        }, 1600);
      }
    }
  }

  /* ---------- App list from apps.json ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(href, cls, text) { var a = el("a", cls, text); a.href = href; return a; }
  function local(path) { return lang === "fr" ? root + "fr/" + path : root + path; }
  function pick(v) { return v && typeof v === "object" && !Array.isArray(v) ? (v[lang] || v.en) : v; }

  function feature(app) {
    var card = el("article", "app-feature");
    if (app.color) card.style.setProperty("--c", app.color);

    var shots = pick(app.screenshots) || [];
    if (shots.length) {
      var phone = el("div", "phone");
      shots.forEach(function (s, i) {
        var img = el("img");
        img.src = root + s; img.alt = app.name; img.loading = i ? "lazy" : "eager";
        if (!i) img.className = "on";
        phone.appendChild(img);
      });
      card.appendChild(phone);
      if (shots.length > 1 && !reduced) {
        var k = 0, imgs = phone.querySelectorAll("img");
        setInterval(function () {
          imgs[k].classList.remove("on"); k = (k + 1) % imgs.length; imgs[k].classList.add("on");
        }, 2600);
      }
    }

    var info = el("div");
    var head = el("div", "app-head");
    if (app.icon) { var ic = el("img", "app-icon"); ic.src = root + app.icon; ic.alt = ""; head.appendChild(ic); }
    var nameBox = el("div");
    nameBox.appendChild(el("h3", "app-name", app.name));
    var st = el("span", "sticker app-status", T[app.status] || T.dev);
    if (app.status === "live") st.style.background = "var(--green)";
    nameBox.appendChild(st);
    head.appendChild(nameBox);
    info.appendChild(head);
    info.appendChild(el("p", "app-tagline", pick(app.tagline) || ""));

    var facts = pick(app.facts) || [];
    if (facts.length) {
      var ul = el("ul", "facts");
      facts.forEach(function (f) { ul.appendChild(el("li", null, f)); });
      info.appendChild(ul);
    }

    var links = el("div", "app-links");
    if (app.appStore) links.appendChild(link(app.appStore, "btn green", T.store));
    else links.appendChild(el("span", "btn ghost", T.storeSoon));
    if (app.support) links.appendChild(link(local(app.support), "btn white", T.support));
    if (app.privacy) links.appendChild(link(local(app.privacy), "btn white", T.privacy));
    info.appendChild(links);
    card.appendChild(info);

    (app.mascots || []).forEach(function (m) {
      var i = el("img", "cast cast-" + (m.pos || "top"));
      i.src = root + m.src; i.alt = ""; i.draggable = false;
      if (m.blink) i.dataset.blink = root + m.blink;
      card.appendChild(i);
      setupBlink(i);
    });
    return card;
  }

  function crate(app) {
    var c = el("article", "crate");
    var tape = el("div", "hazard"); tape.appendChild(el("span", null, T.buildZone)); c.appendChild(tape);
    c.appendChild(el("div", "q", "?"));
    c.appendChild(el("h3", null, app.status === "secret" ? T.secretTitle : app.name));
    c.appendChild(el("p", null, pick(app.tagline) || ""));
    return c;
  }

  /* ---------- Mascots that blink (img with data-blink) ---------- */
  function setupBlink(img) {
    var open = img.src, shut = img.dataset.blink;
    if (!shut || reduced) return;
    new Image().src = shut;
    (function loop() {
      setTimeout(function () {
        img.src = shut;
        setTimeout(function () { img.src = open; loop(); }, 140);
      }, 2200 + Math.random() * 3500);
    })();
  }
  document.querySelectorAll("img[data-blink]").forEach(function (i) {
    i.dataset.blink = new URL(i.dataset.blink, location.href).href; setupBlink(i);
  });
  // A friendly hop when a mascot is touched.
  document.addEventListener("pointerdown", function (e) {
    var c = e.target.closest && e.target.closest(".cast, .doc-mascot, .guard");
    if (!c) return;
    c.classList.remove("hop"); void c.offsetWidth; c.classList.add("hop");
  });

  var list = document.getElementById("app-list");
  if (list) {
    fetch(root + "apps.json")
      .then(function (r) { return r.json(); })
      .then(function (apps) {
        list.textContent = "";
        var row = el("div", "crate-row");
        apps.forEach(function (app) {
          if (app.status === "secret" || app.status === "dev") row.appendChild(crate(app));
          else list.appendChild(feature(app));
        });
        if (row.children.length) list.appendChild(row);
      })
      .catch(function () { /* keep the static fallback */ });
  }

  /* ---------- The big red button ---------- */
  var red = document.getElementById("big-red");
  var canvas = document.getElementById("confetti");
  if (red && canvas) {
    var ctx = canvas.getContext("2d"), bits = [], running = false, presses = 0;
    var colors = ["#ffd23a", "#ff4fa3", "#2e6bff", "#5bd23a", "#ff8a00", "#9b4dff", "#ff3b3b"];
    function resize() {
      var dpr = window.devicePixelRatio || 1;
      canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize(); window.addEventListener("resize", resize);

    function burst(x, y, n) {
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 7 + Math.random() * 11;
        bits.push({
          x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          w: 7 + Math.random() * 9, h: 5 + Math.random() * 12,
          r: Math.random() * 6, vr: (Math.random() - .5) * .4,
          c: colors[(Math.random() * colors.length) | 0], shape: Math.random() < .25 ? 1 : 0, life: 0
        });
      }
      if (!running) { running = true; requestAnimationFrame(tick); }
    }
    function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits = bits.filter(function (b) { return b.y < innerHeight + 40 && b.life < 400; });
      bits.forEach(function (b) {
        b.life++; b.vy += .32; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r);
        ctx.fillStyle = b.c; ctx.strokeStyle = "#17132b"; ctx.lineWidth = 2;
        ctx.beginPath();
        if (b.shape) ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2); else ctx.rect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.fill(); ctx.stroke(); ctx.restore();
      });
      if (bits.length) requestAnimationFrame(tick); else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    }

    var msg = document.getElementById("red-msg");
    var bricko2 = document.querySelector(".bricko");
    red.addEventListener("click", function () {
      var r = red.getBoundingClientRect();
      if (!reduced) {
        burst(r.left + r.width / 2, r.top + r.height / 2, 90 + Math.min(presses, 6) * 20);
        body.classList.remove("shake"); void body.offsetWidth; body.classList.add("shake");
      }
      if (navigator.vibrate) navigator.vibrate(40);
      if (msg) msg.textContent = T.red[Math.min(presses, T.red.length - 1)];
      if (bricko2) { bricko2.classList.add("surprised"); setTimeout(function () { bricko2.classList.remove("surprised"); }, 1200); }
      var pop = document.querySelector(".popper");
      if (pop) {
        clearTimeout(pop._t); pop.classList.add("up");
        pop._t = setTimeout(function () { pop.classList.remove("up"); }, 1600);
      }
      presses++;
    });
  }
})();
