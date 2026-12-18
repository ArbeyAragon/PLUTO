/* Pluto · gráficos SVG a mano. Todos devuelven un nodo; el globo y la tabla van incluidos. */
(function (raiz) {
  const { nf } = raiz.PLUTO_TEXTOS, NS = 'http://www.w3.org/2000/svg';
  const el = (t, a = {}, ...h) => { const n = document.createElement(t); for (const k in a) k.startsWith('on') ? n.addEventListener(k.slice(2), a[k]) : a[k] === true ? n.setAttribute(k, '') : a[k] != null && a[k] !== false && n.setAttribute(k, a[k]); n.append(...h.flat(9).filter((x) => x != null && x !== false)); return n; };
  const s = (t, a = {}, ...h) => { const n = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) n.setAttribute(k, a[k]); n.append(...h.flat().filter((x) => x != null)); return n; };
  const globo = () => document.getElementById('globo');
  function decir(ev, lineas) { const g = globo(); g.replaceChildren(...lineas.map((l, i) => el('div', { style: i ? '' : 'font-weight:600' }, l))); g.hidden = false; const r = g.getBoundingClientRect(); g.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, ev.clientX + 14)) + 'px'; g.style.top = (ev.clientY + r.height + 24 > innerHeight ? ev.clientY - r.height - 12 : ev.clientY + 16) + 'px'; }
  const callar = () => { globo().hidden = true; };
  const paso = (r) => { const p = Math.pow(10, Math.floor(Math.log10(r / 4))), m = r / 4 / p; return p * (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1); };
  function marcas(a, b) { const p = paso(b - a || 1), v = []; for (let x = Math.ceil(a / p - 1e-9) * p; x <= b + p * 1e-6; x += p) v.push(Math.abs(x) < 1e-9 ? 0 : x); return v; }
  const tabla = (cab, filas) => el('details', {}, el('summary', {}, 'Ver los números'), el('div', { class: 'rollo' }, el('table', {}, el('thead', {}, el('tr', {}, cab.map((c, i) => el('th', { class: i ? 'n' : null, scope: 'col' }, c)))), el('tbody', {}, filas.map((f) => el('tr', {}, f.map((c, i) => el(i ? 'td' : 'th', { class: i ? 'n' : null, scope: i ? null : 'row' }, String(c)))))))));
  const figura = (titulo, sub, cuerpo, tab, ancho) => el('figure', { class: 'graf' + (ancho ? ' ancho' : '') }, el('figcaption', {}, el('h3', {}, titulo)), sub && el('p', {}, sub), cuerpo, tab);
  const leyenda = (xs) => el('div', { class: 'leyenda' }, xs.map(([n, c, l]) => el('span', {}, el('i', { class: l ? 'lin' : null, style: `background:${c}` }), n)));

  /* líneas: series [{n,c,v}], banda {a,b}, ref {n,v}, por año */
  function lineas({ anios, series, banda, ref, u = '%', dec = 0, desc, tope, alto = 240 }) {
    const W = 560, H = alto, L = 40, R = 84, A = 14, B = 26, todos = series.flatMap((x) => x.v).concat(banda ? [...banda.a, ...banda.b] : [], ref ? [ref.v] : [], [0]).filter(Number.isFinite);
    let lo = Math.min(...todos), hi = Math.max(...todos); if (tope) hi = Math.min(hi, tope); if (hi - lo < 1) hi = lo + 1; const p = paso(hi - lo); hi = Math.ceil(hi / p) * p; lo = Math.floor(lo / p) * p;
    const x = (i) => L + (W - L - R) * i / (anios.length - 1), y = (v) => A + (H - A - B) * (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)), ruta = (v) => v.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q).toFixed(1)}`).join('');
    const g = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': desc });
    for (const m of marcas(lo, hi)) g.append(s('line', { x1: L, x2: W - R, y1: y(m), y2: y(m), stroke: 'var(--raya)' }), s('text', { x: L - 6, y: y(m) + 4, 'text-anchor': 'end' }, nf(m, p < 1 ? 1 : 0)));
    anios.forEach((a, i) => { if (a % 5 === 0 || i === 0) if (!(i > 0 && i < 3)) g.append(s('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, a)); });
    if (banda) g.append(s('path', { d: ruta(banda.b) + banda.a.map((q, i) => [q, i]).reverse().map(([q, i]) => `L${x(i).toFixed(1)} ${y(q).toFixed(1)}`).join('') + 'Z', fill: banda.c, 'fill-opacity': 0.15 }));
    if (ref) g.append(s('line', { x1: L, x2: W - R, y1: y(ref.v), y2: y(ref.v), stroke: 'var(--tinta2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
    for (const q of series) g.append(s('path', { d: ruta(q.v), fill: 'none', stroke: q.c, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const fin = series.map((q) => ({ t: nf(q.v.at(-1), dec) + (u === '%' ? ' %' : ''), y: y(q.v.at(-1)), c: q.c })); if (ref) fin.push({ t: ref.n, y: y(ref.v), r: true });
    fin.sort((a, b) => a.y - b.y).forEach((f, i) => { f.ty = i ? Math.max(f.y, fin[i - 1].ty + 14) : f.y; if (f.c) g.append(s('circle', { cx: W - R, cy: f.y, r: 4, fill: f.c, stroke: 'var(--papel)', 'stroke-width': 2 })); g.append(s('text', { x: W - R + 8, y: f.ty + 4, class: f.r ? null : 'f' }, f.t)); });
    const cruz = s('line', { y1: A, y2: H - B, stroke: 'var(--tinta2)', visibility: 'hidden' }); g.append(cruz);
    const zona = s('rect', { x: L, y: 0, width: W - L - R, height: H, fill: 'transparent' }); g.append(zona);
    zona.addEventListener('pointermove', (ev) => { const b = zona.getBoundingClientRect(), i = Math.max(0, Math.min(anios.length - 1, Math.round((ev.clientX - b.left) / b.width * (anios.length - 1)))); cruz.setAttribute('x1', x(i)); cruz.setAttribute('x2', x(i)); cruz.setAttribute('visibility', 'visible'); decir(ev, [String(anios[i]), ...series.map((q) => `${q.n}: ${nf(q.v[i], dec)}${u === '%' ? ' %' : ' ' + u}`), ...(banda ? [`8 de cada 10 futuros: ${nf(banda.a[i], dec)} a ${nf(banda.b[i], dec)}`] : []), ...(ref ? [ref.n] : [])]); });
    zona.addEventListener('pointerleave', () => { cruz.setAttribute('visibility', 'hidden'); callar(); });
    return g;
  }
  /* barras horizontales divergentes o simples: filas [{n,v,c,t}] */
  function barras({ filas, u = '', dec = 1, desc, izq = 190, lim }) {
    const h = 28, W = 560, H = filas.length * h + 6, vs = filas.map((f) => f.v), hi = Math.max(0, ...vs, lim || 0), lo = Math.min(0, ...vs), D = 64, I = lo < 0 ? 56 : 0, esc = (W - izq - D - I) / (hi - lo || 1), x0 = izq + I - lo * esc;
    const g = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': desc }); g.append(s('line', { x1: x0, x2: x0, y1: 0, y2: H, stroke: 'var(--raya)' }));
    filas.forEach((f, i) => { const w = Math.abs(f.v) * esc, y = i * h + 5, r = Math.min(4, w), neg = f.v < 0;
      const d = neg ? `M${x0} ${y}h${-(w - r)}q${-r} 0 ${-r} ${r}v${18 - 2 * r}q0 ${r} ${r} ${r}h${w - r}z` : `M${x0} ${y}h${w - r}q${r} 0 ${r} ${r}v${18 - 2 * r}q0 ${r} ${-r} ${r}h${-(w - r)}z`;
      const z = s('rect', { x: 0, y: i * h, width: W, height: h, fill: 'transparent' }); z.addEventListener('pointermove', (ev) => decir(ev, [f.n, `${nf(f.v, dec)}${u}`, ...(f.t ? [f.t] : [])])); z.addEventListener('pointerleave', callar);
      g.append(s('text', { x: 0, y: y + 13 }, f.n), s('path', { d, fill: f.c }), s('text', { x: neg ? x0 - w - 6 : x0 + w + 6, y: y + 13, 'text-anchor': neg ? 'end' : 'start', class: 'f' }, (f.mas && f.v > 0 ? '+' : '') + nf(f.v, dec) + u), z); });
    return g;
  }
  /* nube de puntos en una línea: historia de crecimiento */
  function historia({ puntos, marcasV, desc }) {
    const W = 1120, H = 170, L = 10, R = 20, lo = -1, hi = Math.max(9, ...marcasV.map((m) => m.v)) + 0.4, x = (v) => L + (W - L - R) * (Math.max(lo, v) - lo) / (hi - lo), g = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': desc }), pila = {};
    for (const m of marcas(lo, hi)) g.append(s('line', { x1: x(m), x2: x(m), y1: 44, y2: H - 24, stroke: 'var(--raya)' }), s('text', { x: x(m), y: H - 6, 'text-anchor': 'middle' }, nf(m) + ' %'));
    for (const [iso, t, v] of puntos) { const k = Math.round(x(v) / 10), n = (pila[k] = (pila[k] || 0) + 1), c = s('circle', { cx: k * 10, cy: H - 30 - (n - 1) * 8.5, r: 4, fill: 'var(--e1)', 'fill-opacity': 0.75 }); c.addEventListener('pointermove', (ev) => decir(ev, [`${iso}, 24 años desde ${t}`, `${nf(v, 1)} % anual por persona`])); c.addEventListener('pointerleave', callar); g.append(c); }
    marcasV.forEach((m, i) => g.append(s('line', { x1: x(m.v), x2: x(m.v), y1: 14 + i * 14, y2: H - 24, stroke: m.c, 'stroke-width': 2 }), s('text', { x: x(m.v) + (x(m.v) > W * 0.6 ? -6 : 6), y: 14 + i * 14, 'text-anchor': x(m.v) > W * 0.6 ? 'end' : 'start', class: 'f' }, `${m.n}: ${nf(m.v, 1)} %`)));
    return g;
  }
  raiz.PLUTO_GRAF = { el, s, decir, callar, tabla, figura, leyenda, lineas, barras, historia };
})(typeof self !== 'undefined' ? self : this);
