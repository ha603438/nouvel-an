-- À coller dans Supabase > SQL Editor > New query, puis "Run"
-- (repart de zéro : supprime les anciennes tables si elles existent)
drop function if exists public.toggle_item;
drop table if exists public.items;
drop table if exists public.participants;

-- Une ligne par personne (ou par couple : « Julie & Max »)
create table public.participants (
  nom          text primary key check (char_length(nom) between 1 and 40),
  created_at   timestamptz not null default now(),
  nb_personnes int  not null default 1 check (nb_personnes between 1 and 10),
  nuits        text[] not null default '{}',   -- nuits présentes, ex. {2026-12-30,2026-12-31}
  couchages    int  not null default 0 check (couchages between 0 and 10), -- places de matelas apportées
  duvet        boolean not null default false,
  navette      boolean not null default false, -- besoin qu'on vienne me chercher
  boissons     text not null default 'a_payer' check (boissons in ('a_payer', 'paye', 'non')),
  note         text check (char_length(note) <= 200)
);

-- Tout ce sur quoi on clique : apports, repas, activités
create table public.items (
  cle         text primary key,
  created_at  timestamptz not null default now(),
  type        text not null check (type in ('apport', 'repas', 'activite')),
  jour        text,
  titre       text not null check (char_length(titre) between 1 and 80),
  categorie   text,
  qui         text[] not null default '{}',     -- qui ramène / cuisine / vote
  propose_par text
);

alter table public.participants enable row level security;
alter table public.items        enable row level security;

-- Entre amis : accès libre sans compte
create policy "p_all" on public.participants for all to anon using (true) with check (true);
create policy "i_all" on public.items        for all to anon using (true) with check (true);

-- Ajoute / retire un prénom sur un item (crée l'item s'il n'existe pas encore)
create function public.toggle_item(p_cle text, p_type text, p_jour text, p_titre text, p_categorie text, p_nom text)
returns void language sql as $$
  insert into public.items (cle, type, jour, titre, categorie, qui, propose_par)
  values (p_cle, p_type, p_jour, p_titre, p_categorie, array[p_nom], p_nom)
  on conflict (cle) do update set qui =
    case when p_nom = any(items.qui) then array_remove(items.qui, p_nom)
         else array_append(items.qui, p_nom) end;
$$;
grant execute on function public.toggle_item to anon;
