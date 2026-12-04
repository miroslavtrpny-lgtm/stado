-- v1.7: partneři (firmy pro nákup bytů, dohazovači) s odměnami za obchody, jejich účty a úkoly.
-- Člen dál vidí jen sebe (žádné pořadí ostatních); Dostihy jen admin.
begin;

create table if not exists partneri (
  id uuid primary key default gen_random_uuid(),
  jmeno text not null default '',
  prijmeni text not null default '',
  nazev_firmy text,
  ico text,
  email text,
  telefon text,
  stitky text[] not null default '{}',
  poznamky text,
  kun text,
  created_at timestamptz not null default now()
);

create table if not exists odmeny (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partneri(id) on delete cascade,
  popis text not null,
  byt_id uuid references byty(id) on delete set null,
  investor_id uuid references investori(id) on delete set null,
  klient_id uuid references klienti(id) on delete set null,
  zaklad numeric,
  procento numeric,
  castka numeric not null default 0,
  datum date,
  vyplaceno boolean not null default false,
  datum_vyplaty date,
  poznamka text,
  created_at timestamptz not null default now()
);

alter table byty add column if not exists partner_id uuid references partneri(id) on delete set null;
alter table investori add column if not exists partner_id uuid references partneri(id) on delete set null;
alter table klienti add column if not exists partner_id uuid references partneri(id) on delete set null;
alter table ukoly add column if not exists partner_id uuid references partneri(id) on delete cascade;
alter table profily add column if not exists partner_id uuid unique references partneri(id) on delete cascade;

-- úkol patří právě jednomu člověku, účet má aspoň jednu vazbu (teď i na partnera)
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'ukoly'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%klient_id%' loop
    execute format('alter table ukoly drop constraint %I', c);
  end loop;
  for c in select conname from pg_constraint where conrelid = 'profily'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%klient_id%' loop
    execute format('alter table profily drop constraint %I', c);
  end loop;
end $$;
alter table ukoly add constraint ukoly_jedna_osoba check (num_nonnulls(investor_id, klient_id, partner_id) = 1);
alter table profily add constraint profily_vazba check (role = 'admin' or num_nonnulls(investor_id, klient_id, partner_id) >= 1);

-- zámek jako u ostatních tabulek: jen admin
do $$
declare t text;
begin
  foreach t in array array['partneri','odmeny'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "admin" on %I', t);
    execute format('create policy "admin" on %I for all to authenticated using (je_admin()) with check (je_admin())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

create or replace function moje_partner_id() returns uuid language sql stable security definer set search_path = public as $$
  select partner_id from profily where user_id = auth.uid() and aktivni;
$$;

-- portál: přidány části partnera (odměny bez poznámky, byty na jeho firmu jen název + fáze, jména přivedených)
create or replace function moje_data() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  inv uuid := moje_investor_id();
  kl uuid := moje_klient_id();
  par uuid := moje_partner_id();
begin
  if inv is null and kl is null and par is null then return null; end if;
  return jsonb_build_object(
    'investor', (select to_jsonb(i) - 'poznamky' - 'stitky' - 'partner_id' from investori i where i.id = inv),
    'klient', (select to_jsonb(k) - 'poznamky' - 'stitky' - 'partner_id' from klienti k where k.id = kl),
    'pohyby', coalesce((select jsonb_agg(to_jsonb(p) - 'poznamka' order by p.datum) from pohyby p where p.investor_id = inv), '[]'::jsonb),
    'uvery', coalesce((select jsonb_agg(to_jsonb(u) - 'poznamka' order by u.created_at) from uvery u where u.klient_id = kl), '[]'::jsonb),
    'byty', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'nazev', b.nazev, 'adresa', b.adresa, 'mesto', b.mesto, 'dispozice', b.dispozice,
        'faze', b.faze, 'financovani', b.financovani, 'kupni_cena', b.kupni_cena, 'ostatni_naklady', b.ostatni_naklady,
        'reko_celkem', x.reko,
        'prodejni_cena', case when b.faze = 'prodano' then b.prodejni_cena end,
        'datum_koupe', b.datum_koupe,
        'datum_prodeje', case when b.faze = 'prodano' then b.datum_prodeje end,
        'moje_castka', x.moje,
        'ostatni_castka', case when x.moje > 0 then greatest(x.financovano, coalesce(b.kupni_cena,0) + coalesce(b.ostatni_naklady,0) + x.reko) - x.moje else 0 end,
        'kupce_nasla_firma', b.kupce_nasla_firma,
        'vyplata_klientovi', b.vyplata_klientovi,
        'vyplaceno_klientovi', coalesce(b.vyplaceno_klientovi, false)
      ) order by b.created_at)
      from byty b
      cross join lateral (
        select
          coalesce((select sum(n.castka) from naklady n where n.byt_id = b.id), 0) as reko,
          coalesce((select sum(a.castka) from alokace a where a.byt_id = b.id and a.investor_id = inv), 0) as moje,
          coalesce((select sum(a.castka) from alokace a where a.byt_id = b.id), 0) as financovano
      ) x
      where (inv is not null and exists (select 1 from alokace a where a.byt_id = b.id and a.investor_id = inv))
         or (kl is not null and b.financovani = 'klient' and b.klient_id = kl)
    ), '[]'::jsonb),
    'partner', (select to_jsonb(r) - 'poznamky' - 'stitky' from partneri r where r.id = par),
    'odmeny', coalesce((select jsonb_agg(to_jsonb(o) - 'poznamka' order by o.datum nulls last, o.created_at) from odmeny o where o.partner_id = par), '[]'::jsonb),
    'partner_byty', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'nazev', b.nazev, 'adresa', b.adresa, 'mesto', b.mesto, 'faze', b.faze) order by b.created_at)
      from byty b where par is not null and b.partner_id = par
    ), '[]'::jsonb),
    'privedeni', coalesce((
      select jsonb_agg(x.o order by x.poradi, x.created_at) from (
        select 0 as poradi, i.created_at, jsonb_build_object('jmeno',
          case when i.typ = 'po' and i.nazev_firmy is not null then i.nazev_firmy
               else coalesce(nullif(trim(i.jmeno || ' ' || i.prijmeni), ''), i.nazev_firmy, 'Bez jména') end, 'typ', 'investor') as o
        from investori i where par is not null and i.partner_id = par
        union all
        select 1, k.created_at, jsonb_build_object('jmeno', coalesce(nullif(trim(k.jmeno || ' ' || k.prijmeni), ''), 'Bez jména'), 'typ', 'klient')
        from klienti k where par is not null and k.partner_id = par
      ) x
    ), '[]'::jsonb)
  );
