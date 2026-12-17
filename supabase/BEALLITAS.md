# Fotófal + „Az est díjai” szavazás beállítása (kb. 10 perc, ingyenes)

A fotófal a **Supabase** ingyenes csomagját használja tárhelynek és adatbázisnak.
Bankkártya nem kell. Az ingyenes keret: 1 GB fotótárhely (kb. 2500 fotó a mi
méretezésünkkel), 5 GB letöltési forgalom havonta.

## 1. Supabase fiók és projekt

1. Nyisd meg: <https://supabase.com/dashboard/sign-up>, és regisztrálj (a GitHub-fiókoddal a leggyorsabb).
2. **New project**:
   - Name: `thse-fotofal`
   - Database password: generálj egyet, és mentsd el (később nem kell, de jó, ha megvan)
   - Region: **Central EU (Frankfurt)** – fontos az adatvédelem miatt
   - Plan: **Free**
3. Várj 1–2 percet, amíg elkészül.

## 2. Adatbázis létrehozása

1. Bal oldalt **SQL Editor** → **New query**.
2. Másold be a [`supabase/sportbal.sql`](sportbal.sql) fájl teljes tartalmát → **Run**.
   - „Success. No rows returned” – ez a jó válasz.

## 3. A te moderátori fiókod

1. Bal oldalt **Authentication** → **Users** → **Add user** → **Create new user**.
   - E-mail: a saját címed, jelszó: egy erős jelszó (ezzel lépsz be a moderáláshoz)
   - **Auto Confirm User**: legyen bepipálva
2. Vissza az **SQL Editor**-ba, új lekérdezés, a saját e-mail-címeddel:
   ```sql
   insert into public.foto_adminok (user_id)
   select id from auth.users where email = 'IDE-A-SAJAT-EMAIL-CIMED';
   ```
   → **Run**. („Success. 1 row affected” kell legyen.)
3. **Authentication** → **Sign In / Providers** (vagy *Providers*) → **Allow new users to sign up**: **kapcsold KI**, majd Save.
   Így rajtad kívül senki nem tud fiókot csinálni.

## 4. A weboldal összekötése

1. **Project Settings** (fogaskerék) → **API Keys** (vagy *Data API*).
2. Kell két érték:
   - **Project URL** (pl. `https://abcdefghijk.supabase.co`)
   - **Publishable key** (`sb_publishable_...`) – régebbi felületen: **anon public** kulcs
3. Ezt a kettőt küldd el nekem a projekt chatben (ezek nyilvános adatok, nyugodtan),
   és beírom az `assets/fotofal/config.js` fájlba. Vagy írd be te:
   ```js
   url: 'https://abcdefghijk.supabase.co',
   kulcs: 'sb_publishable_...',
   ```
   ⚠️ A **secret** / **service_role** kulcsot soha ne add ki és ne írd a weboldalba!

## 5. Kipróbálás

- `https://taktaharkanyise.hu/fotok.html` – tölts fel egy próbaképet a telefonodról.
- `https://taktaharkanyise.hu/fotok-admin.html` – lépj be, rejtsd el / töröld a próbaképet.
- `https://taktaharkanyise.hu/kivetito.html` – a bálterem kivetítője (laptop + projektor/TV).
- `https://taktaharkanyise.hu/asztalkartya.html` – nyomtatható QR-kártyák az asztalokra.
- `https://taktaharkanyise.hu/szavazas.html` – „Az est díjai” szavazás a vendégeknek.
- `https://taktaharkanyise.hu/szavazas-admin.html` – kategóriák, jelöltek, szavazás nyitása/zárása, kihirdetés.

Beállítás nélkül is kipróbálható minden: tedd az oldal címe után, hogy `?demo`
(pl. `fotok.html?demo`). Ilyenkor semmi nem kerül fel, a moderálás jelszava: `demo`.

## Hasznos tudnivalók

- **Ébren tartás:** az ingyenes Supabase-projekt 7 nap tétlenség után elalszik.
  Ezt a `.github/workflows/fotofal-ebren-tartas.yml` 3 naponta automatikusan
  megakadályozza. Ha mégis elaludna, a Supabase felületén egy kattintás (*Restore*).
- **Moderálás módjai** (a moderáló oldalon állítható, akár a bál közben is):
  - *Feltöltés nyitva* – ki/be kapcsolja a feltöltést (pl. a bál után zárd le).
  - *Előzetes jóváhagyás* – ha bekapcsolod, csak a te jóváhagyásod után jelenik meg kép.
    Alapból ki van kapcsolva, hogy a bálon azonnal „éljen” a fal; amit kell, utólag elrejtesz.
  - *Bálkód* – ha megadsz egy kódot, csak az tud feltölteni, aki ismeri. Az
    asztalkártya QR-kódja a kódot is tartalmazza, így a vendégeknek nem kell begépelni.
- **Elrejtés vs. törlés:** az elrejtett kép eltűnik a falról és a kivetítőről, de visszaállítható.
  A törlés végleges (a fájl is törlődik).
- **Bál után:** a moderáló oldalon a „Látható fotók letöltése (ZIP)” gombbal mindet
  letöltheted egyben (pl. Facebook-albumhoz).
- **Kivetítő:** kattints bele a teljes képernyőhöz. `kivetito.html?mp=10` → 10 mp/kép.
  Az új fotók soron kívül, „Új fotó” jelzéssel jönnek.

## „Az est díjai” szavazás

- Három kategória előre fel van véve (*Az est táncosa*, *A legelegánsabb pár*,
  *A legjobb asztaltársaság*), rejtett állapotban. Átnevezheted, törölheted, újat adhatsz hozzá.
- A jelölteket a bál közben is felveheted (pl. a 4–5 legjobb táncos neve, vagy asztalszámok).
- Állapotok: **Rejtett** → **Nyitott** (szavazás) → **Lezárva** → **Kihirdetve**.
  Kihirdetéskor a kivetítőn kb. 25 másodperces animált eredményhirdetés indul
  (alulról épülő oszlopok, a végén a győztes neve aranyban), utána folytatódik a diavetítés.
- Amíg egy kategória nyitott, a kivetítő sarkában a QR-kód felváltva a fotófeltöltésre és a szavazásra visz.
- Eszközönként (telefononként) kategóriánként egy szavazat számít; amíg nyitott, módosítható.
  Ez egy baráti bálhoz elég; egy elszánt csaló több böngészőből többször is szavazhat.
  Ha szigorúbb kell, a bálkód itt is érvényes.
- Kipróbálás: `szavazas.html?demo`, `kivetito.html?demo&hirdet` (az utóbbi azonnal lejátssza a kihirdetést).
