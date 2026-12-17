-- =====================================================================
--  VI. Taktaharkányi Sportbál – fotófal + „Az est díjai” szavazás (Supabase)
--  Futtatás: Supabase → SQL Editor → New query → ezt az egészet
--  bemásolni → Run. Többször is lefuttatható (nem rontja el).
-- =====================================================================

-- ---------- Beállítások (egyetlen sor) ----------
create table if not exists public.foto_beallitasok (
  id                 int primary key default 1 check (id = 1),
  feltoltes_nyitva   boolean not null default true,   -- lehet-e feltölteni
  elozetes_jovahagyas boolean not null default false, -- true: csak jóváhagyás után látszik
  kod                text                             -- ha nem üres, feltöltéshez kell
);
insert into public.foto_beallitasok (id) values (1) on conflict (id) do nothing;
alter table public.foto_beallitasok enable row level security;

-- ---------- Adminok (moderátorok) ----------
create table if not exists public.foto_adminok (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.foto_adminok enable row level security;

create or replace function public.foto_admin_e()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.foto_adminok where user_id = auth.uid());
$$;

-- ---------- Fotók ----------
create table if not exists public.fotok (
  id          uuid primary key,
  nev         text check (char_length(nev) <= 40),
  felirat     text check (char_length(felirat) <= 140),
  statusz     text not null default 'lathato' check (statusz in ('lathato','rejtett','fuggo')),
  szelesseg   int,
  magassag    int,
  kedvelesek  int not null default 0,
  letrehozva  timestamptz not null default now()
);
create index if not exists fotok_letrehozva_idx on public.fotok (letrehozva desc);
alter table public.fotok enable row level security;

-- Policyk újralétrehozása (újrafuttathatóság)
drop policy if exists "fotok_nyilvanos_olvasas" on public.fotok;
drop policy if exists "fotok_admin_olvasas"     on public.fotok;
drop policy if exists "fotok_admin_modositas"   on public.fotok;
drop policy if exists "fotok_admin_torles"      on public.fotok;

create policy "fotok_nyilvanos_olvasas" on public.fotok
  for select to anon, authenticated using (statusz = 'lathato');
create policy "fotok_admin_olvasas" on public.fotok
  for select to authenticated using (public.foto_admin_e());
create policy "fotok_admin_modositas" on public.fotok
  for update to authenticated using (public.foto_admin_e()) with check (public.foto_admin_e());
create policy "fotok_admin_torles" on public.fotok
  for delete to authenticated using (public.foto_admin_e());
-- Nincs insert policy: beküldeni csak a foto_bekuldes() függvénnyel lehet.

drop policy if exists "beallitasok_admin" on public.foto_beallitasok;
create policy "beallitasok_admin" on public.foto_beallitasok
  for all to authenticated using (public.foto_admin_e()) with check (public.foto_admin_e());

drop policy if exists "adminok_sajat" on public.foto_adminok;
create policy "adminok_sajat" on public.foto_adminok
  for select to authenticated using (user_id = auth.uid());

-- Táblajogok kifejezetten (újabb projektekben nem automatikusak)
grant select on public.fotok to anon, authenticated;
grant update, delete on public.fotok to authenticated;
grant select, update on public.foto_beallitasok to authenticated;
grant select on public.foto_adminok to authenticated;

-- Felesleges jogok elvétele (a policyk mellett is)
revoke insert, update, delete on public.fotok from anon;
revoke all on public.foto_beallitasok from anon;
revoke all on public.foto_adminok from anon;

-- ---------- Nyilvános állapot (a kódot nem árulja el) ----------
create or replace function public.foto_allapot()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'nyitva', feltoltes_nyitva,
    'jovahagyas', elozetes_jovahagyas,
    'kod_kell', coalesce(nullif(trim(kod), ''), '') <> ''
  ) from public.foto_beallitasok where id = 1;
$$;

create or replace function public.foto_kod_ellenorzes(p_kod text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(kod), ''), '') = '' or lower(trim(kod)) = lower(trim(coalesce(p_kod, '')))
  from public.foto_beallitasok where id = 1;
$$;

create or replace function public.foto_feltoltes_nyitva()
returns boolean language sql stable security definer set search_path = public as $$
  select feltoltes_nyitva from public.foto_beallitasok where id = 1;
$$;

-- ---------- Beküldés: a már feltöltött fájl regisztrálása ----------
create or replace function public.foto_bekuldes(
  p_id uuid, p_nev text, p_felirat text, p_kod text, p_szelesseg int, p_magassag int
) returns json language plpgsql security definer set search_path = public as $$
declare
  b public.foto_beallitasok;
  v_statusz text;
