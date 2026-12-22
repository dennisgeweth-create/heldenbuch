// Heldenbuch — Kontrastprüfung für die Oberfläche.
//
// In der Konsole einer laufenden Seite (dev/echt.html, demo.html#buch …):
//   kontrastPruefen()                     ganze Seite
//   kontrastPruefen('.buch-seiten')       nur unterhalb dieser Wurzeln
// Liefert die Texte, deren Kontrast unter WCAG AA liegt — 4,5:1 bei
// normaler, 3:1 bei großer Schrift (ab 24 px, fett ab 18,66 px). Der
// Hintergrund wird aus allen Ebenen darunter gemischt, Verläufe als
// Mittel ihrer Farben; Deckkraft der Vorfahren zählt mit.
(function () {
  const farbe = (t) => {
    const m = /rgba?\(([^)]+)\)/.exec(t || '');
    if (!m) return null;
    const z = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return {r: z[0], g: z[1], b: z[2], a: z.length > 3 ? z[3] : 1};
  };
  const verlaufMittel = (alle) => {
    // Ebenen stehen von oben nach unten: was unter einem Bild liegt (der
    // Lederrand unter dem Pergament), ist dort nicht zu sehen. Das Bild
    // selbst zaehlt mit seiner Grundfarbe.
    const bild = alle.split(/url\(/)[0];
    if (!/gradient\(/.test(bild)) return null;
    // Stehen die Stellen der Farben dabei, zaehlt jede nach ihrer Breite:
    // ein schmaler Schatten am Rand ist nicht der Grund der ganzen Seite.
    const ebenen = bild.split(/(?=(?:linear|radial)-gradient\()/).map(v => {
      const st = [...v.matchAll(/(rgba?\([^)]+\))\s+(-?[\d.]+)%/g)].map(m => ({c: farbe(m[1]), p: +m[2]}));
      if (st.length < 2 || st.length !== (v.match(/rgba?\(/g) || []).length) return null;
      let a = 0, r = 0, g = 0, b = 0, br = 0;
      const nimm = (c, w) => { r += c.r * c.a * w; g += c.g * c.a * w; b += c.b * c.a * w; a += c.a * w; br += w; };
      nimm(st[0].c, Math.max(0, st[0].p)); nimm(st[st.length - 1].c, Math.max(0, 100 - st[st.length - 1].p));
      for (let i = 1; i < st.length; i++) { const w = (st[i].p - st[i - 1].p) / 2; nimm(st[i - 1].c, w); nimm(st[i].c, w); }
      return a ? {r: r / a, g: g / a, b: b / a, a: a / br} : {r: 0, g: 0, b: 0, a: 0};
    }).filter(Boolean);
    const zahl = (bild.match(/gradient\(/g) || []).length;
    if (zahl && ebenen.length === zahl) return ebenen.reverse().reduce((u, o) => {
      const al = o.a + u.a * (1 - o.a);
      return al ? {r: (o.r * o.a + u.r * u.a * (1 - o.a)) / al, g: (o.g * o.a + u.g * u.a * (1 - o.a)) / al,
        b: (o.b * o.a + u.b * u.a * (1 - o.a)) / al, a: al} : o;
    });
    const farben = (bild.match(/rgba?\([^)]+\)/g) || []).map(farbe).filter(Boolean);
    if (!farben.length) return null;
    const s = farben.reduce((x, c) => ({r: x.r + c.r, g: x.g + c.g, b: x.b + c.b, a: x.a + c.a}), {r: 0, g: 0, b: 0, a: 0});
    const n = farben.length;
    return {r: s.r / n, g: s.g / n, b: s.b / n, a: s.a / n};
  };
  const ueber = (oben, unten) => ({
    r: oben.r * oben.a + unten.r * (1 - oben.a),
    g: oben.g * oben.a + unten.g * (1 - oben.a),
    b: oben.b * oben.a + unten.b * (1 - oben.a), a: 1});
  const hell = (c) => {
    const k = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * k(c.r) + 0.7152 * k(c.g) + 0.0722 * k(c.b);
  };
  const verhaeltnis = (a, b) => {
    const x = hell(a), y = hell(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const grund = (el) => {
    const ebenen = [];
    let opak = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const st = getComputedStyle(e);
      opak *= +st.opacity;
      const bild = st.backgroundImage && st.backgroundImage !== 'none' ? verlaufMittel(st.backgroundImage) : null;
      if (bild) ebenen.push(bild);
      const f = farbe(st.backgroundColor);
      if (f && f.a > 0) ebenen.push(f);
      if (ebenen.length && ebenen[ebenen.length - 1].a >= 0.99) break;
    }
    let c = {r: 32, g: 36, b: 43, a: 1};
    for (let i = ebenen.length - 1; i >= 0; i--) c = ueber(ebenen[i], c);
    return {c, opak};
  };
  window.kontrastPruefen = (wurzeln) => {
    const quellen = wurzeln ? [...document.querySelectorAll(wurzeln)] : [document.body];
    const raus = [];
    const gesehen = new Set();
    quellen.forEach(q => q.querySelectorAll('*').forEach(el => {
      if (gesehen.has(el)) return; gesehen.add(el);
      if (['SCRIPT', 'STYLE', 'svg', 'path', 'OPTION'].includes(el.tagName)) return;
      const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
      if (!text) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none') return;
      if (el.closest('[hidden], [aria-hidden="true"]')) return;
      const t0 = farbe(st.color); if (!t0) return;
      // Ein filter: brightness() am Element oder darüber dunkelt die Schrift ab.
      let hellig = 1;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
        const m = /brightness\(([\d.]+)\)/.exec(getComputedStyle(e).filter || '');
        if (m) hellig *= +m[1];
      }
      const t = {r: t0.r * hellig, g: t0.g * hellig, b: t0.b * hellig, a: t0.a};
      const {c, opak} = grund(el);
      const vorn = ueber({...t, a: t.a * opak}, c);
      const v = verhaeltnis(vorn, c);
      const px = parseFloat(st.fontSize), fett = (+st.fontWeight || 400) >= 700;
      const gross = px >= 24 || (fett && px >= 18.66);
      const soll = gross ? 3 : 4.5;
      if (v < soll) raus.push({
        v: Math.round(v * 100) / 100, soll, text: text.slice(0, 40),
        wo: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
        eltern: (el.parentElement && typeof el.parentElement.className === 'string' ? el.parentElement.className.split(' ')[0] : ''),
        farbe: st.color, grund: 'rgb(' + [c.r, c.g, c.b].map(Math.round).join(',') + ')',
        aus: el.disabled || !!el.closest(':disabled') });
    }));
    return raus.sort((a, b) => a.v - b.v);
  };
})();
