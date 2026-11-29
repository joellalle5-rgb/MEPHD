const STORE = "astreintes-v1";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const DEF_COL = { a: "#f78fb3", n: "#7ed6a0" };

function seed() {
  const now = new Date();
  return {
    service: "",
    mot: "ASTREINTE",
    couleurs: { ...DEF_COL },
    cachet: { nom: "", ordre: "", resp: "Chef de service", structure: "", tel: "", shape: "rect" },
    mois: now.getFullYear() + "-" + Core.pad(now.getMonth() + 1),
    medecins: [
      { id: "koffi", nom: "Dr KOFFI", fonction: "Chef de service", tel: "" },
      { id: "konan", nom: "Dr KONAN", fonction: "", tel: "" },
      { id: "lalle", nom: "Dr LALLÉ", fonction: "", tel: "" },
      { id: "kouadio", nom: "Dr KOUADIO", fonction: "", tel: "" },
      { id: "droh", nom: "Dr DROH", fonction: "", tel: "" }
    ],
    weeks: {
      "2026-10-26": { lalle: "A", droh: "N" },
      "2026-11-02": { konan: "A", droh: "N" },
      "2026-11-09": { koffi: "A" },
      "2026-11-16": { kouadio: "A" },
      "2026-11-23": { koffi: "A", kouadio: "N" },
      "2026-11-30": { konan: "A", kouadio: "N" },
      "2026-12-07": { droh: "A", konan: "N" },
      "2026-12-14": { koffi: "A", droh: "N" },
      "2026-12-21": { lalle: "A", koffi: "N" },
      "2026-12-28": { lalle: "A" }
    }
  };
}

function migrate(st) {
  if (!st || !st.medecins || !st.weeks || !st.mois) return seed();
  Object.keys(st.weeks).forEach(k => {
    const v = st.weeks[k];
    if (Array.isArray(v)) { const o = {}; v.forEach((id, i) => { o[id] = i === 0 ? "A" : "N"; }); st.weeks[k] = o; }
  });
  st.couleurs = { ...DEF_COL, ...(st.couleurs || {}) };
  st.mot = st.mot || "ASTREINTE";
  st.cachet = { nom: "", ordre: "", resp: "Chef de service", structure: "", tel: "", shape: "rect", ...(st.cachet || {}) };
  st.service = st.service || "";
  return st;
}

let state;
try { state = migrate(JSON.parse(localStorage.getItem(STORE))); } catch (e) { state = seed(); }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };

function applyColors() {
  const r = document.documentElement.style;
  r.setProperty("--ca", state.couleurs.a); r.setProperty("--cn", state.couleurs.n);
  r.setProperty("--ta", Core.textOn(state.couleurs.a)); r.setProperty("--tn", Core.textOn(state.couleurs.n));
}

let tab = "prog";

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 3200);
}

function renderProg() {
  const key = state.mois;
  const [y, m] = key.split("-").map(Number);
  const nb = Core.nbDays(key);
  const weeks = Core.weeksOf(key);

  let h = `<div class="monthbar">
    <button class="nav" data-nav="-1" aria-label="Mois précédent">‹</button>
    <h2>${esc(Core.label(key))}</h2>
    <button class="nav" data-nav="1" aria-label="Mois suivant">›</button>
  </div>`;

  if (!state.medecins.length) {
    h += `<p class="empty">Ajoutez des médecins dans l’onglet Numéros.</p>`;
  } else {
    h += `<div class="legend"><span><i class="sw a"></i>${esc(state.mot)}</span><span><i class="sw n"></i>Non astreinte</span></div>`;
    h += `<div class="weeks">` + weeks.map(w => `
      <article class="week">
        <div class="wl">${esc(Core.weekLabel(w))}</div>
        <div class="chips">${state.medecins.map(md => {
          const st = (state.weeks[w] || {})[md.id] || "";
          return `<button class="chip" data-st="${st}" data-w="${w}" data-d="${md.id}">${esc(md.nom.replace(/^Dr\.?\s*/i, ""))}</button>`;
        }).join("")}</div>
      </article>`).join("") + `</div>`;

    h += `<div class="sheetwrap"><table class="sheet"><thead><tr><th class="nm">Médecin / jour</th>`;
    for (let j = 1; j <= nb; j++) {
      const dow = (new Date(y, m - 1, j).getDay() + 6) % 7;
      h += `<th class="${dow >= 5 ? "we" : ""}"><span>${JOURS[dow]}</span>${j}</th>`;
    }
    h += `</tr></thead><tbody>`;
    state.medecins.forEach(md => {
      const segs = Core.segments(state, md.id, key);
      h += `<tr><td class="nm"><b>${esc(md.nom)}</b>${md.fonction ? `<small>${esc(md.fonction)}</small>` : ""}${md.tel ? `<small>${esc(Core.fmtTel(md.tel))}</small>` : ""}</td>`;
      for (let j = 1; j <= nb;) {
        const r = segs.find(x => x.from === j);
        if (r) { h += `<td class="seg ${r.st === "A" ? "a" : "n"}" colspan="${r.to - r.from + 1}">${r.st === "A" ? esc(state.mot) : ""}</td>`; j = r.to + 1; }
        else { const dow = (new Date(y, m - 1, j).getDay() + 6) % 7; h += `<td class="${dow >= 5 ? "we" : ""}"></td>`; j++; }
      }
      h += `</tr>`;
    });
    h += `</tbody></table></div>`;
  }
  $("#p-prog").innerHTML = h;
}

