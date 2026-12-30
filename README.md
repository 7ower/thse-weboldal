# Taktaharkányi SE – weboldal

Statikus weboldal (GitHub Pages, taktaharkanyise.hu). A szerkeszthető tartalmak a `data/` mappában vannak,
ezeket a Pages CMS (app.pagescms.org) szerkeszti a `.pages.yml` alapján.

- `data/hirek.json` – hírek és posztok
- `data/kiemeles.json` – főoldali „Aktuális hírek” kiemelés
- `data/menu.json` – menüpontok (be/ki kapcsolható)
- `assets/uploads/` – a CMS-ből feltöltött képek

## Élő meccsközvetítés

- `elo.html` – élő meccsoldal (`?m=azonosító`: adott meccs, `?tabla`: teljes képernyős eredményjelző)
- `elo-admin.html` – kezelőfelület a pálya mellől (csak a Supabase-ben felvett közvetítőnek)
- `assets/elo/` – a közvetítés kódja; `config.js` a Supabase-kapcsolat (amíg üres, semmi nem látszik), `jelzo.js` az élő jelző a többi oldalon
- `supabase/elo.sql` + `supabase/ELO-BEALLITAS.md` – az adatbázis létrehozása lépésről lépésre
- A lefújás után az eredmény a Mérkőzések oldalon is megjelenik, amíg a `data/merkozesek.json`-ba be nem kerül a hivatalos
- Kipróbálás adatbázis nélkül: `elo-admin.html?demo` (jelszó: `demo`) és `elo.html?demo`

## Keresők és megosztás

- `assets/social-thse.jpg` – megosztási előnézet (Facebook, Messenger), 1200×630
- `assets/icons/` – fejléc-címer, favikonok, telefonos ikonok
- `site.webmanifest`, `robots.txt`, `sitemap.xml`
