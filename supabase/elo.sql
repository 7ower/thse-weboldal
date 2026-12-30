-- =====================================================================
--  Taktaharkányi SE – élő meccsközvetítés (Supabase)
--  Futtatás: Supabase → SQL Editor → New query → ezt az egészet
--  bemásolni → Run. Többször is lefuttatható (nem töröl adatot).
--  Ugyanabban a projektben fut, mint a Sportbál fotófala.
-- =====================================================================

-- ---------- Közvetítők (akik belépve kezelhetik a meccset) ----------
create table if not exists public.elo_kozvetitok (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.elo_kozvetitok enable row level security;

create or replace function public.elo_kozvetito_e()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.elo_kozvetitok where user_id = auth.uid());
$$;

-- ---------- Mérkőzések ----------
create sequence if not exists public.elo_valtozat_seq;

create table if not exists public.elo_meccsek (
  id           uuid primary key,
  fordulo      int,                                  -- bajnoki forduló; üres: felkészülési / próba
  cim          text not null default '' check (char_length(cim) <= 80),
  hazai        text not null check (char_length(hazai) between 1 and 60),
  vendeg       text not null check (char_length(vendeg) between 1 and 60),
  kezdes       timestamptz,                          -- kiírt kezdési időpont
  helyszin     text not null default '' check (char_length(helyszin) <= 100),
  lathato      boolean not null default false,       -- megjelenik-e a weboldalon
  fazis        text not null default 'elott' check (fazis in ('elott','1','szunet','2','vege')),
  f1_kezdet    timestamptz,
  f2_kezdet    timestamptz,
  vege_ido     timestamptz,
  felido_perc  int not null default 45 check (felido_perc between 5 and 45),
  kezdo        jsonb not null default '[]' check (jsonb_typeof(kezdo) = 'array' and pg_column_size(kezdo) < 8000),
  cserepad     jsonb not null default '[]' check (jsonb_typeof(cserepad) = 'array' and pg_column_size(cserepad) < 8000),
  valtozat     bigint not null default 0,
  letrehozva   timestamptz not null default now()
);
alter table public.elo_meccsek enable row level security;

-- ---------- Események ----------
create table if not exists public.elo_esemenyek (
  id        uuid primary key,
  meccs_id  uuid not null references public.elo_meccsek(id) on delete cascade,
  tipus     text not null check (tipus in ('gol','sarga','piros','csere','ziccer','kapufa','vedes','tizenegyes','komment')),
  csapat    text check (csapat in ('thse','ellenfel')),   -- gólnál: amelyik csapat javára számít
  jatekos   text check (char_length(jatekos) <= 60),      -- cserénél: aki lejön
  jatekos2  text check (char_length(jatekos2) <= 60),     -- gólnál: gólpassz; cserénél: aki beáll
  perc      int not null check (perc between 0 and 130),
  plusz     int not null default 0 check (plusz between 0 and 30),
  ongol     boolean not null default false,
  bunteto   boolean not null default false,
  szoveg    text check (char_length(szoveg) <= 280),
  ido       timestamptz not null default now()
);
create index if not exists elo_esemenyek_meccs_idx on public.elo_esemenyek (meccs_id);
alter table public.elo_esemenyek enable row level security;

-- ---------- Szurkolás-számláló (külön, hogy ne számítson változásnak) ----------
create table if not exists public.elo_szurkolas (
  meccs_id uuid primary key references public.elo_meccsek(id) on delete cascade,
  db       bigint not null default 0
);
alter table public.elo_szurkolas enable row level security;

-- ---------- Változatszám: ebből tudja az oldal, hogy van-e új adat ----------
create or replace function public.elo_meccs_valtozott()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.valtozat := nextval('public.elo_valtozat_seq');
  return new;
end;
$$;
drop trigger if exists elo_meccs_valtozott on public.elo_meccsek;
create trigger elo_meccs_valtozott before insert or update on public.elo_meccsek
  for each row execute function public.elo_meccs_valtozott();

create or replace function public.elo_esemeny_valtozott()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op <> 'INSERT' then
    update public.elo_meccsek set valtozat = 0 where id = old.meccs_id;
  end if;
  if tg_op <> 'DELETE' then
    update public.elo_meccsek set valtozat = 0 where id = new.meccs_id;
  end if;
  return null;
end;
$$;
drop trigger if exists elo_esemeny_valtozott on public.elo_esemenyek;
create trigger elo_esemeny_valtozott after insert or update or delete on public.elo_esemenyek
  for each row execute function public.elo_esemeny_valtozott();

