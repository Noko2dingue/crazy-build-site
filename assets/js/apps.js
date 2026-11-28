// Renders the app list from apps.json.
// Each page sets <body data-lang="en|fr" data-root="./|../">.
(function () {
  var body = document.body;
  var lang = body.dataset.lang || "en";
  var root = body.dataset.root || "./";
  var list = document.getElementById("app-list");
  if (!list) return;

  var T = {
    en: { live: "Available", soon: "Coming soon", dev: "In development", store: "App Store", support: "Support", privacy: "Privacy" },
    fr: { live: "Disponible", soon: "Bientôt disponible", dev: "En développement", store: "App Store", support: "Assistance", privacy: "Confidentialité" }
  }[lang];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function link(href, cls, text) {
    var a = el("a", cls, text);
    a.href = href;
    return a;
  }

  // French pages live one folder down: their own support/privacy pages are in fr/.
  function local(path) {
    return lang === "fr" ? root + "fr/" + path : root + path;
  }

  fetch(root + "apps.json")
    .then(function (r) { return r.json(); })
    .then(function (apps) {
      list.textContent = "";
      apps.forEach(function (app) {
        var card = el("article", "app-card");

        var icon;
        if (app.icon) {
          icon = el("img", "icon");
          icon.src = root + app.icon;
          icon.alt = app.name;
        } else {
          icon = el("div", "icon placeholder", app.emoji || "✨");
        }
        card.appendChild(icon);

        var info = el("div");
        info.appendChild(el("h3", null, app.name));
        info.appendChild(el("span", "badge " + (app.status || "dev"), T[app.status] || T.dev));
        var tag = (app.tagline && (app.tagline[lang] || app.tagline.en)) || "";
        info.appendChild(el("p", "tagline", tag));

        var links = el("div", "links");
        if (app.appStore) links.appendChild(link(app.appStore, "btn green", T.store));
        if (app.support) links.appendChild(link(local(app.support), "btn", T.support));
        if (app.privacy) links.appendChild(link(local(app.privacy), "btn gold", T.privacy));
        info.appendChild(links);
        card.appendChild(info);

        var shots = app.screenshots && (app.screenshots[lang] || app.screenshots.en);
        if (shots && shots.length) {
          var strip = el("div", "shots");
          shots.forEach(function (s) {
            var img = el("img");
            img.src = root + s;
            img.alt = app.name;
            img.loading = "lazy";
            strip.appendChild(img);
          });
          card.appendChild(strip);
        }
        list.appendChild(card);
      });
    })
    .catch(function () { /* keep the static fallback */ });
})();
