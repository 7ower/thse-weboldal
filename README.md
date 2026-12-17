# Taktaharkányi SE – weboldal

Statikus weboldal (Netlify). A szerkeszthető tartalmak a `data/` mappában vannak,
ezeket a Pages CMS (app.pagescms.org) szerkeszti a `.pages.yml` alapján.

- `data/hirek.json` – hírek és posztok
- `data/kiemeles.json` – főoldali „Aktuális hírek” kiemelés
- `data/menu.json` – menüpontok (be/ki kapcsolható)
- `assets/uploads/` – a CMS-ből feltöltött képek

## Sportbál fotófal + „Az est díjai”

- `fotok.html` – vendégoldal: feltöltés + galéria (nagyító, kedvelés, megosztás)
- `fotok-admin.html` – moderálás (csak a Supabase-ben felvett admin)
- `kivetito.html` – diavetítés a bálterembe, QR-kóddal
- `asztalkartya.html` – nyomtatható A6 QR-kártyák
- `szavazas.html` / `szavazas-admin.html` – „Az est díjai” szavazás; kihirdetéskor a kivetítőn animált eredményhirdetés
- `assets/fotofal/` – a fotófal kódja; `config.js` a Supabase-kapcsolat
- `supabase/sportbal.sql` + `supabase/BEALLITAS.md` – a háttér létrehozása lépésről lépésre
- Kipróbálás háttér nélkül: `fotok.html?demo` (moderálás jelszava: `demo`)