end $$;

create or replace function moje_ukoly() returns setof ukoly language sql stable security definer set search_path = public as $$
  select * from ukoly
  where (investor_id is not null and investor_id = moje_investor_id())
     or (klient_id is not null and klient_id = moje_klient_id())
     or (partner_id is not null and partner_id = moje_partner_id())
  order by coalesce(termin, '9999-12-31'), created_at;
$$;

create or replace function odevzdat_ukol(p_id uuid, p_poznamka text) returns void language plpgsql security definer set search_path = public as $$
begin
  update ukoly set stav = 'odevzdano', odevzdano_at = now(), poznamka_resitele = p_poznamka
  where id = p_id and stav in ('otevreno','vraceno')
    and ((investor_id is not null and investor_id = moje_investor_id())
      or (klient_id is not null and klient_id = moje_klient_id())
      or (partner_id is not null and partner_id = moje_partner_id()));
  if not found then raise exception 'Úkol nenalezen nebo už odevzdán'; end if;
end $$;

-- žádné pořadí pro členy: kdyby funkce z dřívějška existovala, zrušit
drop function if exists poradi();

-- smazání osoby s účtem: účet s jinou vazbou se jen odpojí, jinak se smaže (teď i partner)
create or replace function pred_smazanim_osoby() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'investori' then
    delete from profily where investor_id = old.id and klient_id is null and partner_id is null and role = 'clen';
    update profily set investor_id = null where investor_id = old.id;
  elsif tg_table_name = 'klienti' then
    delete from profily where klient_id = old.id and investor_id is null and partner_id is null and role = 'clen';
    update profily set klient_id = null where klient_id = old.id;
  else
    delete from profily where partner_id = old.id and investor_id is null and klient_id is null and role = 'clen';
    update profily set partner_id = null where partner_id = old.id;
  end if;
  return old;
end $$;
drop trigger if exists pred_smazanim_osoby on partneri;
create trigger pred_smazanim_osoby before delete on partneri for each row execute function pred_smazanim_osoby();

revoke all on function moje_partner_id(), pred_smazanim_osoby() from public, anon;
revoke all on function pred_smazanim_osoby() from authenticated;
grant execute on function moje_partner_id(), moje_data(), moje_ukoly(), odevzdat_ukol(uuid, text) to authenticated;

commit;

select (select count(*) from partneri) as partneri, (select count(*) from odmeny) as odmeny,
  (select count(*) from pg_constraint where conname in ('ukoly_jedna_osoba','profily_vazba')) as nove_kontroly;
