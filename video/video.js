/* Pluto · el video. Todo lo que se ve es función del tiempo t: por eso se puede pausar, saltar y grabar cuadro a cuadro. */
(function () {
  const V = window.PLUTO_VIDEO, C = V.cifras, G = V.graf, NS = 'http://www.w3.org/2000/svg', $ = (id) => document.getElementById(id);
  const nf = (x, d = 0) => (+(+x).toFixed(d)).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const pon = (n, a, h) => { for (const k in a) if (a[k] != null && a[k] !== false) n.setAttribute(k, a[k]); n.append(...h.flat(3).filter((x) => x != null && x !== false)); return n; };
  const s = (t, a = {}, ...h) => pon(document.createElementNS(NS, t), a, h), el = (t, a = {}, ...h) => pon(document.createElement(t), a, h);
  const clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), suave = (x) => 1 - Math.pow(1 - clip(x), 3);
  const K = { tinta: '#2A1638', tinta2: '#625272', raya: '#D8D2E4', gris: '#B9B2CC', azul: '#3F5BD6', rosa: '#C42D63', oro: '#E9B82F', violeta: '#8B6CC9', rojo: '#B3123F', hondo: '#DFDBEC', tenue: '#F6DDE6' };
  const ESTADO = [K.azul, K.violeta, '#D9679A', K.rojo];
  const tx = (x, y, t, c = 't', a = 'start') => s('text', { x, y, class: c, 'text-anchor': a }, t);
  const ver = (n, x) => { n.style.opacity = x; };
  const moneda = (g, x, y, r) => g.append(s('circle', { cx: x, cy: y, r, fill: K.oro }), s('circle', { cx: x, cy: y, r: r * 0.8, fill: 'none', stroke: K.tinta, 'stroke-opacity': 0.3, 'stroke-width': r * 0.06 }), s('path', { d: `M${x - r} ${y - r * 0.3} L${x + r} ${y - r * 0.44} L${x + r} ${y + 0.04 * r} L${x - r} ${y + 0.18 * r}Z`, fill: K.rosa }));

  /* piezas de gráfica */
  function ejes(g, { x0, y0, w, h, lo = 0, hi, marcas, muro, muroDer, u = ' %' }) {
    const X = (i) => x0 + (i / 24) * w, Y = (v) => y0 + h - ((v - lo) / (hi - lo)) * h;
    for (const m of marcas) g.append(s('line', { x1: x0, x2: x0 + w, y1: Y(m), y2: Y(m), stroke: K.raya }), tx(x0 - 10, Y(m) + 6, nf(m) + u, 't', 'end'));
    for (const a of [2026, 2030, 2035, 2040, 2045, 2050]) g.append(tx(X(a - 2026), y0 + h + 26, a, 't', 'middle'));
    if (muro) g.append(s('line', { x1: x0, x2: x0 + w, y1: Y(muro), y2: Y(muro), stroke: K.tinta, 'stroke-width': 2.5, 'stroke-dasharray': '9 7' }), muroDer ? tx(x0 + w, Y(muro) - 10, `El muro: ${nf(muro)} %`, 'f', 'end') : tx(x0 + 8, Y(muro) - 10, `El muro: ${nf(muro)} %`, 'f'));
    return { X, Y };
  }
  function trazo(g, pts, color) { // línea que se dibuja sola
    const p = s('path', { d: pts.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(''), fill: 'none', stroke: color, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': '1 1' });
    g.append(p); return (k) => { p.style.strokeDashoffset = 1 - clip(k); p.style.opacity = k > 0.002 ? 1 : 0; };
  }
  const hastaMuro = (v, crisis, e) => { const i = crisis - 2026, pts = v.slice(0, i).map((d, j) => [e.X(j), e.Y(d)]); pts.push([e.X(i), e.Y(G.lim)]); return pts; };
  const equis = (x, y, r = 11, c = K.rojo) => s('path', { d: `M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round', fill: 'none' });
  function gente(g, x, y, paso, r, cuadro) { // cien personas, de abajo hacia arriba
    const v = []; for (let i = 0; i < 100; i++) { const cx = x + (i % 10) * paso, cy = y + (9 - Math.floor(i / 10)) * paso; const n = cuadro ? s('rect', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rx: 3, fill: K.gris }) : s('circle', { cx, cy, r, fill: K.gris }); v.push(n); g.append(n); }
    return (color) => v.forEach((n, i) => n.setAttribute('fill', color(i)));
  }
  const barraH = (g, x, y, w, h, color) => { const r = s('rect', { x, y, width: 0, height: h, rx: 5, fill: color }); g.append(r); return (k) => r.setAttribute('width', Math.max(0, w * suave(k))); };
  const grupo = (g, ...h) => { const n = s('g', {}, ...h); g.append(n); return n; };

  /* ───── las escenas: monta una vez y devuelve cómo se ve en cada instante ───── */
  const ESCENAS = {
    pregunta(g) {
      const a = grupo(g), b = grupo(g), c = grupo(g); moneda(a, 110, 150, 78); a.append(tx(205, 190, 'Pluto', 'xl'), tx(34, 290, 'La prueba ácida', 'h'), tx(34, 328, 'de una promesa.', 'h'));
      ['¿Puede Colombia pagarle', 'un ingreso mínimo a toda', 'su gente de aquí a 2050?'].forEach((l, i) => b.append(tx(520, 70 + i * 58, l, 'q')));
      const filas = [['Como se promete en campaña', G.tiras.campana], ['De otra manera', G.tiras.garantia]].map(([n, v], j) => { c.append(tx(520, 262 + j * 84, n, 'f')); return v.map((e, i) => { const r = s('rect', { x: 520 + i * 25.6, y: 274 + j * 84, width: 23.6, height: 30, rx: 3, fill: ESTADO[e] }); c.append(r); return r; }); });
      c.append(tx(520, 408, '2026', 't'), tx(1160, 408, '2050', 't', 'end'), tx(840, 408, 'Violeta: paga. Rosado: vive de prestado. Rojo: sin pagar.', 't', 'middle'));
      return ({ a: ap, p }) => { ver(a, ap(0)); ver(b, ap(1)); ver(c, ap(2)); filas.forEach((f, j) => f.forEach((r, i) => ver(r, clip(p(2) * 60 - i - j * 14)))); };
    },
    partida(g) {
      const a = grupo(g), b = grupo(g), c = grupo(g), pinta = gente(a, 40, 30, 31, 11.5);
      a.append(tx(20, 366, `${nf(C.hoyBajo)} de cada 100`, 'g'), tx(20, 396, 'viven con menos de US$ 8,30 al día', 't'));
      b.append(tx(420, 60, 'Lo que debe el Estado', 't'), tx(420, 118, `${nf(C.deudaHoy)} % del PIB`, 'g'), s('rect', { x: 420, y: 150, width: 340, height: 50, rx: 6, fill: K.hondo }));
      const deuda = barraH(b, 420, 150, 340 * C.deudaHoy / 100, 50, K.azul), xm = 420 + 340 * C.lim / 100;
      b.append(s('line', { x1: xm, x2: xm, y1: 132, y2: 218, stroke: K.tinta, 'stroke-width': 4 }), tx(xm, 244, `El muro: ${nf(C.lim)} %`, 'f', 'middle'), tx(420, 300, 'Si la deuda pasa del muro,', 't'), tx(420, 326, 'nadie le presta más. Es un supuesto.', 't'));
      c.append(tx(830, 60, 'Mayores de 65 años, de cada 100', 't'));
      const bs = [[C.viejosHoy, '2026', K.gris], [C.viejos2050, '2050', K.violeta]].map(([v, n, col], i) => { const r = s('rect', { x: 850 + i * 150, y: 300, width: 110, height: 0, rx: 6, fill: col }), t = tx(905 + i * 150, 0, nf(v), 'g', 'middle'); c.append(r, t, tx(905 + i * 150, 328, n, 't', 'middle')); return (k) => { const h = 8.6 * v * suave(k); r.setAttribute('height', h); r.setAttribute('y', 300 - h); t.setAttribute('y', 288 - h); }; });
      c.append(tx(830, 372, `+${nf(C.edad, 1)} puntos del PIB`, 'f'), tx(830, 398, 'en pensiones y salud', 't'));
      return ({ a: ap, p }) => { ver(a, ap(0)); const n = Math.round(C.hoyBajo * clip(p(0) * 1.6)); pinta((i) => (i < n ? K.rosa : K.gris)); ver(b, ap(1)); deuda(p(1) * 2.2); ver(c, ap(2)); bs.forEach((f, i) => f(p(2) * 2.5 - i * 0.5)); };
    },
    nada(g) {
      const e = ejes(g, { x0: 80, y0: 16, w: 760, h: 330, hi: 100, marcas: [0, 25, 50, 75, 100], muro: G.lim }), b = grupo(g), c = grupo(g);
      g.append(s('circle', { cx: e.X(0), cy: e.Y(G.deuda.nada[0]), r: 8, fill: K.azul }), tx(e.X(0) + 14, e.Y(G.deuda.nada[0]) + 34, `Hoy: ${nf(C.deudaHoy)} %`, 'f'));
      const l1 = trazo(g, G.deuda.nada.map((d, i) => [e.X(i), e.Y(d)]), K.azul), l2 = trazo(g, hastaMuro(G.deuda.nadaSin, G.crisis.nadaSin, e), K.rosa);
      b.append(tx(e.X(24) + 12, e.Y(C.nadaDeuda) + 7, `${nf(C.nadaDeuda)} %`, 'g'), tx(e.X(24) - 8, e.Y(C.nadaDeuda) + 44, 'Sin hacer nada', 'f', 'end'));
      const xc = e.X(G.crisis.nadaSin - 2026); c.append(equis(xc, e.Y(G.lim)), tx(xc + 20, e.Y(G.lim) + 34, `Sin el ajuste: crisis en ${G.crisis.nadaSin}`, 'f'));
      c.append(tx(900, 150, 'El ajuste que el FMI', 't'), tx(900, 176, 'ya da por hecho', 't'), tx(900, 236, `−${nf(C.ajusteDe, 1)}  a  +${nf(C.ajusteA, 1)}`, 'g'), tx(900, 268, '% del PIB, balance del', 't'), tx(900, 294, 'Estado antes de intereses', 't'));
      return ({ a: ap, p }) => { l1(p(1) * 1.5); ver(b, suave(p(1) * 3 - 1.8)); l2(p(2) * 2.2 - 1); ver(c, ap(2)); };
    },
    campana(g) {
      const a = grupo(g), b = grupo(g), c = grupo(g);
      a.append(tx(20, 50, 'Un piso para todos.', 'h'), tx(20, 90, '¿Quién paga? Siguiente pregunta.', 'h'));
      b.append(tx(20, 168, 'Todo lo que recauda hoy el Estado', 't'), tx(20, 266, 'El piso para todos, cada año', 't'));
      const b1 = barraH(b, 20, 180, 360, 44, K.gris), b2 = barraH(b, 20, 278, 360 * C.univNeto / C.recaudo, 44, K.rosa);
      b.append(tx(392, 212, `${nf(C.recaudo, 1)} %`, 'f'), tx(32 + 360 * C.univNeto / C.recaudo, 310, `${nf(C.univNeto, 1)} % del PIB`, 'f'));
      const e = ejes(c, { x0: 560, y0: 16, w: 580, h: 270, hi: 100, marcas: [0, 50, 100], muro: G.lim, muroDer: true }), l = trazo(c, hastaMuro(G.deuda.campana, G.crisis.campana, e), K.rosa), xc = e.X(G.crisis.campana - 2026), d = grupo(c, equis(xc, e.Y(G.lim)), tx(xc + 20, e.Y(G.lim) + 36, `Choca en ${G.crisis.campana}`, 'g'));
      const celdas = G.tiras.campana.map((x, i) => { const r = s('rect', { x: 560 + i * 23.2, y: 352, width: 21.4, height: 26, rx: 3, fill: ESTADO[x] }); c.append(r); return r; });
      c.append(tx(560, 404, 'Violeta: paga. Rosado: vive de prestado. Rojo: sin pagar.', 't'));
      return ({ a: ap, p }) => { ver(a, ap(0)); ver(b, ap(1)); b1(p(1) * 2.5); b2(p(1) * 2.5 - 0.6); ver(c, ap(2)); l(p(2) * 2.2); ver(d, suave(p(2) * 3 - 1.3)); celdas.forEach((r, i) => ver(r, clip(p(2) * 40 - i))); };
    },
    atajos(g) {
      const x0 = 330, w = 560, X = (a) => x0 + (a - 2026) / 24 * w, cab = grupo(g, tx(0, 28, 'Cuántos años dura cada atajo antes de romperse', 'f'));
      for (const a of [2026, 2030, 2035, 2040, 2045, 2050]) cab.append(s('line', { x1: X(a), x2: X(a), y1: 62, y2: 400, stroke: K.raya }), tx(X(a), 54, a, 't', 'middle'));
      const notas = (q) => q.pide ? [`Se piden ${nf(q.pide, q.pide < 10 ? 1 : 0)}, llegan ${nf(q.llega, q.llega < 9 ? 1 : 0)}`, `El piso cuesta ${nf(C.univNeto)}`] : q.nota ? ['Inflación de más', 'de 1.000 %'] : [`Empieza a pagar en ${C.roboInicio},`, 'ocho años más tarde'];
      const filas = G.atajos.map((q, i) => { const y = 84 + i * 80, f = grupo(g); f.append(tx(0, y + 30, q.n, 'f'), s('rect', { x: x0, y, width: w, height: 44, rx: 6, fill: K.tenue }));
        const b = barraH(f, x0, y, X(q.hasta) - x0, 44, K.azul), fin = grupo(f, equis(X(q.hasta), y + 22, 12), tx(X(q.hasta) + 22, y + 30, q.nota ? `Inflación desde ${q.hasta}` : `Crisis en ${q.hasta}`, 'f'));
        notas(q).forEach((l, j) => f.append(tx(915, y + 18 + j * 24, l, 't'))); return { f, b, fin }; });
      return ({ a: ap, p }) => { ver(cab, ap(0)); filas.forEach((q, i) => { ver(q.f, ap(i + 1)); q.b(p(i + 1) * 3); ver(q.fin, suave(p(i + 1) * 3 - 1)); }); };
    },
    garantia(g) {
      const a = grupo(g), b = grupo(g), c = grupo(g), d = grupo(g), base = 330, u = 130;
      a.append(tx(0, 30, 'Paga más a quien menos tiene,', 't'), tx(0, 56, 'y se retira poco a poco', 't'), s('line', { x1: 0, x2: 330, y1: base, y2: base, stroke: K.tinta2 }));
      const pagos = [0.15, 0.35, 0.55, 0.8, 1.1, 1.5].map((x, i) => { const bx = 14 + i * 52, pago = Math.max(0, 1 - 0.5 * x); a.append(s('rect', { x: bx, y: base - x * u, width: 40, height: x * u, fill: K.gris })); const r = s('rect', { x: bx, y: base - x * u, width: 40, height: 0, fill: K.oro }); a.append(r); return (k) => { const h = pago * u * suave(k); r.setAttribute('height', h); r.setAttribute('y', base - x * u - h); }; });
      a.append(s('line', { x1: 0, x2: 330, y1: base - u, y2: base - u, stroke: K.tinta, 'stroke-width': 2.5, 'stroke-dasharray': '9 7' }), tx(0, 362, 'Gris: lo que ya gana cada quien.', 't'), tx(0, 387, 'Dorado: lo que pone la garantía.', 't'), tx(0, 412, 'Punteada: la línea de ingreso.', 't'));
      const filas = [['Piso para todos', C.univNeto, K.rosa], ['Garantía', C.garNeto, K.azul], ['Impuestos nuevos que llegan', C.garLlega, K.violeta]].map(([n, v, col], i) => { b.append(tx(390, 30 + i * 76, n, 't'), tx(402 + 26 * v, 68 + i * 76, `${nf(v, 1)} %`, 'f')); return barraH(b, 390, 40 + i * 76, 26 * v, 40, col); });
      c.append(tx(390, 290, 'Deuda en 2050, caso central', 't'), tx(390, 342, `${nf(C.garDeuda)} % del PIB`, 'g'), tx(390, 372, `Hoy: ${nf(C.deudaHoy)} %. En la mitad de los futuros`, 't'), tx(390, 397, `simulados: ${nf(C.garMediana)} % o más.`, 't'));
      const pinta = gente(d, 850, 20, 29, 10.5); d.append(tx(835, 350, `De ${nf(C.sinPlanBajo)} a ${nf(C.garBajo)} de cada 100`, 'g'), tx(835, 378, 'bajo la línea en 2050, si cobran 65 de 100', 't'), tx(835, 403, `La línea sube con el ingreso: US$ ${nf(C.linea2050, 2)}`, 't'));
      return ({ a: ap, p }) => { ver(a, ap(0)); pagos.forEach((f, i) => f(p(0) * 2.4 - 0.5 - i * 0.12)); ver(b, ap(1)); filas.forEach((f, i) => f(p(1) * 3 - i * 0.5)); ver(c, ap(2)); ver(d, ap(3)); const n0 = Math.round(C.sinPlanBajo), n1 = Math.round(C.garBajo), n = Math.round(n0 - (n0 - n1) * clip(p(3) * 2 - 0.5)); pinta((i) => (i < n ? K.rosa : i < n0 ? K.azul : K.gris)); };
    },
    mapa(g) {
      const x0 = 100, y0 = 14, w = 640, h = 330, X = (d) => x0 + (d - 30) / 70 * w, Y = (b) => y0 + h - b / 55 * h, a = grupo(g), b = grupo(g), c = grupo(g);
      for (const m of [0, 10, 20, 30, 40, 50]) a.append(s('line', { x1: x0, x2: x0 + w, y1: Y(m), y2: Y(m), stroke: K.raya }), tx(x0 - 10, Y(m) + 6, m, 't', 'end'));
      for (const m of [40, 60, 80, 100]) a.append(tx(X(m), y0 + h + 26, m + ' %', 't', 'middle'));
      a.append(tx(x0, y0 + h + 56, 'Deuda en 2050, % del PIB', 't'), tx(x0 + 8, y0 + 18, 'Gente bajo la línea, de cada 100', 't'));
      const CORTO = { nada: 'No hacer nada', campana: 'Campaña', ricos: 'Solo ricos', imprenta: 'Imprenta', musk: 'Robots', nordico: 'Nórdico', garantia: 'Garantía', focal: 'Focalizada', fondo: 'Dividendo' };
      for (const q of G.mapa.filter((x) => !x.crisis)) a.append(s('circle', { cx: X(q.d), cy: Y(q.bajo), r: 11, fill: q.k === 'garantia' ? K.azul : K.violeta, stroke: '#fff', 'stroke-width': 2 }), tx(X(q.d) + (q.k === 'garantia' ? 32 : 18), Y(q.bajo) + 6, CORTO[q.k], 'f'));
      b.append(s('rect', { x: 800, y: y0, width: 370, height: h, rx: 8, fill: K.tenue }), tx(985, y0 + h + 30, 'Terminaron en crisis o en inflación', 'f', 'middle'));
      G.mapa.filter((x) => x.crisis).sort((p, q) => q.bajo - p.bajo).forEach((q, i) => { const x = i % 2 ? 1000 : 836; b.append(equis(x, Y(q.bajo), 9), tx(x + 18, Y(q.bajo) + 6, CORTO[q.k], 'f')); });
      const gq = G.mapa.find((x) => x.k === 'garantia'); c.append(s('circle', { cx: X(gq.d), cy: Y(gq.bajo), r: 22, fill: 'none', stroke: K.azul, 'stroke-width': 4 }), s('path', { d: `M${X(48)} ${Y(3)} L${X(34)} ${Y(0.6)} M${X(34)} ${Y(0.6)} l14 -9 M${X(34)} ${Y(0.6)} l15 6`, stroke: K.tinta, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }), tx(X(49), Y(3) + 6, 'La esquina buena', 'f'));
      return ({ a: ap }) => { ver(a, ap(0)); ver(b, ap(1)); ver(c, ap(2)); };
    },
    riesgo(g) {
      const e = ejes(g, { x0: 80, y0: 16, w: 500, h: 330, hi: 120, marcas: [0, 40, 80, 120], muro: G.lim }), F = G.abanico, id = 'recorte-abanico';
      const cr = s('rect', { x: 80, y: 0, width: 0, height: 420 }); g.append(s('clipPath', { id }, cr));
      const z = s('g', { 'clip-path': `url(#${id})` }); g.append(z);
      z.append(s('path', { d: F.p90.map((v, i) => (i ? 'L' : 'M') + e.X(i).toFixed(1) + ' ' + e.Y(v).toFixed(1)).join('') + F.p10.map((v, i) => [v, i]).reverse().map(([v, i]) => 'L' + e.X(i).toFixed(1) + ' ' + e.Y(v).toFixed(1)).join('') + 'Z', fill: K.azul, 'fill-opacity': 0.2 }), s('path', { d: F.p50.map((v, i) => (i ? 'L' : 'M') + e.X(i).toFixed(1) + ' ' + e.Y(v).toFixed(1)).join(''), fill: 'none', stroke: K.azul, 'stroke-width': 5 }));
      g.append(tx(80, 400, 'Deuda con la garantía. La mancha: 8 de cada 10 futuros.', 't'));
      const bloques = [[660, C.garAguanta, 'Garantía'], [930, C.garMasAguanta, 'Impuestos subidos la mitad']].map(([x, v, n]) => { const q = grupo(g), pinta = gente(q, x + 12, 70, 24, 10, true); q.append(tx(x, 40, n, 't'), tx(x, 344, `Aguanta en ${nf(v)}`, 'g'), tx(x, 374, 'de cada 100 futuros', 't')); return { q, pinta, v: Math.round(v) }; });
      return ({ a: ap, p }) => { cr.setAttribute('width', 510 * clip(p(0) * 1.4)); bloques.forEach((b, i) => { ver(b.q, ap(i + 1)); const n = Math.round(100 * clip(p(i + 1) * 2.5)); b.pinta((j) => (j >= n ? K.gris : j < b.v ? K.azul : K.rosa)); }); };
    },
    propuestas(g) {
      const P5 = [
        ['Garantía, no piso universal', `Cuesta ${nf(C.garNeto, 1)} % del PIB al año, contra ${nf(C.univNeto, 1)} %.`],
        ['Impuestos con nombre desde el primer día', `Sin ellos, crisis en ${C.garSinImpCrisis}. Subidos la mitad, aguanta en ${nf(C.garMasAguanta)} de 100 futuros y no en ${nf(C.garAguanta)}.`],
        ['El ajuste que el FMI da por hecho', `${nf(C.ajuste)} puntos en cinco años. Sin nada de él, la garantía quiebra en ${C.garSinAjusteCrisis}, aun con más impuestos.`],
        ['Inscripción automática', `Si cobran 80 de cada 100 y no 65: ${nf(C.accesoBajo)} bajo la línea, no ${nf(C.garBajo)}. Con las propuestas 2 y 4 juntas aguanta en ${nf(C.paqueteAguanta)} de 100.`],
        ['Empezar por la línea oficial de pobreza', `Cuesta ${nf(C.oficialNeto, 1)} % y no ${nf(C.garNeto, 1)} %. Aguanta en ${nf(C.oficialAguanta)} de 100 futuros y no en ${nf(C.garAguanta)}.`],
        ['Sin atajos', `Ni emisión, ni robots, ni crecer ${nf(C.crecNecesita, 1)} % anual por persona: se espera ${nf(C.crecEspera, 1)} %.`]];
      const filas = P5.map(([t, b], i) => { const y = 34 + i * 67, num = tx(52, y + 18, i + 1, 'num', 'middle'), q = grupo(g, tx(100, y, t, 'h'), tx(100, y + 28, b, 't')); g.append(num); return { num, q }; });
      return ({ a: ap }) => filas.forEach((f, i) => { ver(f.num, 0.22 + 0.78 * ap(i + 1)); ver(f.q, ap(i + 1)); });
    },
    paises(g) {
      const ORDEN = ['sostiene', 'incompleto', 'bola', 'quiebra', 'impagable', 'inflacion'], color = (e) => (e === 'sostiene' ? K.azul : e === 'incompleto' ? K.violeta : K.rojo);
      const fichas = [...G.paises].sort((p, q) => ORDEN.indexOf(p.e) - ORDEN.indexOf(q.e)).map((q, i) => { const x = 20 + (i % 6) * 192, y = 6 + Math.floor(i / 6) * 84; return grupo(g, s('rect', { x, y, width: 180, height: 72, rx: 8, fill: color(q.e) }), tx(x + 90, y + 44, q.n, 'ficha', 'middle')); });
      const pie = grupo(g); [[K.azul, `Cumple: ${C.cumplen}`], [K.violeta, `Aguanta sin cumplir: ${C.aMedias}`], [K.rojo, `No se sostiene: ${C.noAguantan}`]].forEach(([c, t], i) => pie.append(s('rect', { x: [20, 200, 500][i], y: 356, width: 26, height: 26, rx: 5, fill: c }), tx([20, 200, 500][i] + 36, 377, t, 'f')));
      const fin = grupo(g, tx(1160, 377, 'No hay receta universal.', 'h', 'end'));
      return ({ a: ap, t, f }) => { fichas.forEach((n, i) => ver(n, suave((t - f[0].t0 - i * 0.1) / 0.4))); ver(pie, ap(0)); ver(fin, ap(1)); };
    },
    limites(g) {
      const L = [['6 %', 'Es lo que el modelo explica de las diferencias entre países a 24 años.', 'El resto es la mancha de las gráficas.'], [`${nf(C.lim)} %`, 'El muro de la deuda es un supuesto.', 'El año de una crisis es una advertencia, no una cita.'], ['Modelo', 'No es una recomendación oficial.', 'Sirve para comparar promesas, no para adivinar el futuro.']];
      const filas = L.map(([n, a, b], i) => grupo(g, tx(250, 70 + i * 110, n, 'xl2', 'end'), tx(290, 44 + i * 110, a, 'h'), tx(290, 78 + i * 110, b, 't')));
      const fin = grupo(g, s('rect', { x: 0, y: 0, width: 1180, height: 420, fill: '#ECEAF4' })); moneda(fin, 400, 190, 92); fin.append(tx(515, 216, 'Pluto', 'xl'), tx(515, 270, 'Las cuentas no tienen por qué ser ciegas.', 'h'), tx(515, 318, 'arbeyaragon.github.io/PLUTO', 'f'));
      return ({ a: ap }) => { filas.forEach((f, i) => ver(f, ap(i))); ver(fin, ap(3)); };
    },
  };

  /* ───── escenario ───── */
  const lienzo = $('lienzo'), montadas = V.escenas.map((e) => { const g = s('g', { 'data-escena': e.id }); lienzo.append(g); g.style.display = 'none'; return { e, g, pinta: ESCENAS[e.id](g) }; });
  const marca = $('sello'); moneda(marca, 22, 22, 20);
  let actual = -1;
  function pinta(t) {
    t = clip(t, 0, V.dur); const j = V.escenas.findIndex((e) => t < e.t1), i = j < 0 ? V.escenas.length - 1 : j, m = montadas[i], e = m.e, f = e.frases;
    if (actual !== i) { montadas.forEach((x) => { x.g.style.display = x === m ? '' : 'none'; }); $('titulo').textContent = e.titulo; $('cuenta').textContent = `${i + 1} de ${V.escenas.length}`; $('base').textContent = e.base; actual = i; document.querySelectorAll('#capitulos button').forEach((b, j) => b.setAttribute('aria-current', j === i ? 'true' : 'false')); }
    ver(m.g, Math.min(i ? suave((t - e.t0) / 0.45) : 1, i < montadas.length - 1 ? suave((e.t1 - t) / 0.3) : 1));
    m.pinta({ t, f, a: (k) => (i === 0 && k === 0 ? 1 : f[k] ? suave((t - f[k].t0 + 0.15) / 0.6) : 0) /* el primer cuadro nunca está vacío */, p: (k) => (f[k] ? clip((t - f[k].t0) / (f[k].t1 - f[k].t0)) : 0) });
    let fr = ''; for (const x of f) if (t >= x.t0 - 0.12) fr = x.texto; if ($('frase').textContent !== fr) $('frase').textContent = fr;
    $('avance').style.width = (100 * t / V.dur) + '%';
  }
  window.PLUTO_VIDEO_IR = pinta;

  /* ───── controles ───── */
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const audio = $('audio'), boton = $('jugar'), barra = $('barra'), reloj = $('reloj'); let mudo = !V.conVoz, sonando = false, t0 = 0, base = 0, cuadro = 0;
  const ahora = () => (mudo ? Math.min(V.dur, base + (sonando ? (performance.now() - t0) / 1000 : 0)) : audio.currentTime);
  function refresca() { const t = ahora(); pinta(t); barra.value = t; barra.setAttribute('aria-valuetext', `${mmss(t)} de ${mmss(V.dur)}`); reloj.textContent = `${mmss(t)} / ${mmss(V.dur)}`; if (t >= V.dur - 0.05 && sonando) para(true); }
  const ciclo = () => { refresca(); if (sonando) cuadro = requestAnimationFrame(ciclo); };
  function para(fin) { sonando = false; base = fin ? 0 : ahora(); if (!mudo) audio.pause(); cancelAnimationFrame(cuadro); boton.textContent = fin ? 'Ver de nuevo' : 'Reproducir'; if (fin && !mudo) audio.currentTime = 0; }
  function suena() { if (ahora() >= V.dur - 0.05) salta(0); sonando = true; t0 = performance.now(); boton.textContent = 'Pausa'; if (!mudo) audio.play().catch(() => { mudo = true; base = audio.currentTime || 0; t0 = performance.now(); $('aviso').hidden = false; }); ciclo(); }
  function salta(t) { t = clip(t, 0, V.dur - 0.01); base = t; t0 = performance.now(); if (!mudo) audio.currentTime = t; refresca(); }
  audio.addEventListener('error', () => { mudo = true; $('aviso').hidden = false; });
  boton.addEventListener('click', () => (sonando ? para() : suena()));
  $('escenario').addEventListener('click', () => (sonando ? para() : suena()));
  barra.max = V.dur; barra.addEventListener('input', () => salta(+barra.value));
  addEventListener('keydown', (ev) => { if (ev.altKey || ev.ctrlKey || ev.metaKey) return; const tag = ev.target.tagName, k = ev.key; if (k === ' ' && !/^(BUTTON|A|SUMMARY)$/.test(tag)) { ev.preventDefault(); sonando ? para() : suena(); } if ((k === 'ArrowRight' || k === 'ArrowLeft') && !/^(A|SUMMARY)$/.test(tag)) { ev.preventDefault(); salta(ahora() + (k === 'ArrowRight' ? 5 : -5)); } });
  $('capitulos').append(...V.escenas.map((e, i) => el('li', {}, el('button', { type: 'button' }, `${e.titulo} `, el('span', {}, mmss(e.t0))))));
  document.querySelectorAll('#capitulos button').forEach((b, i) => b.addEventListener('click', () => { salta(V.escenas[i].t0 + 0.02); if (!sonando) suena(); }));
  $('guion').append(...V.escenas.flatMap((e) => [el('h3', {}, e.titulo), el('p', {}, e.frases.map((f) => f.texto).join(' ')), el('p', { class: 'fuente' }, 'En qué se apoya: ' + e.base)]));
  const P5 = [
    ['Prometer una garantía de ingresos, no un piso universal', `El piso universal cuesta ${nf(C.univNeto, 1)} % del PIB al año y lleva a una crisis de deuda en ${C.univCrisis}. La garantía cuesta ${nf(C.garNeto, 1)} % y, en el caso central, deja la deuda en ${nf(C.garDeuda)} % (hoy ${nf(C.deudaHoy)} %). En la mitad de mil futuros simulados termina en ${nf(C.garMediana)} % o más.`, 'Simulación de Pluto sobre encuestas de hogares del Banco Mundial y cuentas fiscales del FMI.'],
    ['Ponerle impuestos con nombre desde el primer día', `Dos puntos más de IVA, menos evasión, y más renta, capital, patrimonio, predial y carbono. Sin impuestos, la garantía quiebra en ${C.garSinImpCrisis}. Con los del plan llegan ${nf(C.garLlega, 1)} puntos de ${nf(C.garPedido, 1)} pedidos. Subidos la mitad, aguanta en ${nf(C.garMasAguanta)} de cada 100 futuros simulados y no en ${nf(C.garAguanta)}. Quien tiene derecho y no cobra paga el IVA y no recibe nada: por eso importa la propuesta 4.`, 'Ritmo y supervivencia de reformas tributarias: Akitoby y otros (FMI). Mil simulaciones de Pluto.'],
    ['Hacer el ajuste fiscal que el FMI da por hecho', `El FMI supone que el balance antes de intereses pasa de −${nf(C.ajusteDe, 1)} a +${nf(C.ajusteA, 1)} % del PIB: ${nf(C.ajuste)} puntos en cinco años, más de lo que cuesta la garantía. Sin nada de ese ajuste, no hacer nada lleva a crisis en ${C.nadaSinCrisis} y la garantía con más impuestos, en ${C.garSinAjusteCrisis}. Es una proyección, no una ley, y el modelo no descuenta lo que ese ajuste les cuesta a los hogares.`, 'Senda fiscal del FMI (Perspectivas de la economía mundial). Comparación de simulaciones.'],
    ['Inscribir a la gente automáticamente', `Si reciben la garantía 80 de cada 100 personas con derecho, y no 65, quedan ${nf(C.accesoBajo)} de cada 100 bajo la línea en vez de ${nf(C.garBajo)}. El costo sube de ${nf(C.garNeto, 1)} a ${nf(C.accesoNeto, 1)} % del PIB. Con las propuestas 2 y 4 juntas, el plan aguanta en ${nf(C.paqueteAguanta)} de cada 100 futuros, no en ${nf(C.garMasAguanta)}.`, 'Quiénes cobran de verdad: DREES (2022), cinco países europeos, entre 40 y 80 de cada 100. No hay medición para Colombia, y el 80 es lo mejor visto en Europa.'],
    ['Empezar por la línea oficial de pobreza', `Con la línea de pobreza monetaria de Colombia, más baja que US$ 8,30, la garantía cuesta ${nf(C.oficialNeto, 1)} % del PIB y no ${nf(C.garNeto, 1)} %; bajo esa línea quedan ${nf(C.oficialBajo)} de cada 100 y no ${nf(C.oficialSin)}; y aguanta en ${nf(C.oficialAguanta)} de cada 100 futuros, no en ${nf(C.garAguanta)}. Es una meta menos ambiciosa.`, 'Línea de pobreza monetaria del DANE y mil simulaciones de Pluto.'],
    ['No contar con atajos', `La imprenta lleva la inflación a más de 1.000 %. Los robots, con el piso empezando en ${C.roboInicio}, solo llevan la crisis a ${C.muskCrisis}. Como el piso sube con el ingreso del país, pagarlo solo con crecimiento exigiría ${nf(C.crecNecesita, 1)} % anual por persona; se espera ${nf(C.crecEspera, 1)} %, y solo ${C.crecLograron} países lo han logrado durante 24 años.`, 'Emisión e inflación: Fischer, Sahay y Végh. Crecimiento histórico: Banco Mundial.']];
  $('politicas').append(...P5.map(([t, q, b], i) => el('tr', {}, el('th', { scope: 'row' }, `${i + 1}. ${t}`), el('td', {}, q), el('td', {}, b))));
  if (/[?&]grabar/.test(location.search)) document.body.classList.add('grabar');
  else { const caja = $('caja'), esc = $('escenario'), ajusta = () => { const k = caja.clientWidth / 1280; esc.style.transform = `scale(${k})`; caja.style.height = 720 * k + 'px'; }; new ResizeObserver(ajusta).observe(caja); ajusta(); }
  barra.value = 0; refresca();
})();
