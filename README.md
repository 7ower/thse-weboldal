# Taktaharkányi SE – weboldal

Statikus weboldal (GitHub Pages, taktaharkanyise.hu). A szerkeszthető tartalmak a `data/` mappában vannak,
ezeket a Pages CMS (app.pagescms.org) szerkeszti a `.pages.yml` alapján.

- `data/hirek.json` – hírek és posztok
- `data/kiemeles.json` – főoldali „Aktuális hírek” kiemelés
- `data/menu.json` – menüpontok (be/ki kapcsolható)
- `assets/uploads/` – a CMS-ből feltöltött képek

Keresők és megosztás:
- `assets/social-thse.jpg` – megosztási előnézet (Facebook, Messenger), 1200×630
- `assets/icons/` – fejléc-címer, favikonok, telefonos ikonok
- `site.webmanifest`, `robots.txt`, `sitemap.xml`

## Sportbál fotófal

- `fotok.html` – vendégoldal: feltöltés + galéria (nagyító, kedvelés, megosztás)
- `fotok-admin.html` – moderálás (csak a Supabase-ben felvett admin)
- `kivetito.html` – diavetítés a bálterembe, QR-kóddal
- `asztalkartya.html` – nyomtatható A6 QR-kártyák
- `assets/fotofal/` – a fotófal kódja; `config.js` a Supabase-kapcsolat
- `supabase/fotok.sql` + `supabase/BEALLITAS.md` – a háttér létrehozása lépésről lépésre
- Kipróbálás háttér nélkül: `fotok.html?demo` (moderálás jelszava: `demo`)
