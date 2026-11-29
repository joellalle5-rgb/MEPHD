const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const JOURS = ["L","M","M","J","V","S","D"];

const Core = {
  pad: n => String(n).padStart(2, "0"),
  dkey(dt) { return dt.getFullYear() + "-" + Core.pad(dt.getMonth() + 1) + "-" + Core.pad(dt.getDate()); },
  parse(k) { const [y, m, j] = k.split("-").map(Number); return new Date(y, m - 1, j); },
  monday(dt) { const r = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()); r.setDate(r.getDate() - ((r.getDay() + 6) % 7)); return r; },
  nbDays(key) { const [y, m] = key.split("-").map(Number); return new Date(y, m, 0).getDate(); },
  label(key) { const [y, m] = key.split("-").map(Number); return MOIS[m - 1] + " " + y; },
  shift(key, n) { const [y, m] = key.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + "-" + Core.pad(d.getMonth() + 1); },
  weeksOf(key) {
    const [y, m] = key.split("-").map(Number);
    const last = new Date(y, m, 0);
    const out = [];
    for (let d = Core.monday(new Date(y, m - 1, 1)); d <= last; d.setDate(d.getDate() + 7)) out.push(Core.dkey(d));
    return out;
  },
  segments(data, id, key) {
    const [y, m] = key.split("-").map(Number);
    const out = [];
    Core.weeksOf(key).forEach(w => {
      const st = (data.weeks[w] || {})[id];
      if (!st) return;
      const s = Core.parse(w);
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
        if (d.getFullYear() === y && d.getMonth() === m - 1) days.push(d.getDate());
      }
      if (days.length) out.push({ from: days[0], to: days[days.length - 1], st, w });
    });
    return out;
  },
  rgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
  textOn(hex) { const [r, g, b] = Core.rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#10243b" : "#ffffff"; },
  stampLines(c) {
    const L = [];
    if (c.nom) L.push({ t: c.nom, b: true, s: 9.5 });
    if (c.resp) L.push({ t: c.resp, b: false, s: 8 });
    if (c.structure) L.push({ t: c.structure, b: true, s: 8 });
    if (c.ordre) L.push({ t: "N° Ordre : " + c.ordre, b: false, s: 8 });
    if (c.tel) L.push({ t: "Tél : " + Core.fmtTel(c.tel), b: false, s: 8 });
    return L;
  },
  fmtTel(t) { const s = String(t || "").replace(/\s+/g, ""); return /^\d+$/.test(s) ? s.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); },
  weekLabel(k) {
    const ab = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
    const a = Core.parse(k), b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
    const f = d => (d.getDate() === 1 ? "1er" : d.getDate()) + " " + ab[d.getMonth()];
    return f(a) + " – " + f(b);
  }
};