function renderNum() {
  let h = `<div class="docs">` + state.medecins.map(md => `
    <div class="doc" data-id="${md.id}">
      <div class="row">
        <input data-f="nom" type="text" value="${esc(md.nom)}" aria-label="Nom" placeholder="Nom">
        <button class="del" data-del="${md.id}" aria-label="Supprimer ${esc(md.nom)}">Supprimer</button>
      </div>
      <div class="row">
        <input data-f="fonction" type="text" value="${esc(md.fonction)}" aria-label="Fonction" placeholder="Fonction (facultatif)">
        <input data-f="tel" type="tel" inputmode="tel" value="${esc(md.tel)}" aria-label="Numéro" placeholder="Numéro">
      </div>
    </div>`).join("") + `</div>
    <button class="btn add" id="addDoc" type="button">Ajouter un médecin</button>`;
  $("#p-num").innerHTML = h;
}

const CACHET_F = [["nom", "Nom et prénom"], ["ordre", "Numéro d’ordre"], ["resp", "Responsabilité"], ["structure", "Structure"], ["tel", "Numéro de téléphone"]];

function cachetPreview() {
  const lines = Core.stampLines(state.cachet);
  const body = lines.length ? lines.map(l => `<div style="font-weight:${l.b ? 800 : 500}">${esc(l.t)}</div>`).join("") : '<div class="ph">Cachet</div>';
  return `<div class="stampbox ${state.cachet.shape === "rond" ? "rond" : "rect"}${lines.length ? "" : " vide"}">${body}</div>`;
}

function renderSet() {
  $("#p-set").innerHTML = `
    <h3 class="sec">Cachet et signature du chef de service</h3>
    <div class="cfields">${CACHET_F.map(([k, l]) => `
      <div class="field"><label for="c-${k}">${l}</label>
        <input id="c-${k}" data-cachet="${k}" type="${k === "tel" ? "tel" : "text"}" ${k === "tel" ? 'inputmode="tel"' : ""} value="${esc(state.cachet[k])}"></div>`).join("")}</div>
    <div class="shapes">
      <button class="chip" data-shape="rect" aria-pressed="${state.cachet.shape !== "rond"}">Rectangle</button>
      <button class="chip" data-shape="rond" aria-pressed="${state.cachet.shape === "rond"}">Rond</button>
    </div>
    <div id="stampPrev">${cachetPreview()}</div>
    <h3 class="sec">Affichage</h3>
    <div class="field"><label for="service">Nom du service</label>
      <input id="service" type="text" value="${esc(state.service)}" placeholder="Facultatif, affiché en haut du PDF"></div>
    <div class="field"><label for="mot">Mot inscrit sur l’astreinte</label>
      <input id="mot" type="text" value="${esc(state.mot)}" maxlength="20"></div>
    <div class="colors">
      <label class="colorfield"><span>Couleur astreinte</span><input id="col-a" type="color" value="${state.couleurs.a}"></label>
      <label class="colorfield"><span>Couleur non astreinte</span><input id="col-n" type="color" value="${state.couleurs.n}"></label>
    </div>
    <button class="btn add" id="resetCol" type="button">Couleurs par défaut</button>`;
}

function show(t) {
  tab = t;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
  $("#p-prog").hidden = t !== "prog";
  $("#p-num").hidden = t !== "num";
  $("#p-set").hidden = t !== "set";
  if (t === "prog") renderProg(); else if (t === "num") renderNum(); else renderSet();
}

document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => show(b.dataset.tab));

