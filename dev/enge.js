// Findet, was auf einer Fläche keinen Platz hat: abgeschnittene Schrift,
// überstehende Kästen, Knöpfe über Text. In der Konsole:
//   engePruefen('.buch-seite')
window.engePruefen = (wurzel) => {
  const aus = [], sicht = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
  const name = (e) => e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ').join('.');
  document.querySelectorAll(wurzel).forEach(w => {
    const seite = w.getBoundingClientRect();
    w.querySelectorAll('*').forEach(e => {
      if (e.closest('svg, .buch-wende, .buch-niete') || !sicht(e)) return;
      const text = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).map(n => n.data.trim()).join(' ');
      const r = e.getBoundingClientRect();
      if (r.right > seite.right + 1 || r.left < seite.left - 1) aus.push({was: 'ragt aus der Seite', wo: name(e), text: text.slice(0, 40)});
      if (!text || /^(INPUT|SELECT|TEXTAREA|OPTION)$/.test(e.tagName)) return;
      if (getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !/preview/.test(e.className)) aus.push({was: 'gekürzt', wo: name(e), text: text.slice(0, 40)});
      const q = document.createRange(); q.selectNodeContents(e);
      const t = q.getBoundingClientRect();
      for (let p = e; p && p !== w; p = p.parentElement) {
        const s = getComputedStyle(p), k = p.getBoundingClientRect();
        if (s.overflow !== 'visible' && (k.height < 3 || /preview/.test(p.className))) break;  // zugeklappt oder als Anriss gedacht
        if (s.overflowX !== 'visible' && (t.right > k.right + 1.5 || t.left < k.left - 1.5)) { aus.push({was: 'abgeschnitten', wo: name(e), text: text.slice(0, 40)}); break; }
        if (s.overflowY === 'hidden' && t.bottom > k.bottom + 2.5 + parseFloat(getComputedStyle(e).fontSize) * 0.2 && !/auto|scroll/.test(s.overflowY)) { aus.push({was: 'unten abgeschnitten', wo: name(e), text: text.slice(0, 40)}); break; }
      }
      w.querySelectorAll('.gear-slot-info').forEach(b => {
        if (b.contains(e)) return;
        const k = b.getBoundingClientRect();
        if (t.right > k.left + 1 && t.left < k.right - 1 && t.bottom > k.top + 1 && t.top < k.bottom - 1) aus.push({was: 'unter einem Knopf', wo: name(e), text: text.slice(0, 40)});
      });
    });
  });
  return aus;
};
