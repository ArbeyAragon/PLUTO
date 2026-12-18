/* Pluto · interfaz. Lee el motor, no calcula economía. */
(function () {
  const M = PLUTO, { nf, pc, ESTADOS, ANIO, anio, veredicto, PISO, LINEA, BAJO } = PLUTO_TEXTOS, { el, decir, callar, tabla, figura, leyenda, lineas, barras, historia } = PLUTO_GRAF;
  const $ = (id) => document.getElementById(id), clon = (x) => JSON.parse(JSON.stringify(x)), PAISES = M.DATOS.paises, MC = 300;
  const guarda = { lee() { try { const x = JSON.parse(localStorage.getItem('pluto.escenarios')); return Array.isArray(x) ? x : []; } catch { return []; } }, pon(x) { try { localStorage.setItem('pluto.escenarios', JSON.stringify(x)); } catch { /* sin almacenamiento: se pierde al cerrar */ } } };
  const E = { iso: 'COL', plan: 'campana', pol: M.PLANES.campana.crear(), vista: 'plan', mc: null, guardados: [] };
  let r = null, reloj = 0, turno = 0;

  /* ───── entrada: enlace o archivo. Todo pasa por validar() ───── */
  function abrir(txt) {
    const d = JSON.parse(txt); if (!d || d.app !== 'pluto' || !Object.hasOwn(PAISES, d.iso)) throw Error('No es un escenario de Pluto');
    const b = M.BASE(), p = { ...b, ...d.pol, piso: { ...b.piso, ...d.pol?.piso }, impuestos: { ...b.impuestos, ...d.pol?.impuestos } }, lim = {};
    for (const k in b) lim[k] = k === 'piso' || k === 'impuestos' ? Object.fromEntries(Object.keys(b[k]).map((j) => [j, p[k][j]])) : p[k]; // solo campos conocidos
    if (!Array.isArray(lim.choques)) throw Error('Choque inválido'); lim.choques = lim.choques.slice(0, 5).map((c) => ({ tipo: c.tipo, anio: c.anio })); M.validar(lim); return { iso: d.iso, pol: lim };
  }
  const texto = () => JSON.stringify({ app: 'pluto', v: 1, iso: E.iso, pol: E.pol });
  const cualPlan = (pol) => Object.keys(M.PLANES).find((k) => JSON.stringify(M.PLANES[k].crear()) === JSON.stringify(pol)) || null;
  function cargar(x, plan = cualPlan(x.pol)) { E.iso = x.iso || E.iso; E.pol = x.pol; E.plan = plan; $('pais').value = E.iso; pintarPalancas(); calcular(); }

  /* ───── palancas ───── */
  function rango(n, u, min, max, paso, lee, pon, nota) {
    const o = el('output'), i = el('input', { type: 'range', min, max, step: paso, value: lee(), 'aria-label': n }), m = (v) => { o.textContent = (u || min < 2000 ? nf(v, paso % 1 ? (paso * 10) % 1 ? 2 : 1 : 0) : v) + (u ? ' ' + u : ''); }; m(lee());
    i.addEventListener('input', () => { pon(+i.value); m(+i.value); cambio(); }); return el('label', { class: 'control' }, el('span', {}, n), o, i, nota && el('small', {}, nota));
  }
  const lista = (n, ops, v, pon, nota) => { const x = el('select', { 'aria-label': n }, Object.entries(ops).map(([k, t]) => el('option', { value: k, selected: k === String(v) }, t))); x.addEventListener('change', () => { pon(x.value); cambio(true); }); return el('label', { class: 'control' }, el('span', {}, n), x, nota && el('small', {}, nota)); };
  const casilla = (n, v, pon) => { const i = el('input', { type: 'checkbox' }); i.checked = v; i.addEventListener('change', () => { pon(i.checked); cambio(); }); return el('label', { class: 'marca-si' }, i, el('span', {}, n)); };
  function cambio(repinta) { E.plan = null; document.querySelectorAll('.planes button').forEach((b) => b.setAttribute('aria-pressed', false)); $('lema').textContent = 'Plan propio. La culpa también es propia.'; if (repinta) pintarPalancas(); calcular(); }
  const abiertos = new Set(['piso', 'imp']);
  const firma = (n) => n && (n.getAttribute('aria-label') || (n.closest('label') || n).textContent);
  function pintarPalancas() { // al repintar se conserva el foco de quien navega con teclado
    const a = document.activeElement, f = $('palancas').contains(a) ? firma(a) : null; armarPalancas();
    if (f) [...$('palancas').querySelectorAll('button,input,select,summary')].find((n) => firma(n) === f)?.focus({ preventScroll: true });
  }
  function armarPalancas() {
    const p = E.pol, P = PAISES[E.iso], lineas = { ...LINEA }; if (!(P.linea_nacional && P.linea_nacional.tipo === 'persona')) delete lineas.nacional;
    if (p.piso.linea === 'nacional' && !lineas.nacional) p.piso.linea = 'digna';
    const grupo = (id, t, ...h) => { const d = el('details', { open: abiertos.has(id) }, el('summary', {}, t), h); d.addEventListener('toggle', () => d.open ? abiertos.add(id) : abiertos.delete(id)); return d; };
    const con = p.piso.diseno !== 'ninguno';
    $('palancas').replaceChildren(
      el('fieldset', {}, el('legend', {}, 'Elija un plan para destrozar'), el('div', { class: 'planes' }, Object.entries(M.PLANES).map(([k, x]) => el('button', { type: 'button', 'aria-pressed': String(E.plan === k), onclick: () => cargar({ pol: x.crear() }, k) }, x.n))), el('p', { class: 'lema', id: 'lema' }, E.plan ? M.PLANES[E.plan].lema : 'Plan propio. La culpa también es propia.')),
      grupo('piso', 'El piso: cuánto y a quién',
        lista('Diseño', PISO, p.piso.diseno, (v) => { p.piso.diseno = v; }),
        con && lista('Hasta qué línea', lineas, p.piso.linea, (v) => { p.piso.linea = v; }, p.piso.linea !== 'propia' && `Hoy en ${P.nombre}: US$ ${nf(M.linea(P, p.piso, 1), 2)} por persona al día, a precios de 2021 y poder de compra.`),
        con && p.piso.linea === 'propia' && rango('Monto diario', 'US$', 0.5, 200, 0.1, () => p.piso.usd, (v) => { p.piso.usd = v; }),
        con && rango('Parte de la línea que se paga', '%', 10, 200, 5, () => p.piso.suficiencia, (v) => { p.piso.suficiencia = v; }),
        con && rango('Cobertura', '%', 0, 100, 5, () => p.piso.cobertura, (v) => { p.piso.cobertura = v; }),
        con && rango('Un menor recibe', '% de un adulto', 0, 100, 10, () => p.piso.menores, (v) => { p.piso.menores = v; }),
        con && rango('Empieza en', '', 2027, 2050, 1, () => p.piso.inicio, (v) => { p.piso.inicio = v; }), con && rango('Despliegue', 'años', 1, 24, 1, () => p.piso.rampa, (v) => { p.piso.rampa = v; }),
        con && rango('Ayudas actuales que reemplaza', '%', 0, 100, 10, () => p.piso.sustituye, (v) => { p.piso.sustituye = v; })),
      grupo('imp', '¿Quién paga?', Object.entries(M.IMPUESTOS).map(([k, x]) => rango(x.n, x.u, 0, x.max, x.paso, () => p.impuestos[k], (v) => { p.impuestos[k] = v; }))),
      grupo('otros', 'Otros inventos', rango('Recorte de otro gasto', '% del PIB', 0, 10, 0.5, () => p.recorte, (v) => { p.recorte = v; }, 'Dígalo completo: qué se cierra y a quién se despide. Pluto cobra el golpe al PIB, pero no los servicios perdidos.'), rango('Inversión pública extra', '% del PIB', 0, 10, 0.5, () => p.inversion, (v) => { p.inversion = v; }), rango('Ahorro en fondo soberano', '% del PIB', 0, 10, 0.5, () => p.fondo, (v) => { p.fondo = v; }), rango('Imprimir dinero', '% del PIB', 0, 15, 0.5, () => p.emision, (v) => { p.emision = v; })),
      grupo('fe', 'Cuánta fe le tiene al futuro', lista('La inteligencia artificial', Object.fromEntries(Object.entries(M.IA).map(([k, x]) => [k, x.n])), p.ia, (v) => { p.ia = v; }, 'Puntos de productividad extra por año en la frontera. La profecía es una caricatura nuestra: quienes prometen abundancia no dan cifra.'),
        rango('Crecimiento extra por persona', 'pp por año', -3, 5, 0.1, () => p.extra, (v) => { p.extra = v; }),
        casilla('Creerle al FMI que el Gobierno hará hasta 2031 los ajustes que anunció', p.promesas, (v) => { p.promesas = v; }), casilla('Suponer que el Gobierno se aprieta el cinturón cuando la deuda sube', p.reaccion, (v) => { p.reaccion = v; }),
        Object.entries(M.CHOQUES).map(([k, x]) => { const c = p.choques.find((y) => y.tipo === k); return [casilla(x.n, !!c, (v) => { p.choques = p.choques.filter((y) => y.tipo !== k); if (v) p.choques.push({ tipo: k, anio: 2032 }); pintarPalancas(); }), c && rango('Año del golpe', '', 2027, 2050, 1, () => c.anio, (v) => { c.anio = v; })]; })),
      el('div', { class: 'fila' }, el('button', { type: 'button', class: 'boton', onclick: () => { const n = prompt('Nombre del escenario', `${PAISES[E.iso].nombre}, plan propio`); if (!n) return; E.guardados.push({ n: n.slice(0, 60), iso: E.iso, pol: clon(E.pol) }); guarda.pon(E.guardados); ver('comparar'); } }, 'Guardar escenario'),
        el('button', { type: 'button', class: 'boton', onclick: () => { const u = URL.createObjectURL(new Blob([texto()], { type: 'application/json' })); el('a', { href: u, download: `pluto-${E.iso}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 1e3); } }, 'Descargar'),
        el('button', { type: 'button', class: 'boton', onclick: () => { const i = el('input', { type: 'file', accept: '.json,application/json' }); i.addEventListener('change', async () => { try { const f = i.files[0]; if (f.size > 1e5) throw Error('Archivo demasiado grande'); cargar(abrir(await f.text())); } catch (e) { alert('No se pudo abrir: ' + e.message); } }); i.click(); } }, 'Abrir')));
  }

  /* ───── cálculo ───── */
  function calcular() {
    callar();
    r = M.simular(E.iso, E.pol, { detalle: true }); E.mc = null; pintar(); clearTimeout(reloj); const t = ++turno;
    reloj = setTimeout(() => { if (t !== turno) return; E.mc = M.montecarlo(E.iso, E.pol, MC); try { history.replaceState(null, '', '#' + encodeURIComponent(texto())); } catch { /* algunos navegadores lo impiden en file:// */ } if (E.vista === 'plan') pintarPlan(); }, 260);
  }
  function pintar() { if (E.vista === 'plan') pintarPlan(); if (E.vista === 'tres') maqueta(); if (E.vista === 'comparar') comparar(); if (E.vista === 'datos') datos(); }
  const color = (c) => `var(--e${c})`, sello = (e) => el('span', { class: 'sello' }, el('i', { style: `background:${color(ESTADOS[e].c)}` }), ESTADOS[e].n);
  const tira = (res, alClic) => el('div', { class: 'tira', role: 'group', 'aria-label': 'Estado del plan año por año' }, res.serie.map((s) => { const c = anio(s, res), l = [String(s.anio), ANIO[c].n, `Deuda: ${pc(s.d)} del PIB`, `Bajo el piso: ${pc(s.bajoPiso)}`]; return el('button', { type: 'button', style: `background:${color(c)}`, 'aria-label': l.join('. '), onpointermove: (ev) => decir(ev, l), onpointerleave: callar, onclick: () => alClic && alClic(s.anio) }); }));
  const cifra = (v, t) => el('div', {}, el('b', {}, v), el('span', {}, t));

  function pintarPlan() {
    const P = PAISES[E.iso], S = r.serie, f = S.at(-1), con = E.pol.piso.diseno !== 'ninguno', [t, x] = veredicto(P, r), mc = E.mc, A = M.ANIOS, n0 = P.nombre;
    const azar = mc ? (con ? `De ${MC} futuros simulados, el plan cumple en ${pc(100 * mc.cumple)} y al menos no revienta en ${pc(100 * mc.aguanta)}.` : `De ${MC} futuros simulados, las cuentas aguantan en ${pc(100 * mc.aguanta)}.`) : 'Simulando otros futuros…';
    $('veredicto').replaceChildren(el('h2', {}, t), el('p', {}, x), el('p', {}, azar), tira(r, () => ver('tres')), el('div', { class: 'tira-pie' }, el('span', {}, '2026'), el('span', {}, '2050')), leyenda(ANIO.map((q, i) => [q.n, color(i)])),
      el('div', { class: 'cifras' }, con ? [cifra(pc(f.neto, 1), 'del PIB cuesta el piso completo en 2050, ya descontado lo que reemplaza y lo que vuelve por IVA'), cifra(pc(f.impuestos, 1), f.pedido > 0 ? `del PIB recaudan de verdad los impuestos nuevos. Antes de pasar por la política eran ${pc(f.pedido, 1)}` : 'del PIB en impuestos nuevos. Nadie propuso ninguno, qué descuido')] : [cifra(pc(Math.abs(f.edad), 1), f.edad < 0 ? 'del PIB menos en pensiones y salud: ya reformaron' : 'del PIB más en pensiones y salud, solo porque la gente envejece')],
        cifra(pc(Math.abs(f.d)), `del PIB ${f.d < 0 ? 'tiene a favor' : 'debe'} ${n0} en 2050. Hoy ${S[0].d < 0 ? 'tiene a favor' : 'debe'} ${pc(Math.abs(S[0].d))}`), cifra(pc(f.bajoPiso), `de la gente sigue bajo el piso en 2050. Sin plan sería ${pc(f.bajoPisoSin)}`)),
      ...P.avisos.map((a) => el('p', { class: 'aviso' }, a)));
    // deuda
    const g = [], enImpago = M.sinMercado(P), banda = mc && { a: mc.deuda.p10, b: mc.deuda.p90, c: 'var(--s1)' }, lim = P.activos_netos || enImpago ? null : { n: `Límite: ${nf(r.lim)}`, v: r.lim }, usaLim = lim && Math.max(...S.map((s) => s.d)) > r.lim * 0.55 ? lim : null;
    g.push(figura('La deuda', `Deuda pública, % del PIB${P.activos_netos ? ', descontando los activos del Estado' : E.pol.fondo > 0 ? ', descontando lo ahorrado en el fondo nuevo' : ''}. La mancha abarca 8 de cada 10 futuros simulados.`, lineas({ anios: A, series: [{ n: 'Deuda', c: 'var(--s1)', v: S.map((s) => s.d) }], banda, ref: usaLim, desc: `Deuda de ${n0} de ${pc(S[0].d)} a ${pc(f.d)} del PIB` }), tabla(['Año', 'Deuda', 'Intereses', 'Balance primario'], S.map((s) => [s.anio, pc(s.d, 1), pc(s.interes, 1), pc(s.primario, 1)]))));
    if (con) g.push(figura('Lo prometido contra lo recaudado', '% del PIB. El espacio entre las dos líneas es el hueco que nadie menciona en el discurso.', el('div', {}, leyenda([['Costo neto del piso', 'var(--s2)', 1], ['Impuestos nuevos', 'var(--s1)', 1]]), lineas({ anios: A, dec: 1, series: [{ n: 'Costo neto del piso', c: 'var(--s2)', v: S.map((s) => s.neto) }, { n: 'Impuestos nuevos', c: 'var(--s1)', v: S.map((s) => s.impuestos) }], desc: `En 2050 el piso cuesta ${pc(f.neto, 1)} y los impuestos nuevos traen ${pc(f.impuestos, 1)} del PIB` })), tabla(['Año', 'Costo bruto', 'Costo neto', 'Impuestos', 'Se paga'], S.map((s) => [s.anio, pc(s.costoBruto, 1), pc(s.neto, 1), pc(s.impuestos, 1), pc(100 * s.pago)]))));
    if (con) { const mx = M.maximoPagable(E.iso, E.pol); g.push(figura('Lo que sí se puede prometer', null, el('div', {}, el('p', { style: 'font:700 2.6rem/1 var(--titulo);margin:10px 0' }, mx >= 99.9 ? 'El piso completo' : mx < 1 ? 'Nada' : pc(mx) + ' de la línea'), el('p', {}, mx >= 99.9 ? 'Con este diseño, estos impuestos y cobertura total, la deuda no se sale de control.' : mx < 1 ? f.colapso ? 'La imprenta revienta los precios con piso o sin él. Apáguela y vuelva a preguntar.' : enImpago ? f.d > r.lim ? 'Está en impago. Antes de prometer un piso hay que reestructurar la deuda.' : 'Nadie le presta, y lo que recauda no alcanza ni para un piso simbólico.' : 'Con estos impuestos, las cuentas revientan aunque el piso sea simbólico. Primero hay que arreglar la casa.' : `Es el piso más alto que este plan sostiene hasta 2050 sin bola de nieve: unos US$ ${nf(mx / 100 * f.linea, 2)} por persona al día. Menos épico que el original, pero se paga.`)), null, true)); }
    g.push(figura('Gente bajo el piso', `% de la población por debajo de ${BAJO[E.pol.piso.linea]}.`, el('div', {}, con && leyenda([['Con el plan', 'var(--s2)', 1], ['Sin el plan', 'var(--s3)', 1]]), lineas({ anios: A, series: [{ n: con ? 'Con el plan' : 'Bajo el piso', c: 'var(--s2)', v: S.map((s) => s.bajoPiso) }, ...(con ? [{ n: 'Sin el plan', c: 'var(--s3)', v: S.map((s) => s.bajoPisoSin) }] : [])], desc: `Bajo el piso: ${pc(f.bajoPiso)} en 2050` })), tabla(['Año', 'Con el plan', 'Sin el plan', 'Bajo US$ 8,30', 'Gini'], S.map((s) => [s.anio, pc(s.bajoPiso, 1), pc(s.bajoPisoSin, 1), pc(s.pobreza83, 1), nf(100 * s.gini, 1)]))));
    const R = Object.entries(f.R).filter(([, v]) => v > 0.005).sort((a, b) => b[1] - a[1]);
    if (con || R.length) {
      const h = f.hogares, dec = Array.from({ length: 10 }, (_, k) => { const m = (v) => v.slice(k * 10, k * 10 + 10).reduce((a, b) => a + b) / 10, a = m(h.antes), b = m(h.despues); return { n: k === 0 ? '10 % más pobre' : k === 9 ? '10 % más rico' : `Décima parte n.º ${k + 1}`, v: 100 * (b / a - 1), c: b >= a ? 'var(--s1)' : 'var(--s2)', mas: true, t: `US$ ${nf(a, 1)} → US$ ${nf(b, 1)} al día` }; });
      g.push(figura('Quién gana y quién paga en 2050', 'Cambio en el ingreso de cada décima parte de la población, en %. Promedio de quienes reciben y quienes se quedan esperando.', barras({ filas: dec, u: ' %', dec: 0, izq: 130, desc: 'Cambio de ingreso por decil' }), tabla(['Grupo', 'Cambio', 'Ingreso diario'], dec.map((d) => [d.n, pc(d.v, 1), d.t]))));
    }
    if (R.length) g.push(figura('De dónde sale la plata', `% del PIB en 2050. Sin evasión ni fuga, que ya están descontadas, el plan pedía ${pc(f.pedido, 1)}. Tras la política, el ritmo y el techo fiscal llega ${pc(f.impuestos, 1)}.`, barras({ filas: R.map(([k, v]) => ({ n: M.IMPUESTOS[k].n, v, c: 'var(--s1)' })), u: ' %', desc: 'Recaudación por impuesto' }), tabla(['Impuesto', '% del PIB'], R.map(([k, v]) => [M.IMPUESTOS[k].n, pc(v, 2)]))));
    // cuándo alcanza
    const ref = con ? E.pol : M.PLANES.campana.crear(), cn = M.crecimientoNecesario(E.iso, ref), marcasV = [{ n: 'Pluto espera', v: 100 * cn.base, c: 'var(--s1)' }, ...(cn.g != null && cn.percentil != null ? [{ n: 'Hace falta', v: 100 * cn.g, c: 'var(--s2)' }] : [])];
    const fr = cn.g == null ? 'Ni creciendo como nadie ha crecido alcanzaría en 2050.' : cn.percentil == null ? 'El crecimiento no es el problema: el espacio fiscal ya daría en 2050 si se cobraran impuestos como los países que más cobran a su nivel de ingreso. Falta la otra mitad: cobrarlos.' : cn.g <= cn.base ? `En 2050 ${n0} tendría con qué sin milagro económico, pero solo si cobra impuestos como los países que más cobran a su nivel de ingreso.` : `${n0} tendría que crecer ${pc(100 * cn.g, 1)} anual por persona durante 24 años. ${cn.quien.length ? `Lo han logrado ${cn.quien.length} países desde 1960` : 'No lo ha logrado ningún país desde 1960'}.`;
    g.push(figura('El crecimiento que haría pagable el piso', `${fr} Cada punto es el mejor período de 24 años de un país.`, historia({ puntos: M.DATOS.meta.crec24.mejor_por_pais, marcasV, desc: 'Historia de crecimiento de 24 años por país' }), tabla(['País', 'Desde', '% anual'], M.DATOS.meta.crec24.mejor_por_pais.slice(0, 25).map((z) => [z[0], z[1], nf(z[2], 1)])), true));
    const p2 = clon(ref), fechas = ['nada', 'oficial', 'aghion', 'goldman', 'profecia'].map((k) => [M.IA[k].n, M.fechaPluto(E.iso, p2, k).anio]);
    g.push(figura('¿Cuándo alcanza?', 'Primer año en que el piso completo cabría en los impuestos que el país podría cobrar como máximo, según cuánto ayude la inteligencia artificial. Poder no es querer.', el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Si la IA aporta'), el('th', { scope: 'col', class: 'n' }, 'Alcanza en'))), el('tbody', {}, fechas.map(([n, a]) => el('tr', {}, el('td', {}, n), el('td', { class: 'n' }, a || 'Después de 2050')))))));
    $('graficos').replaceChildren(...g);
  }

  /* ───── comparar ───── */
  let tandaComparar = 0;
  function comparar() {
    const tanda = ++tandaComparar, cola = []; // el azar es lo caro: la tabla se pinta ya y esa columna se completa por partes
    const c = $('v-comparar'), P = PAISES[E.iso], fila = (n, iso, pol, abre, quita) => { const x = M.simular(iso, pol), f = x.serie.at(-1), azar = el('td', { class: 'n' }, '…'); cola.push(() => { azar.textContent = pc(100 * M.montecarlo(iso, pol, 120).aguanta); }); return el('tr', {}, el('th', { scope: 'row' }, el('button', { class: 'boton', type: 'button', onclick: abre }, n)), el('td', {}, sello(x.veredicto.estado), x.veredicto.estado === 'quiebra' ? ` en ${x.crisis}` : ''), el('td', { class: 'n' }, pc(f.neto, 1)), el('td', { class: 'n' }, pc(f.impuestos, 1)), el('td', { class: 'n' }, pc(f.d)), el('td', { class: 'n' }, pc(f.bajoPiso)), azar, quita && el('td', {}, el('button', { class: 'boton', type: 'button', onclick: quita }, 'Borrar'))); };
    const cab = (a) => el('thead', {}, el('tr', {}, [a, 'Veredicto', 'Costo neto 2050', 'Impuestos nuevos', 'Deuda 2050', 'Bajo el piso', 'Aguanta en'].map((h, i) => el('th', { scope: 'col', class: i > 1 ? 'n' : null }, h)))), bloque = (t, s, cuerpo, a) => el('section', { class: 'bloque' }, el('h2', {}, t), el('p', {}, s), el('div', { class: 'rollo' }, el('table', {}, cab(a), el('tbody', {}, cuerpo))));
    c.replaceChildren(
      E.guardados.length ? bloque('Sus escenarios', 'Guardados solo en este navegador.', E.guardados.map((g, i) => fila(g.n, g.iso, g.pol, () => { cargar({ iso: g.iso, pol: clon(g.pol) }); ver('plan'); }, () => { E.guardados.splice(i, 1); guarda.pon(E.guardados); comparar(); })), 'Escenario') : '',
      bloque(`Todos los planes en ${P.nombre}`, 'Costo, impuestos y deuda en % del PIB. «Aguanta en» es la parte de 120 futuros simulados en que las cuentas no revientan. Una deuda negativa es plata a favor.', Object.entries(M.PLANES).map(([k, x]) => fila(x.n, E.iso, x.crear(), () => { cargar({ pol: x.crear() }, k); ver('plan'); })), 'Plan'),
      bloque('El mismo plan en los 24 países', `${E.plan ? M.PLANES[E.plan].n : 'Su plan'}, sin cambiar una coma. Aquí mueren las recetas universales.`, Object.values(PAISES).map((Q) => { const p = clon(E.pol); if (p.piso.linea === 'nacional' && !(Q.linea_nacional && Q.linea_nacional.tipo === 'persona')) p.piso.linea = 'digna'; return fila(Q.nombre, Q.iso, p, () => { cargar({ iso: Q.iso, pol: clon(E.pol) }, E.plan); ver('plan'); }); }), 'País'));
    const sigue = () => { if (tanda !== tandaComparar || E.vista !== 'comparar' || !cola.length) return; cola.shift()(); setTimeout(sigue, 0); }; setTimeout(sigue, 0);
  }

  /* ───── datos ───── */
  const KPI = { pobreza_nacional: ['Pobreza, línea nacional', '%', 1], hambre: ['Inseguridad alimentaria', '%', 1], desempleo: ['Desempleo', '%', 1], vida: ['Esperanza de vida', 'años', 1], luz: ['Con electricidad', '%', 1], agua: ['Con agua básica', '%', 1], internet: ['Usa internet', '%', 1], kwh: ['Electricidad por persona', 'kWh', 0], manufactura: ['Manufactura', '% del PIB', 1], id: ['Investigación y desarrollo', '% del PIB', 2], gobierno: ['Eficacia del gobierno', 'de −2,5 a 2,5', 2] };
  const TIPO = { evidencia: 'Medido en la fuente', derivado: 'Calculado desde la fuente', supuesto: 'Supuesto discutible' };
  function datos() {
    const P = PAISES[E.iso], m = M.DATOS.meta, v = m.validacion, vp = m.validacion_pib, fila = (...x) => el('tr', {}, x.map((q, i) => el(i ? 'td' : 'th', { scope: i ? null : 'row', class: i && typeof q === 'string' && /^[−\-\d—]/.test(q) ? 'n' : null }, q)));
    const t = (cab, filas) => el('div', { class: 'rollo' }, el('table', {}, el('thead', {}, el('tr', {}, cab.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, filas)));
    $('v-datos').replaceChildren(
      el('section', { class: 'bloque' }, el('h2', {}, `${P.nombre}: de dónde partimos`), el('p', {}, `Calidad de los datos: ${P.calidad} (A es buena, D es «no hay nada mejor»). ${P.imputados ? (P.imputados === 1 ? 'Falta 1 dato, rellenado' : `Faltan ${P.imputados} datos, rellenados`) + ' con un supuesto y marcado como «imputado» en el archivo de linaje.' : 'Ningún dato imputado.'} Ingresos de los hogares: ${P.encuesta}.`), P.avisos.map((a) => el('p', { class: 'aviso' }, a)),
        t(['Indicador', 'Valor', 'Unidad', 'Año', 'Fuente'], [fila('PIB por persona', nf(P.pib_ppa_pc), 'US$ de 2021, poder de compra', '2026', 'FMI, oct. 2026'), fila('Ingresos públicos', nf(P.ingresos, 1), '% del PIB', '2026', 'FMI'), fila('Deuda pública', nf(P.deuda), '% del PIB', '2026', 'FMI'), fila('Balance primario', nf(P.primario, 1), '% del PIB', '2026', 'FMI'), fila('Pensiones', nf(P.pension, 1), '% del PIB', 'último', 'OCDE, OIT'), fila('Costo de US$ 8,30 al día para todos', nf(P.costo_usd_dia * 8.3, 1), '% del PIB', '2026', 'Cálculo propio'), ...Object.entries(KPI).map(([k, [n, u, d]]) => fila(n, nf(P.kpi[k][0], d), u, String(P.kpi[k][1] || '—'), 'Banco Mundial'))])),
      el('section', { class: 'bloque' }, el('h2', {}, '¿Y el modelo acierta?'), el('p', {}, `Poco, como todos; la diferencia es que aquí se dice. Entrenado solo con datos hasta 2010 y puesto a predecir la productividad de 96 países hasta 2025, Pluto se equivoca ${nf(v.mae_pluto, 2)} puntos por año. Suponer que todos crecen igual se equivoca ${nf(v.mae_promedio_mundial, 2)}; prolongar el pasado, ${nf(v.mae_extrapolar_pasado, 2)}. A 24 años explica apenas ${pc(100 * m.r2_ptf)} de las diferencias entre países. Por eso Pluto muestra una mancha y no una línea.`),
        el('p', {}, `En PIB total, para ${vp.filas.length} de estos 24 países: error de ${nf(vp.mae_pluto, 2)} puntos por año contra ${nf(vp.mae_extrapolar, 2)} de prolongar el pasado. Con ventaja, porque aquí sí conocía la población en edad de trabajar que hubo de verdad.`),
        t(['País', 'Predicho', 'Prolongar el pasado', 'Ocurrió (% anual)'], vp.filas.map((x) => fila(PAISES[x[0]].nombre, nf(x[1], 1), nf(x[2], 1), nf(x[3], 1))))),
      el('section', { class: 'bloque' }, el('h2', {}, 'Los supuestos, uno por uno'), el('p', {}, 'El rango es el que recorren los futuros simulados. Si uno le parece absurdo, cámbielo en parametros.js: de eso se trata.'),
        t(['Qué es', 'Central', 'Rango', 'Solidez', 'Fuente'], Object.values(M.PARAM).map((q) => el('tr', {}, el('th', { scope: 'row', style: 'max-width:340px' }, q.que), el('td', { class: 'n' }, nf(q.c, 2)), el('td', { class: 'n' }, `${nf(q.lo, 2)} a ${nf(q.hi, 2)}`), el('td', {}, TIPO[q.tipo]), el('td', {}, /^https:/.test(q.url) ? el('a', { href: q.url, target: '_blank', rel: 'noopener noreferrer' }, q.fuente) : q.fuente))))));
  }

  /* ───── maqueta: se descarga solo si alguien la abre ───── */
  let carga = null;
  function maqueta() {
    const c = $('v-tres'); if (window.PLUTO_3D) return PLUTO_3D.actualizar(r, PAISES[E.iso]);
    if (carga) return; c.replaceChildren(el('p', {}, 'Armando la maqueta…'));
    carga = el('script', { src: 'maqueta.js' }); carga.onload = () => { try { PLUTO_3D.montar(c, r, PAISES[E.iso], { activa: () => E.vista === 'tres' }); } catch (e) { c.replaceChildren(el('p', { class: 'aviso' }, 'Este navegador no puede dibujar en 3D (falta WebGL). El resto de Pluto funciona igual.')); } };
    carga.onerror = () => { carga = null; c.replaceChildren(el('p', { class: 'aviso' }, 'No se encontró simulador/maqueta.js. Vuelva a copiar la carpeta completa.')); }; document.body.append(carga);
  }

  function ver(v) { E.vista = v; callar(); for (const k of ['plan', 'tres', 'comparar', 'datos']) { $('v-' + k).hidden = k !== v; const t = $('t-' + k); t.setAttribute('aria-selected', k === v); t.tabIndex = k === v ? 0 : -1; } scrollTo(0, 0); pintar(); }
  const vistas = ['plan', 'tres', 'comparar', 'datos'];
  vistas.forEach((k, i) => { $('t-' + k).addEventListener('click', () => ver(k)); $('t-' + k).addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); const q = vistas[(i + d + 4) % 4]; ver(q); $('t-' + q).focus(); } }); });
  $('pais').append(...Object.values(PAISES).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((P) => el('option', { value: P.iso }, P.nombre))); $('pais').value = E.iso;
  $('pais').addEventListener('change', (e) => { E.iso = e.target.value; pintarPalancas(); calcular(); });
  E.guardados = guarda.lee().flatMap((g) => { try { return [{ n: String(g.n).slice(0, 60), ...abrir(JSON.stringify({ app: 'pluto', iso: g.iso, pol: g.pol })) }]; } catch { return []; } });
  let ini = null; if (location.hash.length > 1) try { ini = abrir(decodeURIComponent(location.hash.slice(1))); } catch { /* enlace roto: se arranca con el plan de siempre */ }
  r = M.simular(E.iso, E.pol, { detalle: true }); ini ? cargar(ini) : (pintarPalancas(), calcular()); ver('plan');
  addEventListener('hashchange', () => { try { const x = abrir(decodeURIComponent(location.hash.slice(1))); if (JSON.stringify([x.iso, x.pol]) !== JSON.stringify([E.iso, E.pol])) { cargar(x); ver('plan'); } } catch { /* ancla ajena o enlace roto: se deja lo que hay */ } });
})();
