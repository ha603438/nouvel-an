// ⚙️ Configuration — à remplir après avoir créé le projet Supabase
// (Supabase > Project Settings > API : "Project URL" et clé "anon public")
// Si les deux champs restent vides, le site fonctionne en mode démo
// (données enregistrées uniquement sur ton navigateur).
window.CONFIG = {
  SUPABASE_URL: "",       // ex. "https://abcdefgh.supabase.co"
  SUPABASE_ANON_KEY: "",  // ex. "eyJhbGciOi..."

  TITRE: "Nouvel An à Dreuille",
  SOUS_TITRE: "Quelques jours tous ensemble dans la grande maison de famille, avant et après le 31 🎉",

  // Jours possibles d'arrivée / de départ (AAAA-MM-JJ)
  JOURS: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"],

  LIEU: {
    nom: "Dreuille, 03240 Cressanges (Allier)",
    hotes: "Chez la famille de Cécile, qui nous accueille avec Alexis",
    lat: 46.445161,
    lng: 3.181186,
    // Photos de la maison : mets les fichiers dans le dossier photos/ et liste-les ici
    photos: [], // ex. ["photos/maison.jpg", "photos/salon.jpg"]
  },

  // Photos des participants (optionnel) : photos/prenom.jpg, clé = prénom tel que saisi
  PHOTOS_PARTICIPANTS: {}, // ex. { "Paul": "photos/paul.jpg" }

  BOISSONS: {
    montant: 36,
    detail: "28 bouteilles + 1 magnum (6 bulles, 12 blancs, 10 rouges, 1 magnum de rouge) sélectionnées par Alexis, plus une tireuse avec 60 L de bière.",
    paiement: "À envoyer à Alexis par Wero ou virement (coordonnées dans le groupe Messenger).",
  },

  INFOS: [
    ["📅", "Dates", "Arrivée possible dès le mardi 29 décembre. Retour au plus tard le dimanche 3 janvier, plutôt le samedi après-midi ou le dimanche, chacun s'organise."],
    ["🌾", "C'est (un peu) paumé", "La maison est au milieu de nulle part, c'est ce qui fait son charme. Faites le plein et prévoyez votre trajet ; si tu as besoin qu'on vienne te chercher (gare, covoit'), coche-le dans le formulaire."],
    ["🛏️", "Couchages", "On recense les lits : indique si tu viens avec un matelas gonflable (1 ou 2 places) et pense à ton duvet et ton oreiller."],
    ["🎲", "Programme", "Profiter de la maison, des jeux de société, de bons repas et d'activités tous ensemble. On construit le programme ensemble : partagez vos idées dans le groupe !"],
  ],

  CONSIGNES: [
    "Ramène des jeux de société 🎲",
    "Prévois de quoi manger et boire à partager (indique-le dans le formulaire pour éviter les doublons)",
    "Duvet, oreiller et, si possible, un matelas gonflable",
    "Il y a un château juste à côté : on reste classe et on se tient bien 🏰",
    "Le papa de Cécile sera avec nous, soyez adorables (il l'est !)",
  ],
};