begin
  select * into b from public.foto_beallitasok where id = 1;
  if not b.feltoltes_nyitva then
    raise exception 'A feltöltés jelenleg szünetel.' using errcode = 'P0001';
  end if;
  if not public.foto_kod_ellenorzes(p_kod) then
    raise exception 'Hibás bálkód.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from storage.objects
                 where bucket_id = 'fotok' and name = p_id::text || '.jpg') then
    raise exception 'A fájl nem található.' using errcode = 'P0001';
  end if;
  v_statusz := case when b.elozetes_jovahagyas then 'fuggo' else 'lathato' end;
  insert into public.fotok (id, nev, felirat, statusz, szelesseg, magassag)
  values (p_id,
          nullif(left(trim(coalesce(p_nev, '')), 40), ''),
          nullif(left(trim(coalesce(p_felirat, '')), 140), ''),
          v_statusz,
          least(greatest(coalesce(p_szelesseg, 0), 0), 10000),
          least(greatest(coalesce(p_magassag, 0), 0), 10000));
  return json_build_object('id', p_id, 'statusz', v_statusz);
end;
$$;

-- ---------- Kedvelés (szív) ----------
create or replace function public.foto_kedveles(p_id uuid, p_delta int default 1)
returns int language sql security definer set search_path = public as $$
  update public.fotok
     set kedvelesek = greatest(kedvelesek + case when p_delta < 0 then -1 else 1 end, 0)
   where id = p_id and statusz = 'lathato'
  returning kedvelesek;
$$;

revoke all on function public.foto_bekuldes(uuid, text, text, text, int, int) from public;
revoke all on function public.foto_kedveles(uuid, int) from public;
grant execute on function public.foto_allapot() to anon, authenticated;
grant execute on function public.foto_bekuldes(uuid, text, text, text, int, int) to anon, authenticated;
grant execute on function public.foto_kedveles(uuid, int) to anon, authenticated;
grant execute on function public.foto_admin_e() to anon, authenticated;
grant execute on function public.foto_feltoltes_nyitva() to anon, authenticated;
revoke all on function public.foto_kod_ellenorzes(text) from public, anon, authenticated;

-- ---------- Tárhely (Storage) ----------
-- Nyilvános olvasás, max. 5 MB, csak JPEG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotok', 'fotok', true, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "fotok_feltoltes"      on storage.objects;
drop policy if exists "fotok_admin_torles"   on storage.objects;
drop policy if exists "fotok_admin_lista"    on storage.objects;

-- Feltölteni csak új fájlt lehet (felülírni nem), csak a megadott névformában,
-- és csak amíg a feltöltés nyitva van. Törölni csak admin tud.
create policy "fotok_feltoltes" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'fotok'
    and name ~ '^(kicsi/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and public.foto_feltoltes_nyitva()
  );
create policy "fotok_admin_lista" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotok' and public.foto_admin_e());
create policy "fotok_admin_torles" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotok' and public.foto_admin_e());

-- =====================================================================
--  „Az est díjai” – szavazás
-- =====================================================================
create table if not exists public.szavazas_kategoriak (
  id        bigint generated always as identity primary key,
  cim       text not null check (char_length(cim) between 1 and 80),
  sorrend   int not null default 0,
  -- rejtett: csak az admin látja | nyitott: lehet szavazni
  -- lezart: látszik, de nem lehet szavazni | eredmeny: kihirdetve (mindenki látja az eredményt)
  allapot   text not null default 'rejtett' check (allapot in ('rejtett','nyitott','lezart','eredmeny')),
  modositva timestamptz not null default now()
);
create table if not exists public.szavazas_jeloltek (
  id           bigint generated always as identity primary key,
  kategoria_id bigint not null references public.szavazas_kategoriak(id) on delete cascade,
  nev          text not null check (char_length(nev) between 1 and 80),
  sorrend      int not null default 0
);
create table if not exists public.szavazatok (
  kategoria_id bigint not null references public.szavazas_kategoriak(id) on delete cascade,
  jelolt_id    bigint not null references public.szavazas_jeloltek(id) on delete cascade,
  eszkoz       text not null check (char_length(eszkoz) between 8 and 64),
  letrehozva   timestamptz not null default now(),
  primary key (kategoria_id, eszkoz)
);
alter table public.szavazas_kategoriak enable row level security;
alter table public.szavazas_jeloltek  enable row level security;
alter table public.szavazatok         enable row level security;

create or replace function public.szav_modositva() returns trigger language plpgsql as $$
begin new.modositva := now(); return new; end; $$;
drop trigger if exists szav_kat_modositva on public.szavazas_kategoriak;
create trigger szav_kat_modositva before update on public.szavazas_kategoriak
  for each row execute function public.szav_modositva();

