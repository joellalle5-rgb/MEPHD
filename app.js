const STORE = "astreintes-v1";
const PALETTE = ["#0b6e99","#c2410c","#0b8a80","#7c3aed","#b4235a","#4d7c0f","#a16207","#be123c","#1d4ed8","#0f766e"];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function seed() {
  const now = new Date();
  return {
    service: "",
    mois: now.getFullYear() + "-" + Core.pad(now.getMonth() + 1),
    medecins: [
      { id: "koffi", nom: "Dr KOFFI", fonction: "Chef de service", tel: "", c: PALETTE[0] },
      { id: "konan", nom: "Dr KONAN", fonction: "", tel: "", c: PALETTE[1] },
      { id: "lalle", nom: "Dr LALLÉ", fonction: "", tel: "", c: PALETTE[2] },
      { id: "kouadio", nom: "Dr KOUADIO", fonction: "", tel: "", c: PALETTE[3] },
      { id: "droh", nom: "Dr DROH", fonction: "", tel: "", c: PALETTE[4] }
    ],
    weeks: {
      "2026-10-26": ["lalle"], "2026-11-02": ["konan"], "2026-11-09": ["koffi"], "2026-11-16": ["kouadio"],
      "2026-11-23": ["koffi"], "2026-11-30": ["konan", "kouadio"], "2026-12-07": ["droh", "konan"],
      "2026-12-14": ["koffi", "droh"], "2026-12-21": ["lalle", "koffi"], "2026-12-28": ["lalle"]
    }
  };
}

let state;
try { state = JSON.parse(localStorage.getItem(STORE)) || seed(); } catch (e) { state = seed(); }
if (!state.medecins || !state.weeks || !state.mois) state = seed();
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };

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
    h += `<div class="weeks">` + weeks.map(w => `
      <article class="week">
        <div class="wl">${esc(Core.weekLabel(w))}</div>
        <div class="chips">${state.medecins.map(md => {
          const on = (state.weeks[w] || []).includes(md.id);
          return `<button class="chip" style="--c:${md.c}" aria-pressed="${on}" data-w="${w}" data-d="${md.id}">${esc(md.nom.replace(/^Dr\.?\s*/i, ""))}</button>`;
        }).join("")}</div>
      </article>`).join("") + `</div>`;

    h += `<div class="sheetwrap"><table class="sheet"><thead><tr><th class="nm">Médecin / jour</th>`;
    for (let j = 1; j <= nb; j++) {
      const dow = (new Date(y, m - 1, j).getDay() + 6) % 7;
      h += `<th class="${dow >= 5 ? "we" : ""}"><span>${JOURS[dow]}</span>${j}</th>`;
    }
    h += `</tr></thead><tbody>`;
    state.medecins.forEach(md => {
      const runs = Core.runs(state, md.id, key);
      h += `<tr><td class="nm"><b>${esc(md.nom)}</b>${md.fonction ? `<small>${esc(md.fonction)}</small>` : ""}${md.tel ? `<small>${esc(Core.fmtTel(md.tel))}</small>` : ""}</td>`;
      for (let j = 1; j <= nb;) {
        const r = runs.find(x => x.from === j);
        if (r) { h += `<td class="run" colspan="${r.to - r.from + 1}" style="--c:${md.c}">ASTREINTE</td>`; j = r.to + 1; }
        else { const dow = (new Date(y, m - 1, j).getDay() + 6) % 7; h += `<td class="${dow >= 5 ? "we" : ""}"></td>`; j++; }
      }
      h += `</tr>`;
    });
    h += `</tbody></table></div>`;
  }
  $("#p-prog").innerHTML = h;
}

function renderNum() {
  let h = `<div class="field"><label for="service">Nom du service</label>
    <input id="service" type="text" value="${esc(state.service)}" placeholder="Facultatif, affiché en haut du PDF"></div>`;
  h += `<div class="docs">` + state.medecins.map(md => `
    <div class="doc" style="--c:${md.c}" data-id="${md.id}">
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

function show(t) {
  tab = t;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
  $("#p-prog").hidden = t !== "prog";
  $("#p-num").hidden = t !== "num";
  if (t === "prog") renderProg(); else renderNum();
}

document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => show(b.dataset.tab));

document.addEventListener("click", e => {
  const nav = e.target.closest("[data-nav]");
  if (nav) { state.mois = Core.shift(state.mois, +nav.dataset.nav); save(); renderProg(); return; }
  const chip = e.target.closest(".chip[data-w]");
  if (chip) {
    const w = chip.dataset.w, id = chip.dataset.d;
    const cur = state.weeks[w] || [];
    state.weeks[w] = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    if (!state.weeks[w].length) delete state.weeks[w];
    save(); renderProg(); return;
  }
  const del = e.target.closest("[data-del]");
  if (del) {
    const md = state.medecins.find(x => x.id === del.dataset.del);
    if (md && confirm("Supprimer " + md.nom + " ?")) {
      state.medecins = state.medecins.filter(x => x.id !== md.id);
      Object.keys(state.weeks).forEach(k => { state.weeks[k] = state.weeks[k].filter(x => x !== md.id); if (!state.weeks[k].length) delete state.weeks[k]; });
      save(); renderNum();
    }
    return;
  }
  if (e.target.id === "addDoc") {
    const id = "m" + Date.now().toString(36);
    state.medecins.push({ id, nom: "Dr ", fonction: "", tel: "", c: PALETTE[state.medecins.length % PALETTE.length] });
    save(); renderNum();
    const last = document.querySelector(".doc:last-child input"); if (last) last.focus();
  }
});

document.addEventListener("input", e => {
  if (e.target.id === "service") { state.service = e.target.value; save(); return; }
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
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#btnInstall").hidden = false; });
$("#btnInstall").onclick = async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice;
  deferred = null; $("#btnInstall").hidden = true;
};
window.addEventListener("appinstalled", () => { $("#btnInstall").hidden = true; });

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));

show("prog");
