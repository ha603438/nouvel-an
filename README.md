# Nouvel An — Qui vient ?

PWA statique (GitHub Pages) + base Supabase gratuite. Tes invités n'ont besoin d'aucun compte.

## 1. Base de données (Supabase, ~5 min)
1. Crée un compte sur https://supabase.com, puis **New project** (région : Europe, plan Free).
2. **SQL Editor > New query** : colle le contenu de `supabase.sql` et clique sur **Run**.
3. **Project Settings > API** : copie la **Project URL** et la clé **anon public**, puis colle-les dans `config.js`.
   (La clé anon est faite pour être publique, ce n'est pas un secret.)

## 2. Mise en ligne (GitHub Pages, ~5 min)
1. Sur GitHub, crée un dépôt public (ex. `nouvel-an`) et ajoute tous les fichiers de ce dossier à sa racine.
2. **Settings > Pages > Source : Deploy from a branch**, puis sélectionne `main` et `/ (root)`, et clique sur **Save**.
3. Au bout d'une minute environ, le site est en ligne sur `https://<ton-pseudo>.github.io/nouvel-an/`. C'est ce lien que tu partages.

## Personnaliser
Tout le contenu (titre, dates, lieu, infos, consignes, cagnotte) se modifie dans `config.js`.

**Photos** : dépose les fichiers dans `photos/`, puis :
- pour le lieu : `LIEU.photos: ["photos/maison.jpg", ...]` ;
- pour les participants (optionnel) : `PHOTOS_PARTICIPANTS: { "Paul": "photos/paul.jpg" }`. La clé doit être le prénom saisi dans le formulaire. Sans photo, la personne a une pastille avec son initiale.

## Bon à savoir
- Le site est public pour quiconque a le lien (il n'est pas indexé par les moteurs de recherche), et le dépôt GitHub est public lui aussi : n'y mets ni numéro de téléphone ni RIB.
- Sans configuration Supabase, le site tourne en **mode démo** : les données restent dans ton navigateur.
- Toute personne qui a le lien peut ajouter, modifier ou supprimer une inscription. C'est fait exprès, pour rester simple entre amis.
- La page se met à jour toute seule toutes les 20 s.
- Sur téléphone, tes invités peuvent l'installer : « Ajouter à l'écran d'accueil ».
- Un projet Supabase gratuit est mis en pause après 7 jours sans aucune activité. Ouvre le site de temps en temps, ou relance le projet depuis le tableau de bord Supabase.
