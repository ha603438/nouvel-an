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
      const row = { nom, nb_personnes: 1, nuits: [], couchages: 0, duvet: false, navette: false, boissons: "a_payer", note: null };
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
    s.append(new Option("— choisis ton prénom —", ""));
    people.forEach((p) => s.append(new Option(p.nom, p.nom)));
    s.append(new Option("➕ Je ne suis pas dans la liste", "__new"));
    if (me && !people.some((p) => p.nom === me)) me = "";
    s.value = me;
    $("meHint").textContent = me ? "Salut " + me + " ! Clique directement sur les cases pour répondre." : "Choisis ton prénom, puis clique directement sur les cases pour répondre.";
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
    toast("Bienvenue " + nom + " 🎉 Coche tes nuits !");
  }
  $("newOk").onclick = addMe;
  $("newName").onkeydown = (e) => { if (e.key === "Enter") addMe(); };

  // ---------- Qui vient ----------
  function renderQui() {
    const N = C.NUITS;
    const parNuit = N.map((n) => people.filter((p) => p.nuits.includes(n)).reduce((s, p) => s + p.nb_personnes, 0));
    const litsNuit = N.map((n) => people.filter((p) => p.nuits.includes(n)).reduce((s, p) => s + p.couchages, 0));
    $("sPers").textContent = people.reduce((s, p) => s + p.nb_personnes, 0);
    $("sMax").textContent = Math.max(0, ...parNuit);
    $("sBeds").textContent = people.reduce((s, p) => s + p.couchages, 0);
    $("sNav").textContent = people.filter((p) => p.navette).length;

    const g = $("grid"); g.replaceChildren();
    const th = el("thead"); const hr = el("tr");
    hr.append(el("th", "nm", ""));
    N.forEach((n) => hr.append(el("th", null, "🌙 " + court(n))));
    ["👥", "🛏️", "🧸", "🚗", "🍷"].forEach((h) => hr.append(el("th", null, h)));
    th.append(hr); g.append(th);

    const tb = el("tbody");
    if (!people.length) {
      const tr = el("tr"); const td = el("td", "nm", "Personne encore — sois le premier en choisissant « Je ne suis pas dans la liste » 👆");
      td.colSpan = N.length + 6; tr.append(td); tb.append(tr);
    }
    people.forEach((p) => {
      const mine = p.nom === me;
      const tr = el("tr", mine ? "mine" : "");
      const nm = el("td", "nm", p.nom);
      if (mine) {
        const x = el("button", "x", "✕"); x.title = "Retirer ma ligne";
        x.onclick = () => { if (window.confirm("Retirer " + p.nom + " de la liste ?")) act(() => api.delPerson(p.nom)); };
        nm.append(" ", x);
      }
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
      tr.append(cell(p.nb_personnes > 1 ? "×" + p.nb_personnes : "1", p.nb_personnes > 1 ? "opt yes" : "",
        () => act(() => api.patchPerson(p.nom, { nb_personnes: p.nb_personnes >= 6 ? 1 : p.nb_personnes + 1 })), "Nombre de personnes (clique pour changer)"));
      tr.append(cell(p.couchages ? p.couchages + " pl." : "", p.couchages ? "opt yes" : "",
        () => act(() => api.patchPerson(p.nom, { couchages: (p.couchages + 1) % 5 })), "Places de matelas apportées : clique pour 0 → 1 → 2 → 3 → 4"));
      tr.append(cell(p.duvet ? "🧸" : "", p.duvet ? "opt yes" : "",
        () => act(() => api.patchPerson(p.nom, { duvet: !p.duvet })), "Duvet / oreiller"));
      tr.append(cell(p.navette ? "🚗" : "", p.navette ? "warn yes" : "",
        () => act(() => api.patchPerson(p.nom, { navette: !p.navette })), "Besoin qu'on vienne me chercher"));
      const bo = { a_payer: ["⏳", "topay"], paye: ["✅", "paid"], non: ["✖", ""] }[p.boissons];
      const next = { a_payer: "paye", paye: "non", non: "a_payer" }[p.boissons];
      tr.append(cell(bo[0], bo[1], () => act(() => api.patchPerson(p.nom, { boissons: next })), "Cagnotte boissons : à payer → payé → ne participe pas"));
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

    // Petit mot
    const mineP = people.find((p) => p.nom === me);
    $("noteCard").hidden = !mineP;
    if (mineP && document.activeElement !== $("noteIn")) $("noteIn").value = mineP.note || "";
    const notes = people.filter((p) => p.note);
    const nl = $("notesList"); nl.replaceChildren(); nl.hidden = !notes.length;
    if (notes.length) {
      nl.append(el("h2", null, "💬 Les petits mots"));
      notes.forEach((p) => { const r = el("div", "act"); r.append(el("div", "l", p.nom + " : " + p.note)); nl.append(r); });
    }
  }
  $("noteOk").onclick = () => { if (needMe()) return; act(() => api.patchPerson(me, { note: $("noteIn").value.trim() || null })).then(() => toast("Noté ✍️")); };

  // ---------- Planning ----------
  function activitesDe(jour) {
    return Object.values(items).filter((i) => i.type === "activite" && (i.jour || null) === jour);
  }
  function actRow(it) {
    const r = el("div", "act");
    const l = el("div", "l", it.titre);
    if (it.qui.length) l.append(el("small", null, it.qui.join(", ")));
    r.append(l);
    const right = el("div"); right.style.display = "flex"; right.style.gap = "4px"; right.style.alignItems = "center";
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
    const box = $("days"); box.replaceChildren();
    JOURS.forEach((j) => {
      const day = el("div", "day" + (j.endsWith("12-31") ? " nye" : ""));
      day.append(el("h3", null, long(j).replace(/^./, (c) => c.toUpperCase())));
      const pres = people.filter((p) => p.nuits.includes(j)).reduce((s, p) => s + p.nb_personnes, 0);
      day.append(el("div", "pres", C.NUITS.includes(j) ? "🌙 " + plur(pres, "personne") + " sur place ce soir" : "Jour du départ"));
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
    });

    // Activités libres = suggestions + propositions sans date
    const seeds = (C.ACTIVITES || []).map((t) => itemFor({ cle: "act::" + t, type: "activite", jour: null, titre: t, seed: true }));
    const custom = activitesDe(null).filter((i) => !seeds.some((s) => s.cle === i.cle));
    const all = [...seeds, ...custom].sort((a, b) => b.qui.length - a.qui.length);
    const f = $("actFree"); f.replaceChildren();
    all.forEach((it) => f.append(actRow(it)));
  }
  $("actFreeOk").onclick = () => addActivity(null, $("actFreeIn"));
  $("actFreeIn").onkeydown = (e) => { if (e.key === "Enter") addActivity(null, $("actFreeIn")); };

  // ---------- Je ramène ----------
  const CATS = Object.keys(C.APPORTS);
  function renderRamene() {
    const box = $("cats"); box.replaceChildren();
    const sel = $("appCat");
    if (!sel.options.length) CATS.forEach((c) => sel.append(new Option(c, c)));
    CATS.forEach((cat) => {
      const seeds = C.APPORTS[cat].map((t) => itemFor({ cle: "apport:" + cat + ":" + t, type: "apport", categorie: cat, titre: t, seed: true }));
      const custom = Object.values(items).filter((i) => i.type === "apport" && i.categorie === cat && !seeds.some((s) => s.cle === i.cle));
      const c = el("div", "cat"); c.append(el("h3", null, cat));
      [...seeds, ...custom].forEach((it) => {
        const row = el("div", "item");
        const l = el("div", "l", it.titre); l.append(whoChips(it.qui));
        const right = el("div"); right.style.display = "flex"; right.style.alignItems = "center";
        right.append(voteBtn(it, (on) => (on ? "✔ Je ramène" : "🎁 Je ramène"), "go"));
        const x = delBtn(it); if (x) right.append(x);
        row.append(l, right); c.append(row);
      });
      box.append(c);
    });

    // Cagnotte
    const B = C.BOISSONS;
    const part = people.filter((p) => p.boissons !== "non");
    const nPart = part.reduce((s, p) => s + p.nb_personnes, 0);
    const nPaye = part.filter((p) => p.boissons === "paye").reduce((s, p) => s + p.nb_personnes, 0);
    $("bPrix").textContent = B.montant + " € / personne";
    $("bDetail").textContent = B.detail;
    $("bPaiement").textContent = B.paiement + " Une fois payé, clique sur ⏳ dans ta ligne (onglet Qui vient) pour passer à ✅.";
    $("bBar").style.width = nPart ? (100 * nPaye / nPart) + "%" : "0";
    $("bStatus").textContent = nPart ? `${nPaye} / ${nPart} parts payées (${nPaye * B.montant} € sur ${nPart * B.montant} €)` : "Personne inscrit pour l'instant";
  }
  function addApport() {
    if (needMe()) return;
    const t = $("appIn").value.trim().slice(0, 80); if (!t) return;
    $("appIn").value = "";
    act(() => api.toggle({ cle: "apport:" + uid(), type: "apport", categorie: $("appCat").value, titre: t }, me));
  }
  $("appOk").onclick = addApport;
  $("appIn").onkeydown = (e) => { if (e.key === "Enter") addApport(); };

  // ---------- Infos (statique) ----------
  function renderStatic() {
    document.title = C.TITRE + " — Qui vient ?";
    $("titre").textContent = C.TITRE;
    $("sousTitre").textContent = C.SOUS_TITRE;
    $("dates").textContent = "Du " + long(JOURS[0]) + " au " + long(JOURS[JOURS.length - 1]);
    const jours = Math.ceil((d(JOURS[0]) - new Date()) / 864e5);
    $("countdown").textContent = jours > 1 ? "⏳ Encore " + jours + " jours !" : jours >= 0 ? "🎉 C'est maintenant !" : "";

    // Confettis
    const cols = ["#fff", "#ffc93c", "#ff6b6b", "#2ec4b6", "#7b5cff", "#ff8fc7"];
    for (let i = 0; i < 28; i++) {
      const c = el("span", "confetti");
      c.style.left = Math.random() * 100 + "%";
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = 4 + Math.random() * 5 + "s";
      c.style.animationDelay = -Math.random() * 8 + "s";
      $("hero").append(c);
    }

    const L = C.LIEU;
    const gal = $("gallery");
    (L.photos || []).forEach((src) => {
      const img = el("img"); img.src = src; img.alt = "Photo du lieu"; img.loading = "lazy";
      img.onclick = () => { const lb = el("div", "lightbox"); const b = el("img"); b.src = src; lb.append(b); lb.onclick = () => lb.remove(); document.body.append(lb); };
      gal.append(img);
    });
    gal.hidden = !(L.photos || []).length;
    const m = $("lieuMeta");
    m.append(el("p", null, "📍 " + L.nom), el("p", "sub", L.hotes));
    const a1 = el("a", null, "🗺️ Itinéraire Google Maps"); a1.href = `https://www.google.com/maps/dir/?api=1&destination=${L.lat},${L.lng}`;
    const a2 = el("a", null, "🌍 Voir en 3D sur Google Earth"); a2.href = `https://earth.google.com/web/@${L.lat},${L.lng},300a,1200d,35y,0h,45t,0r`;
    [a1, a2].forEach((a) => { a.target = "_blank"; a.rel = "noopener"; const p = el("p"); p.append(a); m.append(p); });
    $("map").src = `https://maps.google.com/maps?q=${L.lat},${L.lng}&t=k&z=16&output=embed`;

    C.INFOS.forEach(([ic, t, txt]) => { const x = el("div", "info"); x.append(el("div", "ic", ic), el("h3", null, t), el("p", null, txt)); $("infosList").append(x); });
    C.CONSIGNES.forEach((t) => $("consignes").append(el("li", null, t)));
  }

  // ---------- Onglets ----------
  document.querySelectorAll(".tab").forEach((b) => b.onclick = () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("on", p.id === "p-" + b.dataset.tab));
    history.replaceState(null, "", "#" + b.dataset.tab);
  });
  const h = location.hash.slice(1);
  if (h) { const b = document.querySelector(`.tab[data-tab="${h}"]`); if (b) b.click(); }

  // ---------- Boucle ----------
  function render() { renderMe(); renderQui(); renderPlanning(); renderRamene(); }
  async function refresh() {
    try {
      const s = await api.load();
      people = s.people.map((p) => ({ ...p, nuits: p.nuits || [] }));
      items = {}; s.items.forEach((i) => { items[i.cle] = { ...i, qui: i.qui || [] }; });
      render();
    } catch (e) { toast(e.message); }
  }

  $("demo").hidden = !DEMO;
  renderStatic();
  render();
  refresh();
  setInterval(() => { if (!document.hidden && !document.activeElement.matches("input")) refresh(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
