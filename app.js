(() => {
  const C = window.CONFIG;
  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const BASE = DEMO ? "" : C.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/";
  const H = DEMO ? {} : { apikey: C.SUPABASE_ANON_KEY, Authorization: "Bearer " + C.SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  const $ = (id) => document.getElementById(id);
  const enc = encodeURIComponent;

  let people = [];      // participants
  let items = {};       // cle -> item
  let me = localStorage.getItem("na-me") || "";
  let currentDayIndex = 0;  // index du jour courant pour le planning
  let extraCars = JSON.parse(localStorage.getItem("na-extraCars") || "{}");  // voitures créées par l'utilisateur

  // ---------- Dates ----------
  const d = (iso) => new Date(iso + "T12:00:00");
  const fmt = (iso, o) => d(iso).toLocaleDateString("fr-FR", o);
  const court = (iso) => fmt(iso, { weekday: "short", day: "numeric" });
  const long = (iso) => fmt(iso, { weekday: "long", day: "numeric", month: "long" });
  const JOURS = Object.keys(C.REPAS);
  const plur = (n, m) => n + " " + m + (n > 1 ? "s" : "");

  // ---------- Stockage (Supabase ou démo locale) ----------
  const demo = {
    get: () => JSON.parse(localStorage.getItem("na-demo3") || '{"people":[],"items":[]}'),
    set: (s) => localStorage.setItem("na-demo3", JSON.stringify(s)),
  };
  async function req(path, opts = {}) {
    const r = await fetch(BASE + path, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
    if (!r.ok) throw new Error("Erreur serveur (" + r.status + ")");
    return r.status === 204 || r.headers.get("content-length") === "0" ? null : r.json().catch(() => null);
  }
  const api = {
    async load() {
      if (DEMO) return demo.get();
      const [p, i] = await Promise.all([req("participants?select=*&order=created_at.asc"), req("items?select=*&order=created_at.asc")]);
      return { people: p, items: i };
    },
    async addPerson(nom) {
      const row = { nom, nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null };
      if (DEMO) { const s = demo.get(); if (!s.people.some((p) => p.nom === nom)) s.people.push(row); demo.set(s); return; }
      await req("participants", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(row) });
    },
    async patchPerson(nom, f) {
      if (DEMO) { const s = demo.get(); Object.assign(s.people.find((p) => p.nom === nom), f); demo.set(s); return; }
      await req("participants?nom=eq." + enc(nom), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(f) });
    },
    async delPerson(nom) {
      if (DEMO) { const s = demo.get(); s.people = s.people.filter((p) => p.nom !== nom); demo.set(s); return; }
      await req("participants?nom=eq." + enc(nom), { method: "DELETE" });
    },
    async toggle(it, nom) {
      if (DEMO) {
        const s = demo.get(); let x = s.items.find((i) => i.cle === it.cle);
        if (!x) { x = { ...it, qui: [], propose_par: nom, created_at: new Date().toISOString() }; s.items.push(x); }
        x.qui = x.qui.includes(nom) ? x.qui.filter((n) => n !== nom) : [...x.qui, nom];
        demo.set(s); return;
      }
      await req("rpc/toggle_item", { method: "POST", body: JSON.stringify({ p_cle: it.cle, p_type: it.type, p_jour: it.jour || null, p_titre: it.titre, p_categorie: it.categorie || null, p_nom: nom }) });
    },
    async delItem(cle) {
      if (DEMO) { const s = demo.get(); s.items = s.items.filter((i) => i.cle !== cle); demo.set(s); return; }
      await req("items?cle=eq." + enc(cle), { method: "DELETE" });
    },
  };

  // ---------- Helpers UI ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function toast(msg) {
    const t = el("div", "toast", msg); document.body.append(t); setTimeout(() => t.remove(), 2200);
  }
  function needMe() {
    if (me) return false;
    toast("Choisis d'abord ton prénom en haut 👆");
    $("meSel").focus();
    return true;
  }
  async function act(fn) {
    try { await fn(); } catch (e) { toast(e.message); }
    await refresh();
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).slice(0, 12);
  const whoChips = (qui) => {
    const w = el("div", "who");
    if (!qui.length) w.append(el("span", "none", "Personne encore"));
    qui.forEach((n) => w.append(el("span", "chip" + (n === me ? " me" : ""), n)));
    return w;
  };
  function itemFor(seed) { return items[seed.cle] ? { ...seed, ...items[seed.cle] } : { ...seed, qui: [] }; }
  function voteBtn(it, label, cls) {
    const on = it.qui.includes(me);
    const b = el("button", "vote " + (cls || "") + (on ? " on" : ""), label(on, it.qui.length));
    // Ajouter un tooltip descriptif selon le type d'item
    if (it.type === "repas") {
      b.title = "Clique pour indiquer que tu peux préparer ce repas";
    } else if (it.type === "activite") {
      b.title = "Clique pour montrer ton intérêt pour cette activité";
    } else if (it.type === "apport") {
      b.title = "Clique pour indiquer que tu apportes ça";
    }
    b.onclick = () => { if (needMe()) return; act(() => api.toggle(it, me)); };
    return b;
  }
  function delBtn(it) {
    if (!items[it.cle] || items[it.cle].propose_par !== me || it.seed) return null;
    const x = el("button", "x", "✕"); x.title = "Supprimer ma proposition";
    x.onclick = () => act(() => api.delItem(it.cle));
    return x;
  }

  // ---------- Barre « Tu es » ----------
  function renderMe() {
    const s = $("meSel"); s.replaceChildren();
    s.append(new Option("— Choisis ou ajoute ton nom —", ""));
    people.forEach((p) => s.append(new Option(p.nom, p.nom)));
    s.append(new Option("➕ Nouveau nom", "__new"));
    if (me && !people.some((p) => p.nom === me)) me = "";
    s.value = me;
    $("newBox").hidden = s.value !== "__new";
  }
  $("meSel").onchange = (e) => {
    const v = e.target.value;
    $("newBox").hidden = v !== "__new";
    if (v === "__new") { $("newName").focus(); return; }
    me = v; localStorage.setItem("na-me", me); render();
  };
  async function addMe() {
    const nom = $("newName").value.trim().slice(0, 40);
    if (!nom) return;
    me = nom; localStorage.setItem("na-me", me);
    $("newName").value = "";
    await act(() => api.addPerson(nom));
    toast("Bienvenue " + nom + " 🎉");
  }
  $("newOk").onclick = addMe;
  $("newName").onkeydown = (e) => { if (e.key === "Enter") addMe(); };

  // ---------- Qui vient ----------
  function renderQui() {
    const N = C.NUITS;
    const parNuit = N.map((n) => people.filter((p) => p.nuits.includes(n)).reduce((s, p) => s + p.nb_personnes, 0));
    const litsNuit = N.map((n) => people.filter((p) => p.nuits.includes(n)).reduce((s, p) => s + p.couchages, 0));

    // Stats
    const stats = $("stats");
    if (stats) {
      stats.replaceChildren();
      const s1 = el("div", "stat"); s1.append(el("b", null, people.reduce((s, p) => s + p.nb_personnes, 0)), el("span", null, "Personnes"));
      const s2 = el("div", "stat"); s2.append(el("b", null, Math.max(0, ...parNuit)), el("span", null, "Max une nuit"));
      const s3 = el("div", "stat"); s3.append(el("b", null, people.reduce((s, p) => s + p.couchages, 0)), el("span", null, "Matelas"));
      const s4 = el("div", "stat"); s4.append(el("b", null, people.filter((p) => p.navette).length), el("span", null, "Navettes"));
      stats.append(s1, s2, s3, s4);
    }

    // Grille
    const g = $("grid"); if (!g) return;
    g.replaceChildren();
    const th = el("thead"); const hr = el("tr");
    hr.append(el("th", "nm", ""));
    N.forEach((n) => hr.append(el("th", null, "🌙 " + court(n))));
    ["Matelas", "Duvet", "Virement boisson", "Voiture"].forEach((h) => hr.append(el("th", null, h)));
    th.append(hr); g.append(th);

    const tb = el("tbody");
    if (!people.length) {
      const tr = el("tr"); const td = el("td", "nm", "Personne encore — sois le premier en choisissant « Nouveau nom » 👆");
      td.colSpan = N.length + 5; tr.append(td); tb.append(tr);
    }
    people.forEach((p) => {
      const mine = p.nom === me;
      const tr = el("tr", mine ? "mine" : "");
      const nm = el("td", "nm");

      // Ajouter la photo/avatar
      const avatarImg = el("img");
      avatarImg.src = getAvatarUrl(p.nom);
      avatarImg.alt = p.nom;
      avatarImg.className = "avatar";
      nm.append(avatarImg);

      // Ajouter le nom avec bouton supprimer si nécessaire
      const nameSpan = el("div", "nameContainer");
      nameSpan.append(document.createTextNode(p.nom));
      if (mine) {
        const x = el("button", "x", "✕"); x.title = "Retirer ma ligne";
        x.onclick = () => { if (window.confirm("Retirer " + p.nom + " de la liste ?")) act(() => api.delPerson(p.nom)); };
        nameSpan.append(" ", x);
      }
      nm.append(nameSpan);
      tr.append(nm);
      const cell = (txt, cls, onClick, title) => {
        const td = el("td"); const b = el("button", "cell " + cls, txt);
        b.title = title || ""; b.disabled = !mine;
        b.onclick = onClick; td.append(b); return td;
      };
      N.forEach((n) => {
        const on = p.nuits.includes(n);
        tr.append(cell(on ? "🌙" : "", on ? "yes" : "", () => {
          const nuits = on ? p.nuits.filter((x) => x !== n) : [...p.nuits, n].sort();
          act(() => api.patchPerson(p.nom, { nuits }));
        }, "Nuit du " + long(n)));
      });
      tr.append(cell(p.couchages ? p.couchages + " pl." : "", p.couchages ? "opt yes" : "",
        () => act(() => api.patchPerson(p.nom, { couchages: (p.couchages + 1) % 5 })), "Places de matelas"));
      tr.append(cell(p.duvet ? "✓" : "", p.duvet ? "opt yes" : "",
        () => act(() => api.patchPerson(p.nom, { duvet: !p.duvet })), "Duvet personnel"));
      const bo = { a_payer: ["⏳", "topay"], paye: ["✅", "paid"], non: ["✖", ""] }[p.boissons];
      const next = { a_payer: "paye", paye: "non", non: "a_payer" }[p.boissons];
      tr.append(cell(bo[0], bo[1], () => act(() => api.patchPerson(p.nom, { boissons: next })), "Cagnotte : à payer → payé → non"));

      // Colonne Voiture avec 4 boutons
      const carCell = el("td", "carButtons");
      const carNames = ["car1", "car2", "car3", "car4"];
      carNames.forEach((carId) => {
        const btn = el("button", p.voiture === carId ? "carBtn selected" : "carBtn", CARS[carId].nom.split(" ")[1]);
        btn.disabled = !mine;
        btn.onclick = () => act(() => api.patchPerson(p.nom, { voiture: p.voiture === carId ? null : carId }));
        carCell.append(btn);
      });
      tr.append(carCell);
      tb.append(tr);
    });
    g.append(tb);

    if (people.length) {
      const tf = el("tfoot"); const r = el("tr");
      r.append(el("td", "nm", "Total"));
      N.forEach((n, i) => {
        const td = el("td");
        td.append(el("div", null, parNuit[i] + " pers."));
        if (parNuit[i]) td.append(el("div", litsNuit[i] >= parNuit[i] ? "ok" : "ko", "🛏️ " + litsNuit[i]));
        r.append(td);
      });
      tf.append(r); g.append(tf);
    }

    // Notes
    const mineP = people.find((p) => p.nom === me);
    const nc = $("noteCard");
    if (nc) { nc.hidden = !mineP; if (mineP && document.activeElement !== $("noteIn")) $("noteIn").value = mineP.note || ""; }
    const notes = people.filter((p) => p.note);
    const nl = $("notesList"); if (nl) { nl.replaceChildren(); nl.hidden = !notes.length;
      if (notes.length) {
        notes.forEach((p) => { const r = el("div", "noteline"); r.append(el("b", null, p.nom)); r.append(document.createTextNode(p.note)); nl.append(r); });
      }
    }
  }
  const noteOk = $("noteOk");
  if (noteOk) noteOk.onclick = () => { if (needMe()) return; act(() => api.patchPerson(me, { note: $("noteIn").value.trim() || null })).then(() => toast("Noté ✍️")); };

  // ---------- Planning ----------
  function activitesDe(jour) {
    return Object.values(items).filter((i) => i.type === "activite" && (i.jour || null) === jour);
  }
  function actRow(it) {
    const r = el("div", "act");
    const l = el("div", "l", it.titre);
    if (it.qui.length) l.append(el("small", null, it.qui.join(", ")));
    r.append(l);
    const right = el("div"); right.style.display = "flex"; right.style.gap = "8px"; right.style.alignItems = "center";
    right.append(voteBtn(it, (on, n) => (on ? "❤️ " : "🤍 ") + n));
    const x = delBtn(it); if (x) right.append(x);
    r.append(right);
    return r;
  }
  function addActivity(jour, input) {
    if (needMe()) return;
    const titre = input.value.trim().slice(0, 80); if (!titre) return;
    input.value = "";
    act(() => api.toggle({ cle: "act:" + (jour || "") + ":" + uid(), type: "activite", jour, titre }, me));
  }
  function renderPlanning() {
    const box = $("days"); if (!box) return;

    // Afficher un seul jour
    const j = JOURS[currentDayIndex];
    box.replaceChildren();
    const day = el("div", "day" + (j.endsWith("12-31") ? " nye" : ""));
    day.append(el("h3", null, long(j).replace(/^./, (c) => c.toUpperCase())));
    const pres = people.filter((p) => p.nuits.includes(j)).reduce((s, p) => s + p.nb_personnes, 0);
    day.append(el("div", "pres", C.NUITS.includes(j) ? "🌙 " + plur(pres, "personne") + " sur place" : "Jour du départ"));
    C.REPAS[j].forEach((slot) => {
      const it = itemFor({ cle: "repas:" + j + ":" + slot, type: "repas", jour: j, titre: slot, seed: true });
      const s = el("div", "slot"); const top = el("div", "top");
      top.append(el("span", "t", "🍽️ " + slot), voteBtn(it, (on) => (on ? "✔ Je m'en occupe" : "🙋 Je m'en occupe"), "go"));
      s.append(top, whoChips(it.qui));
      day.append(s);
    });
    const acts = activitesDe(j).sort((a, b) => b.qui.length - a.qui.length);
    if (acts.length) { const a = el("div", "slot"); acts.forEach((it) => a.append(actRow(it))); day.append(a); }
    const add = el("div", "add"); const inp = el("input"); inp.placeholder = "+ Activité ce jour-là"; inp.maxLength = 80;
    const ok = el("button", "btn light sm", "OK");
    ok.onclick = () => addActivity(j, inp); inp.onkeydown = (e) => { if (e.key === "Enter") addActivity(j, inp); };
    add.append(inp, ok); day.append(add);
    box.append(day);

    // Mettre à jour le label du jour courant
    const cd = $("currentDay");
    if (cd) cd.textContent = long(j).replace(/^./, (c) => c.toUpperCase());

    // Activités libres
    const seeds = (C.ACTIVITES || []).map((t) => itemFor({ cle: "act::" + t, type: "activite", jour: null, titre: t, seed: true }));
    const custom = activitesDe(null).filter((i) => !seeds.some((s) => s.cle === i.cle));
    const all = [...seeds, ...custom].sort((a, b) => b.qui.length - a.qui.length);
    const f = $("actFree"); if (!f) return;
    f.replaceChildren();
    all.forEach((it) => f.append(actRow(it)));
  }

  // Navigation entre les jours
  const prevDay = $("prevDay");
  if (prevDay) prevDay.onclick = () => { if (currentDayIndex > 0) { currentDayIndex--; render(); } };
  const nextDay = $("nextDay");
  if (nextDay) nextDay.onclick = () => { if (currentDayIndex < JOURS.length - 1) { currentDayIndex++; render(); } };
  const actFreeOk = $("actFreeOk");
  if (actFreeOk) actFreeOk.onclick = () => addActivity(null, $("actFreeIn"));
  const actFreeIn = $("actFreeIn");
  if (actFreeIn) actFreeIn.onkeydown = (e) => { if (e.key === "Enter") addActivity(null, $("actFreeIn")); };

  // ---------- Infos (statique) ----------
  function renderStatic() {
    document.title = C.TITRE;
    const titre = $("titre"); if (titre) titre.textContent = C.TITRE;
    const st = $("sous-titre"); if (st) st.textContent = C.SOUS_TITRE;
    const dspan = $("datesSpan"); if (dspan) dspan.textContent = "Du " + long(JOURS[0]) + " au " + long(JOURS[JOURS.length - 1]);
    const jours = Math.ceil((d(JOURS[0]) - new Date()) / 864e5);
    const cd = $("countdown"); if (cd) cd.textContent = jours > 1 ? "⏳ Encore " + jours + " jours !" : jours >= 0 ? "🎉 C'est maintenant !" : "";

    const L = C.LIEU;
    const gal = $("gallery");
    if (gal) {
      gal.replaceChildren();
      (L.photos || []).forEach((src) => {
        const img = el("img"); img.src = src; img.alt = "Photo du lieu"; img.loading = "lazy";
        img.onclick = () => { const lb = el("div", "lightbox"); const b = el("img"); b.src = src; lb.append(b); lb.onclick = () => lb.remove(); document.body.append(lb); };
        gal.append(img);
      });
      gal.hidden = !(L.photos || []).length;
    }
    const m = $("lieuMeta"); if (m) {
      m.replaceChildren();
      m.append(el("p", null, "📍 " + L.nom), el("p", null, L.hotes));
      const a1 = el("a", null, "🗺️ Itinéraire Google"); a1.href = `https://www.google.com/maps/dir/?api=1&destination=${L.lat},${L.lng}`; a1.target = "_blank"; a1.rel = "noopener";
      const a2 = el("a", null, "🌍 Voir en 3D Google Earth"); a2.href = `https://earth.google.com/web/@${L.lat},${L.lng},300a,1200d,35y,0h,45t,0r`; a2.target = "_blank"; a2.rel = "noopener";
      const p1 = el("p"); p1.append(a1); const p2 = el("p"); p2.append(a2); m.append(p1, p2);
    }
    const map = $("map"); if (map) map.src = `https://maps.google.com/maps?q=${L.lat},${L.lng}&t=k&z=16&output=embed`;

    const il = $("infosList"); if (il) {
      il.replaceChildren();
      C.INFOS.forEach(([ic, t, txt]) => { const x = el("div", "info"); x.append(el("div", "ic", ic), el("h3", null, t), el("p", null, txt)); il.append(x); });
    }
    const c = $("consignes"); if (c) {
      c.replaceChildren();
      C.CONSIGNES.forEach((t) => c.append(el("li", null, t)));
    }
  }

  // ---------- Boucle ----------
  function render() { renderMe(); renderQui(); renderCars(); renderPlanning(); }
  async function refresh() {
    try {
      const s = await api.load();
      people = s.people.map((p) => ({ ...p, nuits: p.nuits || [] }));
      items = {}; s.items.forEach((i) => { items[i.cle] = { ...i, qui: i.qui || [] }; });
      render();
    } catch (e) { toast(e.message); }
  }

  // --- Initialiser les participants démo + car-sharing ---
  const getAvatarUrl = (nom) => `https://ui-avatars.com/api/?name=${encodeURIComponent(nom)}&size=100&background=random&bold=true&rounded=true`;

  async function initDemoParticipants() {
    if (!DEMO) return;
    const defaultPeople = [
      { nom: "Arnault Hance", nb_personnes: 1, nuits: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: "Organisateur", voiture: "car1" },
      { nom: "Alexis Barlet", nb_personnes: 1, nuits: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: "Responsable sélection des boissons", voiture: "car4" },
      { nom: "Bastien Danyach", nb_personnes: 1, nuits: ["2026-12-31", "2027-01-01", "2027-01-02"], couchages: 0, duvet: true, navette: false, boissons: "a_payer", note: null, voiture: "car1" },
      { nom: "Bastien Fabre", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Boris Lautier", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Cécile Barlet", nb_personnes: 1, nuits: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"], couchages: 1, duvet: true, navette: false, boissons: "non", note: "Hôtesse", voiture: null },
      { nom: "Emma Lge", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Estelle Richard", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car2" },
      { nom: "Gabriel Sablayrolles", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car3" },
      { nom: "Hasnaa Elalaoui", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car1" },
      { nom: "Hugo Andrieux", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car2" },
      { nom: "Laurianne Mrc", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car3" },
      { nom: "Léonore Jactel", nb_personnes: 1, nuits: ["2026-12-31", "2027-01-01", "2027-01-02"], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Oriane Airaudi", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: "car1" },
      { nom: "Paul Mazeau", nb_personnes: 1, nuits: ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], couchages: 0, duvet: true, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Pierre-Antoine Boulat", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Vincent Gilles", nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null, voiture: null },
      { nom: "Yohann Biglia", nb_personnes: 1, nuits: ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], couchages: 1, duvet: false, navette: false, boissons: "a_payer", note: "Matelas 2 places", voiture: "car2" },
    ];
    const s = demo.get();
    // Toujours remplir avec la liste complète (réinitialisation)
    s.people = defaultPeople;
    demo.set(s);
  }

  // ---------- Car-sharing ----------
  const CARS = {
    car1: { nom: "Voiture Bastien D", conducteur: "Bastien D", lieu_depart: "Nice", capacity: 4, passagers: [] },
    car2: { nom: "Voiture Hugo", conducteur: "Hugo", lieu_depart: "Nice", capacity: 4, passagers: [] },
    car3: { nom: "Voiture Laurianne", conducteur: "Laurianne", lieu_depart: "Nice", capacity: 4, passagers: [] },
    car4: { nom: "Voiture Alexis", conducteur: "Alexis", lieu_depart: "Lyon", capacity: 4, passagers: [] },
  };

  function renderCars() {
    const box = $("carsBox");
    if (!box) return;
    box.replaceChildren();

    // Infos trajets
    const info = el("div", "carsInfo");
    info.append(el("p", null, "📍 Départ : Nice — Bastien, Hugo, Laurianne — Arrêt à Aix pour chercher Gabriel"));
    info.append(el("p", null, "📍 Départ : Lyon — Alexis (avec Cécile)"));
    const totalCars = Object.keys(CARS).length + Object.keys(extraCars).length;
    info.append(el("p", null, "🚗 " + totalCars + " voiture" + (totalCars > 1 ? "s" : "") + " organisée" + (totalCars > 1 ? "s" : "")));
    box.append(info);

    // Afficher les voitures
    const grid = el("div", "carsGrid");
    const allCars = { ...CARS, ...extraCars };
    Object.entries(allCars).forEach(([id, car]) => {
      const passengersInCar = people.filter((p) => p.voiture === id);
      const isFull = passengersInCar.length > 4;

      const card = el("div", isFull ? "carCard full" : "carCard");
      card.append(el("h3", null, car.nom));
      card.append(el("p", "carMeta", "Conducteur: " + car.conducteur));
      card.append(el("p", "carMeta", "Départ: " + car.lieu_depart));

      if (isFull) {
        const alert = el("div", "overCapacity");
        alert.append(el("span", null, "⚠️ Surcharge: " + passengersInCar.length + " pers. (max 4)"));
        card.append(alert);
      }

      const list = el("ul");
      if (passengersInCar.length) {
        passengersInCar.forEach((p) => {
          const li = el("li");
          li.append(p.nom === me ? el("strong", null, p.nom + (p.nb_personnes > 1 ? " ×" + p.nb_personnes : "")) : document.createTextNode(p.nom + (p.nb_personnes > 1 ? " ×" + p.nb_personnes : "")));
          list.append(li);
        });
      } else {
        list.append(el("li", "none", "Aucun passager assigné"));
      }
      card.append(list);
      grid.append(card);
    });
    box.append(grid);

    // Formulaire pour ajouter une voiture
    const addCarDiv = el("div", "addCarForm");
    addCarDiv.append(el("h3", null, "➕ Ajouter une voiture"));
    const form = el("div", "add");
    const nomInput = el("input"); nomInput.placeholder = "Nom de la voiture"; nomInput.id = "carNomInput";
    const condInput = el("input"); condInput.placeholder = "Conducteur"; condInput.id = "carCondInput";
    const lieuInput = el("input"); lieuInput.placeholder = "Lieu de départ"; lieuInput.id = "carLieuInput";
    const addBtn = el("button", "btn primary sm"); addBtn.textContent = "Ajouter"; addBtn.type = "button";
    addBtn.onclick = () => {
      const nom = nomInput.value.trim();
      const cond = condInput.value.trim();
      const lieu = lieuInput.value.trim();
      if (!nom || !cond || !lieu) { toast("Remplis tous les champs"); return; }
      const id = "extra_" + uid();
      extraCars[id] = { nom, conducteur: cond, lieu_depart: lieu, capacity: 4, passagers: [] };
      localStorage.setItem("na-extraCars", JSON.stringify(extraCars));
      nomInput.value = ""; condInput.value = ""; lieuInput.value = "";
      toast("Voiture ajoutée ! 🚗");
      render();
    };
    form.append(nomInput, condInput, lieuInput);
    addCarDiv.append(form);
    addCarDiv.append(addBtn);
    box.append(addCarDiv);
  }

  const demoBar = $("demoBar");
  if (demoBar) demoBar.hidden = !DEMO;
  renderStatic();
  render();
  initDemoParticipants();
  refresh();
  setInterval(() => { if (!document.hidden && !document.activeElement.matches("input")) refresh(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            toast("Mise à jour disponible. Refresh pour voir les changements.");
            setTimeout(() => window.location.reload(), 2000);
          }
        });
      });
    }).catch(() => {});
  }
})();
