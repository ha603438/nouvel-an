(() => {
  const C = window.CONFIG;
  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const API = DEMO ? null : C.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/participants";
  const HEADERS = DEMO ? {} : {
    apikey: C.SUPABASE_ANON_KEY,
    Authorization: "Bearer " + C.SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };
  const $ = (id) => document.getElementById(id);
  const CHAMPS = ["nom", "arrivee", "depart", "nb_personnes", "couchages", "duvet", "navette", "boissons", "apporte", "note"];
  let gens = [];
  let editId = null;

  // ---------- Dates ----------
  const fmt = (iso, opts) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", opts);
  const court = (iso) => fmt(iso, { weekday: "short", day: "numeric", month: "short" });
  const long = (iso) => fmt(iso, { weekday: "long", day: "numeric", month: "long" });
  const nuits = C.JOURS.slice(0, -1);

  // ---------- Données ----------
  const store = {
    async list() {
      if (DEMO) return JSON.parse(localStorage.getItem("na-demo") || "[]");
      const r = await fetch(API + "?select=*&order=created_at.asc", { headers: HEADERS });
      if (!r.ok) throw new Error("Lecture impossible (" + r.status + ")");
      return r.json();
    },
    async save(row) {
      if (DEMO) {
        const all = await this.list();
        if (row.id) Object.assign(all.find((p) => p.id === row.id), row);
        else all.push({ ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() });
        localStorage.setItem("na-demo", JSON.stringify(all));
        return;
      }
      const url = row.id ? API + "?id=eq." + row.id : API;
      const body = { ...row }; delete body.id;
      const r = await fetch(url, {
        method: row.id ? "PATCH" : "POST",
        headers: { ...HEADERS, Prefer: "return=minimal" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error("Enregistrement impossible (" + r.status + ")");
    },
    async remove(id) {
      if (DEMO) {
        localStorage.setItem("na-demo", JSON.stringify((await this.list()).filter((p) => p.id !== id)));
        return;
      }
      const r = await fetch(API + "?id=eq." + id, { method: "DELETE", headers: HEADERS });
      if (!r.ok) throw new Error("Suppression impossible (" + r.status + ")");
    },
  };

  // ---------- Helpers DOM ----------
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const present = (p, nuit) => p.arrivee <= nuit && nuit < p.depart;
  const plur = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");

  function avatar(nom, big) {
    const photo = (C.PHOTOS_PARTICIPANTS || {})[nom];
    if (photo) {
      const img = el("img", "av" + (big ? " lg" : ""));
      img.src = photo; img.alt = nom;
      return img;
    }
    let h = 0; for (const ch of nom) h = (h * 31 + ch.charCodeAt(0)) % 360;
    const s = el("span", "av" + (big ? " lg" : ""), nom.trim().charAt(0).toUpperCase());
    s.style.background = `hsl(${h} 80% 72%)`;
    return s;
  }

  // ---------- Contenu statique (config) ----------
  function renderStatic() {
    document.title = C.TITRE + " — Qui vient ?";
    $("titre").textContent = C.TITRE;
    $("sousTitre").textContent = C.SOUS_TITRE || "";
    $("dates").textContent = "Du " + long(C.JOURS[0]) + " au " + long(C.JOURS[C.JOURS.length - 1]);

    const L = C.LIEU || {};
    const gal = $("gallery");
    (L.photos || []).forEach((src) => {
      const img = el("img"); img.src = src; img.alt = "Photo du lieu"; img.loading = "lazy";
      img.onclick = () => {
        const lb = el("div", "lightbox"); const big = el("img"); big.src = src;
        lb.append(big); lb.onclick = () => lb.remove(); document.body.append(lb);
      };
      gal.append(img);
    });
    if (!(L.photos || []).length) gal.hidden = true;
    const meta = $("lieuMeta");
    if (L.nom) meta.append(el("p", null, "📍 " + L.nom));
    if (L.hotes) meta.append(el("p", "muted", L.hotes));
    if (L.lat) {
      const a = el("a", null, "Ouvrir dans Google Maps →");
      a.href = `https://www.google.com/maps/search/?api=1&query=${L.lat},${L.lng}`;
      a.target = "_blank"; a.rel = "noopener";
      meta.append(a);
      $("map").src = `https://maps.google.com/maps?q=${L.lat},${L.lng}&z=13&output=embed`;
    } else $("map").hidden = true;

    const il = $("infosList");
    (C.INFOS || []).forEach(([ic, titre, txt]) => {
      const d = el("div", "info");
      d.append(el("div", "ic", ic), el("h3", null, titre), el("p", null, txt));
      il.append(d);
    });
    const cl = $("consignes");
    (C.CONSIGNES || []).forEach((t) => cl.append(el("li", null, t)));

    const B = C.BOISSONS || {};
    $("bPrix").textContent = B.montant ? B.montant + " € / personne" : "";
    $("bDetail").textContent = B.detail || "";
    $("bPaiement").textContent = B.paiement || "";
  }

  // ---------- Contenu dynamique ----------
  function render() {
    const total = gens.reduce((s, p) => s + p.nb_personnes, 0);
    const parNuit = nuits.map((n) => gens.filter((p) => present(p, n)).reduce((s, p) => s + p.nb_personnes, 0));
    $("sPers").textContent = total;
    $("sMax").textContent = Math.max(0, ...parNuit);
    $("sBeds").textContent = gens.reduce((s, p) => s + (p.couchages || 0), 0);
    $("sNav").textContent = gens.filter((p) => p.navette).length;

    // Nuits
    const nb = $("nights"); nb.replaceChildren();
    nuits.forEach((n, i) => {
      const box = el("div", "night");
      box.append(el("h3", null, "Nuit du " + court(n)));
      box.append(el("div", "count", plur(parNuit[i], "personne")));
      const ici = gens.filter((p) => present(p, n));
      const who = el("div", "who");
      ici.forEach((p) => {
        const c = el("span", "chip");
        c.append(avatar(p.nom), document.createTextNode(p.nom + (p.nb_personnes > 1 ? " ×" + p.nb_personnes : "")));
        who.append(c);
      });
      if (!ici.length) who.append(el("span", "count", "Personne pour l'instant"));
      box.append(who);
      const lits = ici.reduce((s, p) => s + (p.couchages || 0), 0);
      if (parNuit[i]) box.append(el("div", "bed " + (lits >= parNuit[i] ? "okk" : "low"),
        "🛏️ " + plur(lits, "place") + " de matelas apportée" + (lits > 1 ? "s" : "")));
      nb.append(box);
    });

    // Boissons
    const B = C.BOISSONS || {};
    const part = gens.filter((p) => p.boissons !== "non");
    const nPart = part.reduce((s, p) => s + p.nb_personnes, 0);
    const nPaye = part.filter((p) => p.boissons === "paye").reduce((s, p) => s + p.nb_personnes, 0);
    $("bBar").style.width = nPart ? (100 * nPaye / nPart) + "%" : "0";
    $("bStatus").textContent = nPart
      ? `${nPaye} / ${nPart} parts payées` + (B.montant ? ` (${nPaye * B.montant} € sur ${nPart * B.montant} €)` : "")
      : "Aucun participant pour l'instant";

    // Ce que chacun ramène
    const bl = $("bring"); bl.replaceChildren();
    const avec = gens.filter((p) => p.apporte && p.apporte.trim());
    avec.forEach((p) => {
      const li = el("li");
      li.append(el("em", null, p.nom + " : "), document.createTextNode(p.apporte));
      bl.append(li);
    });
    if (!avec.length) bl.append(el("li", "empty", "Rien de prévu pour l'instant"));

    // Liste
    const list = $("list"); list.replaceChildren();
    if (!gens.length) list.append(el("div", "empty", "Sois le premier à t'inscrire !"));
    gens.forEach((p) => {
      const row = el("div", "row");
      row.append(avatar(p.nom, true));
      row.append(el("div", "name", p.nom + (p.nb_personnes > 1 ? " (" + p.nb_personnes + " pers.)" : "")));
      const tools = el("div", "tools");
      const bEdit = el("button", "ghost", "Modifier"); bEdit.onclick = () => startEdit(p);
      const bDel = el("button", "ghost", "✕"); bDel.title = "Supprimer"; bDel.onclick = () => del(p);
      tools.append(bEdit, bDel);
      row.append(tools);
      row.append(el("div", "meta", "Du " + court(p.arrivee) + " au " + court(p.depart)));
      const tags = el("div", "meta");
      if (p.couchages) tags.append(el("span", "tag", "🛏️ matelas " + plur(p.couchages, "place")));
      if (p.duvet) tags.append(el("span", "tag", "Duvet / oreiller"));
      if (p.navette) tags.append(el("span", "tag warn", "À récupérer"));
      if (p.boissons === "paye") tags.append(el("span", "tag ok", "Boissons payées"));
      else if (p.boissons === "a_payer") tags.append(el("span", "tag warn", "Boissons à payer"));
      if (tags.childNodes.length) row.append(tags);
      if (p.note) row.append(el("div", "meta", "💬 " + p.note));
      list.append(row);
    });
  }

  // ---------- Formulaire ----------
  const form = $("form");
  function fillSelects() {
    ["arrivee", "depart"].forEach((name) => {
      const s = form.elements[name];
      C.JOURS.forEach((j) => s.append(new Option(long(j), j)));
    });
    setDefaults();
  }
  function setDefaults() {
    form.elements.arrivee.value = C.JOURS[0];
    form.elements.depart.value = C.JOURS[C.JOURS.length - 1];
  }

  function startEdit(p) {
    editId = p.id;
    for (const k of CHAMPS) {
      const f = form.elements[k];
      if (f.type === "checkbox") f.checked = !!p[k];
      else f.value = p[k] ?? "";
    }
    $("formTitre").textContent = "Modifier « " + p.nom + " »";
    $("submit").textContent = "Enregistrer";
    $("cancel").hidden = false;
    $("inscription").scrollIntoView({ behavior: "smooth" });
  }

  function resetForm() {
    editId = null;
    form.reset();
    setDefaults();
    $("formTitre").textContent = "Je m'inscris";
    $("submit").textContent = "Valider";
    $("cancel").hidden = true;
    $("err").textContent = "";
  }

  async function del(p) {
    if (!window.confirm("Supprimer l'inscription de " + p.nom + " ?")) return;
    try { await store.remove(p.id); await refresh(); }
    catch (e) { $("err").textContent = e.message; }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = form.elements;
    const row = {
      nom: f.nom.value.trim(),
      arrivee: f.arrivee.value,
      depart: f.depart.value,
      nb_personnes: parseInt(f.nb_personnes.value, 10) || 1,
      couchages: parseInt(f.couchages.value, 10) || 0,
      duvet: f.duvet.checked,
      navette: f.navette.checked,
      boissons: f.boissons.value,
      apporte: f.apporte.value.trim() || null,
      note: f.note.value.trim() || null,
    };
    if (!row.nom) return;
    if (row.depart < row.arrivee) { $("err").textContent = "Le départ doit être après l'arrivée."; return; }
    if (editId) row.id = editId;
    $("submit").disabled = true;
    try { await store.save(row); resetForm(); await refresh(); }
    catch (err) { $("err").textContent = err.message; }
    finally { $("submit").disabled = false; }
  });
  $("cancel").onclick = resetForm;

  async function refresh() {
    try { gens = await store.list(); render(); }
    catch (e) { $("err").textContent = e.message; }
  }

  // ---------- Init ----------
  $("demo").hidden = !DEMO;
  renderStatic();
  fillSelects();
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
