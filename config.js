// ⚙️ Configuration — à remplir après avoir créé le projet Supabase
// (Supabase > Project Settings > API : "Project URL" et clé "anon public")
// Si les deux champs restent vides, le site tourne en mode démo (données sur ce navigateur uniquement).
window.CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",

  TITRE: "Nouvel An à Dreuille",
  SOUS_TITRE: "Quelques jours tous ensemble dans la grande maison de famille, avant et après le 31 🎉",

  // Nuits possibles (la date = le soir où l'on dort sur place)
  NUITS: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"],

  // Planning des repas : jour → créneaux
  REPAS: {
    "2026-12-29": ["Dîner"],
    "2026-12-30": ["Déjeuner", "Dîner"],
    "2026-12-31": ["Déjeuner", "Réveillon 🎆"],
    "2027-01-01": ["Brunch", "Dîner"],
    "2027-01-02": ["Déjeuner", "Dîner"],
    "2027-01-03": ["Déjeuner"],
  },

  // Idées d'activités proposées d'office (on vote d'un clic, chacun peut en ajouter)
  ACTIVITES: [
    "Balade autour du château 🏰",
    "Tournoi de jeux de société 🎲",
    "Blind test 🎵",
    "Loup-garou géant 🐺",
    "Brasero / feu de camp 🔥",
  ],

  // Suggestions de choses à ramener, par catégorie (chacun peut en ajouter)
  APPORTS: {
    "🎲 Jeux & ambiance": ["Jeux de société", "Enceinte Bluetooth", "Cotillons & chapeaux", "Guirlandes lumineuses"],
    "🧀 Repas": ["Appareil à raclette", "Fromages", "Pain & viennoiseries", "Desserts / gâteaux"],
    "🥂 Apéro & boissons": ["Chips & apéro", "Softs & jus", "Spiritueux"],
    "🧰 Matériel": ["Rallonges & multiprises", "Café & thermos"],
  },

  LIEU: {
    nom: "Dreuille, 03240 Cressanges (Allier)",
    hotes: "Dans la maison de famille de Cécile, qui nous accueille avec Alexis",
    lat: 46.445161,
    lng: 3.181186,
    photos: [], // ex. ["photos/maison.jpg"] — fichiers à mettre dans le dossier photos/
  },

  BOISSONS: {
    montant: 36,
    detail: "28 bouteilles + 1 magnum choisis par Alexis (6 bulles, 12 blancs, 10 rouges) et une tireuse avec 60 L de bière.",
    paiement: "À envoyer à Alexis par Wero ou virement (coordonnées dans le groupe Messenger).",
  },

  INFOS: [
    ["📅", "Dates", "Arrivée possible dès le mardi 29 décembre, retour au plus tard le dimanche 3 janvier (plutôt samedi après-midi ou dimanche)."],
    ["🌾", "C'est (un peu) paumé", "La maison est au milieu de nulle part, c'est ce qui fait son charme. Besoin qu'on vienne te chercher à la gare ? Coche 🚗 dans « Qui vient »."],
    ["🛏️", "Couchages", "On recense les lits : indique ton matelas gonflable (1 ou 2 places) et pense à ton duvet et ton oreiller."],
    ["🎲", "Programme", "Profiter de la maison, des jeux, des bons repas et des activités ensemble. Vote et propose dans l'onglet Planning !"],
  ],

  CONSIGNES: [
    "Ramène des jeux de société 🎲",
    "Duvet, oreiller et, si possible, un matelas gonflable 🛏️",
    "De quoi manger et boire à partager (note-le dans « Je ramène » pour éviter les doublons)",
    "Il y a un château juste à côté : on reste classe et on se tient bien 🏰",
    "Le papa de Cécile sera avec nous, soyez adorables (il l'est !) 💛",
  ],
};
