# Crazy Build — site du studio

Site statique (HTML/CSS, sans outil de construction), en anglais (racine) et en français (`fr/`).

## Ajouter une app

1. Ajouter une entrée dans `apps.json` (copier celle de Sharpen It!) :
   - `status` : `live` (disponible), `soon` (bientôt) → grande carte ; `dev` (à l'atelier) ou `secret` (caisse « ? ») → petite caisse de chantier
   - `color` : couleur de la grande carte ; `facts` : petites étiquettes ; `mascots` : pastilles rondes
   - `appStore` : lien App Store quand l'app est publiée (sinon `""`)
   - `icon`, `screenshots` : images dans `assets/img/<id>/` (ou `icon: ""` + `emoji`)
   - `support`, `privacy` : chemins des pages (laisser `""` s'il n'y en a pas)
2. Si l'app a ses propres pages : copier `sharpen-it/` et `fr/sharpen-it/` vers `<id>/` et `fr/<id>/`, puis changer les textes.
3. Facultatif : la carte « de secours » dans `index.html` et `fr/index.html` (affichée si JavaScript est coupé).

Style : `assets/css/style.css` (chantier de jouets : blocs, contours noirs, ombres franches) ; animations et bouton rouge : `assets/js/site.js`.

## Pages de Sharpen It!

- Assistance : `sharpen-it/support/` (EN) · `fr/sharpen-it/support/` (FR)
- Confidentialité : `sharpen-it/privacy/` (EN) · `fr/sharpen-it/privacy/` (FR)

Quand un SDK de pub (AdMob, AppLovin…) sera ajouté au jeu : mettre à jour la section 4 des deux politiques (nommer le partenaire) et la date.

## Voir le site en local

```bash
cd ~/crazy-build-site && python3 -m http.server 8000
```

puis ouvrir http://localhost:8000

## Mise en ligne

- Hébergement : Vercel (équipe `crazybuild`, projet `crazy-build-site`) → https://crazybuild.games (www redirige vers l’apex, ancienne adresse https://crazy-build-site.vercel.app toujours active ; DNS chez Hostinger : A @ 76.76.21.21, CNAME www cname.vercel-dns.com)
- Copie aussi servie par GitHub Pages : https://noko2dingue.github.io/crazy-build-site/
- Mise en ligne manuelle : `vercel --prod` depuis ce dossier.
- Mise en ligne automatique à chaque push : à brancher dans Vercel (Project > Settings > Git > Connect Git Repository, autoriser l'app Vercel sur le dépôt `Noko2dingue/crazy-build-site`).

## Vidéo du jeu dans l'iPhone

`video` / `poster` dans `apps.json` (une par langue). Pour Sharpen It!, elle est tournée par le test Unity
`WebsiteVideoTests.RecordWebsiteVideo` (images dans `Screenshots/website_video/`), puis assemblée avec le gant
du tutoriel et encodée en MP4 (H.264, sans son, ~900 Ko).