function buildPdf(jsPDF, data, key) {
  const [y, m] = key.split("-").map(Number);
  const nb = Core.nbDays(key);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = 297, mg = 10, colName = 52;
  const dayW = (W - 2 * mg - colName) / nb;
  const meds = data.medecins;

  let ty = 14;
  doc.setTextColor(0);
  if (data.service) { doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.text(data.service.toUpperCase(), W / 2, ty, { align: "center" }); ty += 7; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text("PROGRAMME DES ASTREINTES DES MÉDECINS", W / 2, ty, { align: "center" });
  ty += 8;
  doc.setFontSize(12);
  doc.text("MOIS : " + Core.label(key).toUpperCase(), W / 2, ty, { align: "center" });

  const top = ty + 7, hh = 6.5;
  const rowH = Math.max(9, Math.min(17, (150 - top - 2 * hh) / Math.max(meds.length, 1)));
  doc.setLineWidth(0.25); doc.setDrawColor(60);

  doc.setFillColor(255); doc.rect(mg, top, colName, 2 * hh, "S");
  doc.setFontSize(9); doc.text("MÉDECIN  /  JOUR", mg + colName / 2, top + hh + 1.2, { align: "center" });

  for (let j = 1; j <= nb; j++) {
    const x = mg + colName + (j - 1) * dayW;
    const dow = (new Date(y, m - 1, j).getDay() + 6) % 7;
    if (dow >= 5) doc.setFillColor(222); else doc.setFillColor(255);
    doc.rect(x, top, dayW, hh, "FD");
    doc.rect(x, top + hh, dayW, hh, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
    doc.text(JOURS[dow], x + dayW / 2, top + hh / 2 + 1.2, { align: "center" });
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
    doc.text(String(j), x + dayW / 2, top + hh * 1.5 + 1.3, { align: "center" });
  }

  const cA = data.couleurs.a, cN = data.couleurs.n, mot = data.mot || "ASTREINTE";
  meds.forEach((md, i) => {
    const ry = top + 2 * hh + i * rowH;
    doc.setFillColor(255);
    doc.rect(mg, ry, colName, rowH, "S");
    const lines = [{ t: md.nom, s: 9.5, b: true }];
    if (md.fonction) lines.push({ t: md.fonction, s: 7.5, b: false });
    if (md.tel) lines.push({ t: Core.fmtTel(md.tel), s: 8, b: false });
    const lh = 3.7, blockH = lines.length * lh;
    doc.setTextColor(0);
    lines.forEach((l, k) => {
      doc.setFont("helvetica", l.b ? "bold" : "normal"); doc.setFontSize(l.s);
      doc.text(l.t, mg + 2, ry + (rowH - blockH) / 2 + lh * (k + 0.8), { maxWidth: colName - 3 });
    });
    for (let j = 1; j <= nb; j++) {
      const dow = (new Date(y, m - 1, j).getDay() + 6) % 7;
      doc.setFillColor(dow >= 5 ? 244 : 255);
      doc.rect(mg + colName + (j - 1) * dayW, ry, dayW, rowH, "FD");
    }
    Core.segments(data, md.id, key).forEach(r => {
      const col = r.st === "A" ? cA : cN;
      const x = mg + colName + (r.from - 1) * dayW, w = (r.to - r.from + 1) * dayW;
      doc.setFillColor(...Core.rgb(col));
      doc.rect(x, ry, w, rowH, "FD");
      if (r.st !== "A") return;
      doc.setFont("helvetica", "bold"); doc.setTextColor(...Core.rgb(Core.textOn(col)));
      let txt = mot, fs = 12;
      doc.setFontSize(fs);
      while (fs > 4 && doc.getTextWidth(txt) > w - 2) { fs -= 0.5; doc.setFontSize(fs); }
      if (doc.getTextWidth(txt) > w - 1) { txt = txt.charAt(0); doc.setFontSize(9); }
      doc.text(txt, x + w / 2, ry + rowH / 2 + fs * 0.14, { align: "center" });
      doc.setTextColor(0);
    });
  });

  const sy = 156, bx = mg + 12, by = sy + 5, R = 20, rw = 70, rh = 30;
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(0); doc.setDrawColor(0); doc.setLineWidth(0.25);
  const left = "LE CHEF DE SERVICE", right = "LE DIRECTEUR";
  doc.text(left, bx, sy);
  doc.line(bx, sy + 1, bx + doc.getTextWidth(left), sy + 1);
  doc.text(right, W - mg - 12, sy, { align: "right" });
  doc.line(W - mg - 12 - doc.getTextWidth(right), sy + 1, W - mg - 12, sy + 1);

  const c = data.cachet || {}, round = c.shape === "rond", lines = Core.stampLines(c);
  const sw = round ? 2 * R : rw, sh = round ? 2 * R : rh;
  const cx = bx + sw / 2, cy = by + sh / 2;
  const frame = () => {
    if (round) { doc.circle(cx, cy, R, "S"); }
    else { doc.roundedRect(bx, by, rw, rh, 2, 2, "S"); }
  };
  if (!lines.length) {
    doc.setDrawColor(150); doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1.2], 0);
    frame(); doc.setLineDashPattern([], 0);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(150);
    doc.text("Cachet", cx, cy + 1, { align: "center" });
  } else {
    const bl = [30, 64, 175];
    doc.setDrawColor(...bl); doc.setTextColor(...bl);
    doc.setLineWidth(0.7); frame();
    if (round) { doc.setLineWidth(0.2); doc.circle(cx, cy, R - 1.4, "S"); }
    const lh = round ? 3.9 : 4.2, total = lines.length * lh;
    lines.forEach((l, i) => {
      const dy = -total / 2 + lh * (i + 0.5);
      const maxW = round ? 2 * Math.sqrt(Math.max((R - 2.8) ** 2 - dy ** 2, 4)) : rw - 8;
      let fs = l.s;
      doc.setFont("helvetica", l.b ? "bold" : "normal"); doc.setFontSize(fs);
      while (fs > 4.5 && doc.getTextWidth(l.t) > maxW) { fs -= 0.3; doc.setFontSize(fs); }
      doc.text(l.t, cx, cy + dy + 1.1, { align: "center" });
    });
  }
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(120);
  doc.text("Signature", bx + sw + 16, by + 4);
  doc.setTextColor(0); doc.setDrawColor(0); doc.setLineWidth(0.25);
  return doc;
}

if (typeof module !== "undefined") module.exports = { Core, buildPdf };
