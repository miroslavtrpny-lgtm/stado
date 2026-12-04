-- v1.6.2: smazání investora/klienta s účtem nenechá „sirotčí“ přihlášení
-- a) osoba se smaže → účet s druhou vazbou se jen odpojí, jinak se smaže celý profil
-- b) smazaný profil člena → smaže se i jeho přihlášení (auth.users)
create or replace function pred_smazanim_osoby() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'investori' then
    delete from profily where investor_id = old.id and klient_id is null and role = 'clen';
    update profily set investor_id = null where investor_id = old.id;
  else
    delete from profily where klient_id = old.id and investor_id is null and role = 'clen';
    update profily set klient_id = null where klient_id = old.id;
  end if;
  return old;
end $$;
drop trigger if exists pred_smazanim_osoby on investori;
create trigger pred_smazanim_osoby before delete on investori for each row execute function pred_smazanim_osoby();
drop trigger if exists pred_smazanim_osoby on klienti;
create trigger pred_smazanim_osoby before delete on klienti for each row execute function pred_smazanim_osoby();

create or replace function po_smazani_profilu() returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  if old.role = 'clen' then delete from auth.users where id = old.user_id; end if;
  return old;
end $$;
drop trigger if exists po_smazani_profilu on profily;
create trigger po_smazani_profilu after delete on profily for each row execute function po_smazani_profilu();

revoke all on function pred_smazanim_osoby(), po_smazani_profilu() from public, anon, authenticated;