document.addEventListener("click", e => {
  const nav = e.target.closest("[data-nav]");
  if (nav) { state.mois = Core.shift(state.mois, +nav.dataset.nav); save(); renderProg(); return; }
  const chip = e.target.closest(".chip[data-w]");
  if (chip) {
    const w = chip.dataset.w, id = chip.dataset.d;
    const cur = { ...(state.weeks[w] || {}) };
    const next = { "": "A", A: "N", N: "" }[cur[id] || ""];
    if (next === "A") Object.keys(cur).forEach(k => { if (cur[k] === "A") cur[k] = "N"; });
    if (next) cur[id] = next; else delete cur[id];
    if (Object.keys(cur).length) state.weeks[w] = cur; else delete state.weeks[w];
    save(); renderProg(); return;
  }
  const del = e.target.closest("[data-del]");
  if (del) {
    const md = state.medecins.find(x => x.id === del.dataset.del);
    if (md && confirm("Supprimer " + md.nom + " ?")) {
      state.medecins = state.medecins.filter(x => x.id !== md.id);
      Object.keys(state.weeks).forEach(k => { delete state.weeks[k][md.id]; if (!Object.keys(state.weeks[k]).length) delete state.weeks[k]; });
      save(); renderNum();
    }
    return;
  }
  const sh = e.target.closest("[data-shape]");
  if (sh) { state.cachet.shape = sh.dataset.shape; save(); renderSet(); return; }
  if (e.target.id === "resetCol") { state.couleurs = { ...DEF_COL }; save(); applyColors(); renderSet(); return; }
  if (e.target.id === "addDoc") {
    const id = "m" + Date.now().toString(36);
    state.medecins.push({ id, nom: "Dr ", fonction: "", tel: "" });
    save(); renderNum();
    const last = document.querySelector(".doc:last-child input"); if (last) last.focus();
  }
});

document.addEventListener("input", e => {
  if (e.target.dataset.cachet) { state.cachet[e.target.dataset.cachet] = e.target.value; save(); $("#stampPrev").innerHTML = cachetPreview(); return; }
  if (e.target.id === "service") { state.service = e.target.value; save(); return; }
  if (e.target.id === "mot") { state.mot = e.target.value.trim() || "ASTREINTE"; save(); return; }
  if (e.target.id === "col-a" || e.target.id === "col-n") {
    state.couleurs[e.target.id === "col-a" ? "a" : "n"] = e.target.value; save(); applyColors(); return;
  }
  const box = e.target.closest(".doc");
  if (box && e.target.dataset.f) {
    const md = state.medecins.find(x => x.id === box.dataset.id);
    if (md) { md[e.target.dataset.f] = e.target.value; save(); }
  }
});

function fileName() { return "programme-astreintes-" + state.mois + ".pdf"; }

async function exportPdf() {
  const btn = $("#btnPdf");
  btn.disabled = true;
  try {
    if (!window.jspdf) throw new Error("Moteur PDF indisponible");
    const doc = buildPdf(window.jspdf.jsPDF, state, state.mois);
    const blob = doc.output("blob");
    const file = new File([blob], fileName(), { type: "application/pdf" });
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Programme des astreintes" }); toast("PDF prêt"); }
      catch (err) { if (err && err.name !== "AbortError") throw err; }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fileName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      toast("PDF téléchargé");
    }
  } catch (err) {
    toast("Échec du PDF : " + (err && err.message ? err.message : "erreur"));
  } finally {
    btn.disabled = false;
  }
}
$("#btnPdf").onclick = exportPdf;

let deferred = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
if (standalone()) $("#btnInstall").hidden = true;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
window.addEventListener("appinstalled", () => { $("#btnInstall").hidden = true; });

$("#btnInstall").onclick = async () => {
  if (deferred) {
    deferred.prompt();
    const r = await deferred.userChoice;
    deferred = null;
    if (r.outcome === "accepted") $("#btnInstall").hidden = true;
    return;
  }
  const ua = navigator.userAgent;
  let msg;
  if (/iPhone|iPad|iPod/i.test(ua)) msg = "Touchez le bouton Partager de Safari, puis « Sur l’écran d’accueil ».";
  else if (/Android/i.test(ua)) msg = "Ouvrez le menu ⋮ du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».";
  else msg = "Cliquez sur l’icône d’installation à droite de la barre d’adresse, ou ouvrez le menu du navigateur puis « Installer ».";
  $("#installMsg").textContent = msg;
  $("#installDlg").showModal();
};
$("#installClose").onclick = () => $("#installDlg").close();

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));

applyColors();
show("prog");