drop policy if exists "kat_nyilvanos" on public.szavazas_kategoriak;
drop policy if exists "kat_admin"     on public.szavazas_kategoriak;
drop policy if exists "jel_nyilvanos" on public.szavazas_jeloltek;
drop policy if exists "jel_admin"     on public.szavazas_jeloltek;
drop policy if exists "szav_admin"    on public.szavazatok;
create policy "kat_nyilvanos" on public.szavazas_kategoriak for select to anon, authenticated
  using (allapot <> 'rejtett');
create policy "kat_admin" on public.szavazas_kategoriak for all to authenticated
  using (public.foto_admin_e()) with check (public.foto_admin_e());
create policy "jel_nyilvanos" on public.szavazas_jeloltek for select to anon, authenticated
  using (exists (select 1 from public.szavazas_kategoriak k where k.id = kategoria_id and k.allapot <> 'rejtett'));
create policy "jel_admin" on public.szavazas_jeloltek for all to authenticated
  using (public.foto_admin_e()) with check (public.foto_admin_e());
create policy "szav_admin" on public.szavazatok for select to authenticated
  using (public.foto_admin_e());

grant select on public.szavazas_kategoriak, public.szavazas_jeloltek to anon, authenticated;
grant insert, update, delete on public.szavazas_kategoriak, public.szavazas_jeloltek to authenticated;
grant select on public.szavazatok to authenticated;
revoke insert, update, delete on public.szavazas_kategoriak, public.szavazas_jeloltek, public.szavazatok from anon;

-- Szavazás (egy eszköz kategóriánként egy szavazat; amíg nyitott, módosítható)
create or replace function public.szavaz(p_kategoria bigint, p_jelolt bigint, p_eszkoz text, p_kod text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.szavazas_kategoriak where id = p_kategoria and allapot = 'nyitott') then
    raise exception 'Ebben a kategóriában most nem lehet szavazni.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.szavazas_jeloltek where id = p_jelolt and kategoria_id = p_kategoria) then
    raise exception 'Ismeretlen jelölt.' using errcode = 'P0001';
  end if;
  if not public.foto_kod_ellenorzes(p_kod) then
    raise exception 'Hibás bálkód.' using errcode = 'P0001';
  end if;
  if p_eszkoz is null or char_length(p_eszkoz) not between 8 and 64 then
    raise exception 'Hibás kérés.' using errcode = 'P0001';
  end if;
  insert into public.szavazatok (kategoria_id, jelolt_id, eszkoz) values (p_kategoria, p_jelolt, p_eszkoz)
  on conflict (kategoria_id, eszkoz) do update set jelolt_id = excluded.jelolt_id, letrehozva = now();
  return json_build_object('ok', true, 'jelolt_id', p_jelolt);
end; $$;

-- Eredmény: kihirdetés után bárkinek, előtte csak az adminnak
create or replace function public.szav_eredmeny(p_kategoria bigint)
returns table (jelolt_id bigint, nev text, db bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.foto_admin_e() or exists (select 1 from public.szavazas_kategoriak where id = p_kategoria and allapot = 'eredmeny')) then
    raise exception 'Az eredmény még nincs kihirdetve.' using errcode = 'P0001';
  end if;
  return query
    select j.id, j.nev, count(s.eszkoz)
      from public.szavazas_jeloltek j
      left join public.szavazatok s on s.jelolt_id = j.id
     where j.kategoria_id = p_kategoria
     group by j.id, j.nev, j.sorrend
     order by count(s.eszkoz) desc, j.sorrend, j.id;
end; $$;

-- A saját (eszközhöz tartozó) szavazatok lekérdezése, hogy a telefon emlékezzen
create or replace function public.szav_sajat(p_eszkoz text)
returns table (kategoria_id bigint, jelolt_id bigint)
language sql stable security definer set search_path = public as $$
  select kategoria_id, jelolt_id from public.szavazatok where eszkoz = p_eszkoz and char_length(p_eszkoz) >= 8;
$$;

revoke all on function public.szavaz(bigint, bigint, text, text) from public;
revoke all on function public.szav_eredmeny(bigint) from public;
revoke all on function public.szav_sajat(text) from public;
grant execute on function public.szavaz(bigint, bigint, text, text) to anon, authenticated;
grant execute on function public.szav_eredmeny(bigint) to anon, authenticated;
grant execute on function public.szav_sajat(text) to anon, authenticated;

-- Kezdő kategóriák (csak ha még nincs egy sem; rejtettek, a moderáló oldalon nyithatók)
insert into public.szavazas_kategoriak (cim, sorrend)
select v.cim, v.s from (values ('Az est táncosa', 1), ('A legelegánsabb pár', 2), ('A legjobb asztaltársaság', 3)) as v(cim, s)
where not exists (select 1 from public.szavazas_kategoriak);
