# Élő meccsközvetítés beállítása (kb. 5 perc, ingyenes)

Ugyanazt a Supabase-projektet használja, mint a Sportbál fotófala.
Ha az már megvan, az 1. lépést hagyd ki, és ha a 4. lépés két értékét már elküldted, azt is.

## 1. Supabase-projekt

<https://supabase.com/dashboard/sign-up>, majd **New project** (Region: **Central EU (Frankfurt)**, Plan: **Free**).

## 2. Adatbázis

**SQL Editor** → **New query** → a [`supabase/elo.sql`](elo.sql) teljes tartalma → **Run**.
Jó válasz: „Success. No rows returned”.

## 3. Ki közvetíthet?

1. **Authentication** → **Users** → **Add user** → **Create new user**: e-mail, jelszó, **Auto Confirm User** bepipálva.
   Ha már van fiókod a fotófalhoz, azt is használhatod.
2. **SQL Editor**, új lekérdezés, a közvetítő e-mail-címével:
   ```sql
   insert into public.elo_kozvetitok (user_id)
   select id from auth.users where email = 'IDE-AZ-EMAIL-CIM'
   on conflict do nothing;
   ```
   Több embert is felvehetsz, mindenkinél ismételd meg. A közvetítő a báli fotókhoz nem fér hozzá.
3. **Authentication** → **Sign In / Providers** → **Allow new users to sign up**: **kikapcsolva**.

## 4. Összekötés a weboldallal

A **Project URL** és a **Publishable key** kerül az `assets/elo/config.js` fájlba. A **secret** kulcsot soha ne add ki!

## Meccsnap

1. `taktaharkanyise.hu/elo-admin.html`, belépés. Érdemes a telefon kezdőképernyőjére tenni.
2. Koppints a meccsre, add meg a kezdőcsapatot. A meccs 24 órával a kezdés előtt jelenik meg az oldalon.
3. **Kezdő sípszó**, közben gólok, lapok, cserék, majd **Félidő**, **Második félidő indítása**, **Lefújás**.
4. Ha elrontottál valamit, koppints az eseményre, és javítsd vagy töröld.
5. Kimaradt valami? Nyomd meg az esemény gombját utólag, és a **Korábban történt, beírom a percet** gombbal add meg, mikor volt.
6. Későn indítanád az órát? **Már elkezdődött, beállítom az órát**, menet közben pedig **Óra igazítása**: megadhatod a percet vagy a kezdés idejét.
7. Ha elmegy a térerő, nyugodtan folytasd. A felület megjegyzi, és magától elküldi, amint van net.

Előtte próbáld ki a **Próbameccs** gombbal: az nem látszik a weboldalon, csak a saját linkjén.

## Tudnivalók

- A nézőknél kb. 5 másodpercen belül jelenik meg minden. A többi oldal élő jelzője 10 másodpercenként frissül.
- Ha valaki elfelejti lefújni a meccset, a kezdés után 5 órával magától eltűnik a weboldalról.
- Az ingyenes Supabase-projekt egy hét tétlenség után elalhat. A weboldal látogatói ébren tartják, de meccs előtt
  egy nappal érdemes belépni. Ha elaludt, a Supabase felületén a *Restore* gomb ébreszti fel.