-- ---------- Jogok: a táblákhoz csak a közvetítők férnek hozzá ----------
drop policy if exists "elo_kozvetitok_sajat" on public.elo_kozvetitok;
create policy "elo_kozvetitok_sajat" on public.elo_kozvetitok
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "elo_meccsek_kozvetito" on public.elo_meccsek;
create policy "elo_meccsek_kozvetito" on public.elo_meccsek
  for all to authenticated using (public.elo_kozvetito_e()) with check (public.elo_kozvetito_e());
drop policy if exists "elo_esemenyek_kozvetito" on public.elo_esemenyek;
create policy "elo_esemenyek_kozvetito" on public.elo_esemenyek
  for all to authenticated using (public.elo_kozvetito_e()) with check (public.elo_kozvetito_e());

revoke all on public.elo_kozvetitok, public.elo_meccsek, public.elo_esemenyek, public.elo_szurkolas from anon, authenticated;
revoke all on sequence public.elo_valtozat_seq from anon, authenticated;
grant select on public.elo_kozvetitok to authenticated;
grant select, insert, update, delete on public.elo_meccsek, public.elo_esemenyek to authenticated;

-- ---------- Nyilvános olvasás (csak függvényen keresztül) ----------
create or replace function public.elo_meccs_json(m public.elo_meccsek)
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(m) - 'letrehozva' || jsonb_build_object(
    'esemenyek', coalesce((
      select jsonb_agg(to_jsonb(e) - 'meccs_id' order by e.perc, e.plusz, e.ido)
      from public.elo_esemenyek e where e.meccs_id = m.id), '[]'::jsonb));
$$;

-- A weboldalon látható meccsek: hamarosan kezdődő (24 órán belül), élő, vagy 8 napon belül véget ért.
-- Ha valaki elfelejti lezárni a meccset, 5 óra után magától eltűnik.
create or replace function public.elo_most()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('most', now(), 'meccsek', coalesce(
    (select jsonb_agg(public.elo_meccs_json(m) order by coalesce(m.f1_kezdet, m.kezdes) desc)
     from public.elo_meccsek m
     where m.lathato and (
       (m.fazis = 'elott' and m.kezdes between now() - interval '3 hours' and now() + interval '24 hours')
       or (m.fazis in ('1','szunet','2') and m.f1_kezdet > now() - interval '5 hours')
       or (m.fazis = 'vege' and m.vege_ido > now() - interval '8 days')
     )), '[]'::jsonb));
$$;

-- Egy meccs követése. Ha nincs változás p_valtozat óta, csak pár bájt a válasz.
-- A nem látható (próba) meccs is követhető a saját linkjén.
create or replace function public.elo_allapot(p_id uuid, p_valtozat bigint default 0)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'most', now(),
    'van', m.id is not null,
    'szurkolas', coalesce((select db from public.elo_szurkolas s where s.meccs_id = p_id), 0),
    'meccs', case when m.id is not null and m.valtozat <> coalesce(p_valtozat, 0) then public.elo_meccs_json(m) end)
  from (select 1) x left join public.elo_meccsek m on m.id = p_id;
$$;

-- Szurkolás gomb: egyszerre legfeljebb 20, csak a meccs napján
create or replace function public.elo_szurkol(p_id uuid, p_db int)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if not exists (select 1 from public.elo_meccsek where id = p_id
                 and (fazis <> 'vege' or vege_ido > now() - interval '12 hours')) then
    return 0;
  end if;
  insert into public.elo_szurkolas (meccs_id, db) values (p_id, greatest(1, least(coalesce(p_db, 1), 20)))
  on conflict (meccs_id) do update set db = public.elo_szurkolas.db + excluded.db
  returning db into v;
  return v;
end;
$$;

revoke all on function public.elo_meccs_json(public.elo_meccsek) from public, anon, authenticated;
revoke all on function public.elo_meccs_valtozott() from public, anon, authenticated;
revoke all on function public.elo_esemeny_valtozott() from public, anon, authenticated;
revoke all on function public.elo_most() from public;
revoke all on function public.elo_allapot(uuid, bigint) from public;
revoke all on function public.elo_szurkol(uuid, int) from public;
grant execute on function public.elo_kozvetito_e() to anon, authenticated;
grant execute on function public.elo_most() to anon, authenticated;
grant execute on function public.elo_allapot(uuid, bigint) to anon, authenticated;
grant execute on function public.elo_szurkol(uuid, int) to anon, authenticated;

notify pgrst, 'reload schema';
