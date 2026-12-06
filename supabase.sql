-- À coller dans Supabase > SQL Editor > New query, puis "Run"

create table if not exists public.participants (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  nom          text not null check (char_length(nom) between 1 and 60),
  nb_personnes int  not null default 1 check (nb_personnes between 1 and 10),
  arrivee      date not null,
  depart       date not null,
  couchages    int  not null default 0 check (couchages between 0 and 10), -- places de couchage apportées
  duvet        boolean not null default false,
  navette      boolean not null default false, -- besoin qu'on vienne me chercher (gare, covoit')
  boissons     text not null default 'a_payer' check (boissons in ('a_payer', 'paye', 'non')),
  apporte      text check (char_length(apporte) <= 300),
  note         text check (char_length(note) <= 300),
  check (depart >= arrivee)
);

alter table public.participants enable row level security;

-- Entre amis : tout le monde (sans compte) peut lire, ajouter, modifier, supprimer
create policy "lecture"      on public.participants for select to anon using (true);
create policy "ajout"        on public.participants for insert to anon with check (true);
create policy "modification" on public.participants for update to anon using (true) with check (true);
create policy "suppression"  on public.participants for delete to anon using (true);
