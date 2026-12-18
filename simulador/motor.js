/* Pluto · motor. Funciones puras, sin DOM: el mismo archivo corre en el navegador y en Node (tests).
   Unidades: el PIB es un índice real (2026 = 1); los flujos fiscales van en % del PIB de cada año; los ingresos
   de los hogares en dólares internacionales de 2021 por persona y día (los del Banco Mundial). */
(function (raiz) {
  const PARAM = typeof require !== 'undefined' ? require('./parametros.js') : raiz.PLUTO_PARAM;
  const DATOS = typeof require !== 'undefined' ? require('../datos/pluto_datos.js') : raiz.PLUTO_DATOS;
  const M = DATOS.meta, T = M.fin - M.anio0, ANIOS = Array.from({ length: T + 1 }, (_, i) => M.anio0 + i);
  const clip = (x, a, b) => Math.min(b, Math.max(a, x)), suma = (a) => a.reduce((s, x) => s + x, 0);
  const CENTRAL = Object.fromEntries(Object.entries(PARAM).map(([k, v]) => [k, v.c]));

  /* ───── Escenarios de IA: pp de productividad total por año en la frontera ───── */
  const IA = {
    nada: { n: 'Sin efecto', pp: 0 },
    acemoglu: { n: 'Acemoglu: 0,07 pp', pp: 0.07 },
    oficial: { n: 'Consenso oficial: 0,2 pp', pp: 0.2 },
    ocde: { n: 'OCDE: 0,4 pp', pp: 0.4 },
    aghion: { n: 'Aghion-Bunel: 0,68 pp', pp: 0.68 },
    goldman: { n: 'Goldman, al límite: 1,5 pp', pp: 1.5 },
    profecia: { n: 'Profecía: 8 pp, para siempre', pp: 8, eterno: true },
  };
  /* ───── Palancas fiscales. min, max, paso, y quién paga ───── */
  const IMPUESTOS = {
    iva: { n: 'IVA', u: 'pp de tarifa', max: 15, paso: 0.5 },
    renta: { n: 'Renta del 10 % más rico', u: 'pp de tasa efectiva', max: 25, paso: 1 },
    capital: { n: 'Renta del capital', u: 'pp de tasa efectiva', max: 25, paso: 1 },
    patrimonio: { n: 'Patrimonio del 1 %', u: '% anual', max: 5, paso: 0.25 },
    suelo: { n: 'Suelo y predial', u: '% del PIB', max: 3, paso: 0.1 },
    carbono: { n: 'Carbono', u: 'USD por tonelada', max: 200, paso: 5 },
    rentas: { n: 'Recursos naturales', u: '% de la renta extra', max: 50, paso: 5 },
    evasion: { n: 'Evasión de IVA recuperada', u: '% de la brecha', max: 70, paso: 5 },
  };
  const CHOQUES = {
    recesion: { n: 'Recesión: −5 % del PIB, la mitad permanente' },
    materias: { n: 'Materias primas: la renta natural cae a la mitad 5 años' },
    tasas: { n: 'Tasas: +3 pp durante 5 años' },
    desastre: { n: 'Desastre: −3 % del PIB y 3 % del PIB en reconstrucción' },
    pandemia: { n: 'Pandemia: −7 % del PIB y 5 % del PIB en ayudas, con rebote' },
  };
  const BASE = () => ({
    piso: { diseno: 'ninguno', linea: 'digna', usd: 8.3, suficiencia: 100, cobertura: 100, menores: 50, inicio: 2028, rampa: 8, sustituye: 50 },
    impuestos: Object.fromEntries(Object.keys(IMPUESTOS).map((k) => [k, 0])),
    recorte: 0, inversion: 0, fondo: 0, emision: 0, ia: 'oficial', extra: 0, promesas: true, reaccion: true, choques: [],
  });

  function validar(p) {
    const b = BASE(), num = (x, a, z, n) => { if (!Number.isFinite(x) || x < a || x > z) throw Error(`${n}: fuera de rango (${a} a ${z})`); };
    if (!p || typeof p !== 'object' || !p.piso || !p.impuestos) throw Error('Escenario incompleto');
    if (!['ninguno', 'universal', 'garantia', 'focal'].includes(p.piso.diseno)) throw Error('Diseño de piso desconocido');
    if (!['extrema', 'ochotres', 'digna', 'nacional', 'propia'].includes(p.piso.linea)) throw Error('Línea desconocida');
    num(p.piso.usd, 0.5, 200, 'Piso propio'); num(p.piso.suficiencia, 10, 200, 'Suficiencia'); num(p.piso.cobertura, 0, 100, 'Cobertura');
    num(p.piso.menores, 0, 100, 'Peso de menores'); num(p.piso.inicio, M.anio0 + 1, M.fin, 'Año de inicio'); num(p.piso.rampa, 1, 24, 'Años de despliegue'); num(p.piso.sustituye, 0, 100, 'Asistencia sustituida');
    for (const k in IMPUESTOS) num(p.impuestos[k], 0, IMPUESTOS[k].max, IMPUESTOS[k].n);
    num(p.recorte, 0, 10, 'Recorte'); num(p.inversion, 0, 10, 'Inversión pública'); num(p.fondo, 0, 10, 'Fondo'); num(p.emision, 0, 15, 'Emisión');
    num(p.extra, -3, 5, 'Crecimiento extra'); if (typeof p.promesas !== 'boolean') throw Error('promesas debe ser sí o no'); if (typeof p.reaccion !== 'boolean') throw Error('reaccion debe ser sí o no'); if (!Object.hasOwn(IA, p.ia)) throw Error('Escenario de IA desconocido');
    if (!Array.isArray(p.choques) || p.choques.some((c) => !c || !Object.hasOwn(CHOQUES, c.tipo) || !(c.anio > M.anio0 && c.anio <= M.fin))) throw Error('Choque inválido');
    for (const k in b) if (!(k in p)) throw Error('Falta ' + k);
    return p;
  }

  /* ───── Piezas sueltas, probadas por separado ───── */
  const cuantil = (v, q) => { const a = [...v].sort((x, y) => x - y), i = (a.length - 1) * q, j = Math.floor(i); return a[j] + (a[Math.min(a.length - 1, j + 1)] - a[j]) * (i - j); };
  const frontera = (ypc) => M.frontera.q90[0] + M.frontera.q90[1] * Math.log(ypc);
  const mediana = (P) => P.media * (P.dist[49] + P.dist[50]) / 2;
  function linea(P, piso, G, med) { // med: mediana simulada, si la hay
    // piso del año, en USD int. 2021 por persona y día
    if (piso.linea === 'extrema') return 3;
    if (piso.linea === 'ochotres') return 8.3;
    if (piso.linea === 'propia') return piso.usd;
    if (piso.linea === 'nacional' && P.linea_nacional && P.linea_nacional.tipo === 'persona') return P.linea_nacional.usd_dia;
    return Math.max(8.3, 1.3 + 0.5 * (med ?? mediana(P) * G)); // línea social del Banco Mundial, nunca bajo 8,30
  }
  const necesidad = (P, piso, i) => 1 - (1 - piso.menores / 100) * P.p014[i] / P.pob[i]; // un menor cuenta menos que un adulto
  const pulsoIA = (P, ia, i) => { const e = IA[ia], u = P.aipi / DATOS.paises.USA.aipi; if (!e.pp || i < 1) return 0; return e.pp * u * (e.eterno || i <= 10 ? 1 : Math.max(0.1, 1 - 0.09 * (i - 10))) / 100; };

  /* Señoreaje: Fischer, Sahay y Végh (2002), tabla 9. x = ln(1+inflación). Rinde hasta ~174 % de inflación y luego cae. */
  const SEN = (x) => 9.563 * x - 4.691 * x * x, XMAX = 9.563 / (2 * 4.691), SENMAX = SEN(XMAX);
  function imprimir(inflBase, pct) {
    const x0 = Math.log(1 + Math.max(0, inflBase) / 100), s0 = SEN(Math.min(x0, XMAX)), quiere = s0 + pct;
    if (pct <= 0) return { obtiene: 0, inflacion: inflBase, colapso: false };
    if (quiere >= SENMAX || x0 >= XMAX) return { obtiene: Math.max(0, SENMAX - s0), inflacion: 100 * (Math.exp(XMAX * (1 + (quiere - SENMAX) / 2)) - 1), colapso: true };
    const x = (9.563 - Math.sqrt(9.563 ** 2 - 4 * 4.691 * quiere)) / (2 * 4.691);
    return { obtiene: pct, inflacion: 100 * (Math.exp(x) - 1), colapso: false };
  }

  /* Rendimiento estático de cada impuesto, en % del PIB, con erosión de su propia base. */
  function rendimientos(P, imp, q, estado) {
    const { LS = P.laboral, co2pib = 1, w } = estado || {};
    const cumple = P.grupo === 'avanzada' ? 0.85 : clip(1 - P.vulnerable / 100, 0.15, 0.85); // sin empleo formal no hay a quién cobrarle renta
    const t0 = P.grupo === 'avanzada' ? 0.42 : 0.28, top = suma(P.dist.slice(90)) / 100;
    const sigue = (t, a) => Math.max(0, 1 - q.eti * a * t / (1 - t));
    const R = {};
    R.iva = imp.iva * P.cef * P.cons / 100;
    const dr = imp.renta / 100; R.renta = 100 * dr * top * 0.62 * cumple * sigue(t0 + dr / 2, 1.6);
    const dk = imp.capital / 100; R.capital = 100 * dk * (1 - LS / 100) * 0.5 * cumple * sigue(P.etr_capital + dk / 2, 2);
    const tw = imp.patrimonio; R.patrimonio = tw / 100 * q.patrimonio_base * cumple * Math.exp(-q.patrimonio_fuga * tw);
    R.suelo = imp.suelo * (P.grupo === 'avanzada' ? 1 : P.grupo === 'emergente' ? 0.8 : 0.5);
    const pc = imp.carbono; R.carbono = pc * (P.co2 || 0) * 1e6 * q.carbono_cobertura * Math.pow(1 + pc / 25, -0.3) / (P.pib_usd * 1e9) * 100 * co2pib;
    R.rentas = imp.rentas / 100 * (P.rentas || 0) * 0.8;
    const pot = P.iva * P.cef * P.cons / 100; R.evasion = imp.evasion / 100 * pot * (1 / q.cumplimiento_iva - 1);
    return R;
  }
  /* Quién paga: pesos por percentil que suman 1. */
  function incidencia(P) {
    const n = (f) => { const v = P.dist.map(f), s = suma(v); return v.map((x) => x / s); };
    const cons = n((d) => Math.pow(d, 0.8)), rico = n((d, i) => i >= 90 ? d : 0), uno = n((d, i) => i >= 90 ? Math.pow(d, 1.6) : 0);
    return { iva: cons, carbono: cons, evasion: n((d, i) => i >= 40 ? d : 0.3 * d), renta: rico, capital: uno, patrimonio: n((d, i) => i >= 99 ? 1 : 0), suelo: n((d) => Math.pow(d, 1.2)), rentas: null, inflacion: n((d) => Math.pow(d, 0.7)) };
  }
  const INC = {}; const inc = (P) => INC[P.iso] || (INC[P.iso] = incidencia(P));

  /* Ingreso por percentil antes de la política, y beneficio que le toca a cada uno. */
  function ingresos(P, G, dLS) { // la renta que pierde el trabajo se la queda el capital, que es del decil de arriba
    const l = (i) => i < 90 ? 0.95 : i < 99 ? 0.75 : 0.4, a = 1 - dLS / P.laboral, b = 1 + dLS / (100 - P.laboral);
    const v = P.dist.map((d, i) => d * (l(i) * a + (1 - l(i)) * b)), m = suma(v) / 100;
    return v.map((x) => x / m * P.media * G);
  }
  function beneficios(y, F, piso, q) { // F: monto medio por persona. Devuelve pago a quien accede, fracción que accede y sobrecosto
    if (piso.diseno === 'universal') return { b: y.map(() => F), acceso: piso.cobertura / 100, extra: 1 + q.admin_universal / 100 };
    if (piso.diseno === 'garantia') return { b: y.map((x) => Math.max(0, F - 0.5 * x)), acceso: q.acceso_garantia * piso.cobertura / 100, extra: 1 + q.admin_focal / 100 };
    if (piso.diseno === 'focal') return { b: y.map((x) => Math.max(0, F - x)), acceso: (1 - q.exclusion_focal) * piso.cobertura / 100, extra: (1 + q.admin_focal / 100) / (1 - q.fuga_focal) };
    return { b: y.map(() => 0), acceso: 0, extra: 1 };
  }
  const gini = (v) => { const a = [...v].sort((x, y) => x - y), n = a.length, s = suma(a); return s > 0 ? (2 * a.reduce((t, x, i) => t + (i + 1) * x, 0)) / (n * s) - (n + 1) / n : 0; };
  function bajo(y, l) { // % de personas bajo una línea, interpolando dentro de cada percentil
    l -= 1e-6; const a = [...y].sort((p, r) => p - r); if (a[0] >= l) return 0; let k = 0; while (k < a.length && a[k] < l) k++;
    return k >= a.length ? 100 : k - 0.5 + (l - a[k - 1]) / Math.max(1e-9, a[k] - a[k - 1]);
  }

  // China: deuda interna, en su moneda y con la cuenta de capital cerrada. Se trata como avanzada en este punto.
  const limite = (P) => P.grupo === 'avanzada' || P.iso === 'CHN' ? Math.max(200, P.deuda + 40) : P.grupo === 'emergente' ? Math.max(90, P.deuda + 30) : Math.max(60, P.deuda + 25);
  const sinMercado = (P) => P.iso === 'VEN' || P.iso === 'HTI';

  /* Primeros 5 años: media entre el crecimiento del FMI y el de Pluto. Promediar pronósticos suele fallar menos que elegir uno. */
  const ARR = {};
  function arranque(P) {
    if (ARR[P.iso]) return ARR[P.iso]; const al = M.alfa, extra = new Array(T + 1).fill(0); let K = P.ky, Y = 1, A = -al * Math.log(P.ky) - (1 - al) * Math.log(P.p1564[0]);
    for (let i = 1; i <= 5; i++) { const f = P.crec_fmi[i]; A += P.g_ptf; K = K * (1 - M.delta) + P.inversion / 100 * Y; const y = Math.exp(A) * Math.pow(K, al) * Math.pow(P.p1564[i], 1 - al);
      if (f != null) extra[i] = (Math.log(1 + f / 100) - Math.log(y / Y)) / 2; A += extra[i]; Y = y * Math.exp(extra[i]); }
    return (ARR[P.iso] = extra);
  }
  const REACCION_MAX = 3; // pp del PIB: más que eso ningún gobierno lo sostiene solo por prudencia

  /* ═════ Simulación anual ═════ */
  function simular(iso, pol, op = {}) {
    const P = DATOS.paises[iso], q = { ...CENTRAL, ...(op.q || {}) }, al = M.alfa, piso = pol.piso, W = inc(P);
    const rico = clip((P.pib_ppa_pc - 15000) / 30000, 0, 1);
    const prima = P.grupo === 'avanzada' ? q.prima_rica : q.prima_emergente, rg = P.grupo === 'avanzada' ? q.rg_rico : q.rg_emergente;
    const cerrado0 = sinMercado(P), lim = limite(P) * q.limite_x, d0 = P.activos_netos ? -85 : P.deuda;
    let lnA = -al * Math.log(P.ky) - (1 - al) * Math.log(P.p1564[0]), K = P.ky, Y = 1, nivel = 0, d = d0, fondo = 0, cumIA = 0, cerrado = cerrado0, crisis = null, trab = 1, infl = P.inflacion, perdIA = 0;
    const rendReal = P.rend10 != null ? clip(P.rend10 - P.inflacion5, -1, 9) : 8;
    let rEf = clip(((P.interes_bruto ?? Math.max(0, P.interes || 0)) / Math.max(10, P.deuda)) * 100 - P.inflacion5, -2, 7);
    // el superávit primario del FMI excluye intereses NETOS: lo que el Estado cobra por sus activos hay que sumarlo aparte
    const rentaActivos = rentaNeta(P);
    const empuje = arranque(P), S = [], H = P.media * P.costo_usd_dia / 100; // ingreso de los hogares que ve la encuesta, como parte del PIB: la misma base para cobrar y para pagar
    const reacciones = P.p65[0] / P.p1564[0];
    let g = 0.02, Tprev = 0, Cprev = 0, invReal = 0, edad5 = 0; const proyecta = pol.promesas && new Set(P.senda_fmi).size > 1;
    for (let i = 0; i <= T; i++) {
      const anio = M.anio0 + i, pob = P.pob[i] / P.pob[0];
      // 1. producción
      let golpe = 0, gasto = 0, dTasa = 0, dRenta = 0;
      for (const c of pol.choques) { const k = anio - c.anio; if (k < 0) continue;
        if (c.tipo === 'recesion') golpe += k < 3 ? 5 : 2.5;
        if (c.tipo === 'desastre') { golpe += k < 4 ? 3 : 1.5; gasto += k < 2 ? 1.5 : 0; }
        if (c.tipo === 'pandemia') { golpe += k === 0 ? 7 : k === 1 ? 3 : 1; gasto += k === 0 ? 5 : k === 1 ? 2 : 0; }
        if (c.tipo === 'tasas' && k < 5) dTasa += 3;
        if (c.tipo === 'materias' && k < 5) { dRenta += 0.5 * (P.rentas || 0) * 0.5; golpe += 0.5 * (P.rentas || 0) * 0.15; } }
      if (crisis != null) { const k = anio - crisis; golpe += q.crisis_pib * (/* el impago se decide al cerrar el año: la recesión empieza en el siguiente */ k < 4 ? 1 : k < 10 ? 0.6 : 0.3); }
      const Yprev = Y;
      if (i > 0) {
        const ia = pulsoIA(P, pol.ia, i); cumIA += ia;
        lnA += P.g_ptf + empuje[i] + ia + pol.extra / 100 * 0.77 + (op.g || 0) + (op.ruido ? op.ruido[i] : 0);
        K = K * (1 - M.delta) + (P.inversion + invReal * q.ef_inversion) / 100 * Yprev;
        Y = Math.exp(lnA + nivel - golpe / 100) * Math.pow(K, al) * Math.pow(P.p1564[i] * trab, 1 - al);
        g = Y / Yprev - 1;
      }
      const G = Y / pob, ypc = P.pib_ppa_pc * G;
      const dLS = Math.min(25, q.ia_laboral * cumIA * 100, P.laboral - 15);
      // 2. impuestos: lo pedido, lo que deja el calendario, la política y la frontera
      const R = rendimientos(P, pol.impuestos, q, { LS: P.laboral - dLS, co2pib: Math.pow(0.98, i) }), pedido = suma(Object.values(R));
      const tope = q.velocidad * Math.max(0, i), ritmo = pedido > 0 ? Math.min(1, tope / pedido) : 0;
      let Tn = pedido * ritmo * q.retencion; const espacio = Math.max(0, frontera(ypc) - P.ingresos), bruto = Tn;
      if (Tn > espacio) Tn = espacio + (Tn - espacio) * q.sobre_frontera;
      const factor = pedido > 0 ? Tn / pedido : 0;
      perdIA = q.brecha_etr * dLS;
      // 3. presión de la edad
      const dep = (P.p65[i] / P.p1564[i]) / reacciones;
      const pens = P.pension * Math.pow(dep, Math.max(-0.5, P.elast_pension + q.pension_extra)), salud = P.salud * Math.pow(dep, q.salud_edad);
      const edadBruta = pens - P.pension + salud - P.salud; if (i <= 5 && proyecta) edad5 = edadBruta;
      const edad = edadBruta, edadNueva = edadBruta - edad5; // la senda del FMI ya trae el envejecimiento hasta 2031: no se cobra dos veces
      // 4. el piso
      const avance = piso.diseno === 'ninguno' ? 0 : clip((anio - piso.inicio + 1) / piso.rampa, 0, 1);
      const y0 = ingresos(P, G, dLS), L = linea(P, piso, G, (y0[49] + y0[50]) / 2); // la línea sigue a la mediana simulada
      const F100 = L * necesidad(P, piso, i), F = F100 * piso.suficiencia / 100;
      const im = imprimir(P.inflacion, pol.emision && anio > M.anio0 ? pol.emision : 0), presta = im.obtiene; infl = im.inflacion;
      const ty = suma(y0), dist = y0.map((x) => 100 * x / ty); // reparto vigente, ya movido por la IA
      const pierde = new Array(100).fill(0);
      for (const k in R) { const w = W[k]; if (!w || !R[k]) continue; const t = R[k] * factor / 100 / H; for (let j = 0; j < 100; j++) pierde[j] += t * w[j] * 100 / dist[j]; }
      if (presta > 0) for (let j = 0; j < 100; j++) pierde[j] += presta / 100 / H * W.inflacion[j] * 100 / dist[j];
      for (let v = 0; v < 8; v++) { // a nadie se le quita más de 75 %: lo que exceda lo pagan los demás, en proporción a lo que ya ponían
        let falta = 0, base = 0; for (let j = 0; j < 100; j++) if (pierde[j] > 0.75) { falta += (pierde[j] - 0.75) * y0[j]; pierde[j] = 0.75; } else if (pierde[j] < 0.75) base += pierde[j] * y0[j];
        if (falta < 1e-9 || !base) break; for (let j = 0; j < 100; j++) if (pierde[j] < 0.75) pierde[j] *= 1 + falta / base; }
      const yt = y0.map((x, j) => x * (1 - Math.min(0.75, pierde[j]))), be = beneficios(yt, F, piso, q); // la ayuda se calcula después de impuestos
      const aPIB = P.costo_usd_dia * pob / Y; // % del PIB que cuesta 1 USD int./día por persona
      const brutoPiso = aPIB * suma(be.b) / 100 * be.acceso * be.extra * avance;
      const sustituye = Math.min(P.asistencia * piso.sustituye / 100 * avance, brutoPiso);
      const regreso = (brutoPiso - sustituye) * 0.9 * (P.iva + pol.impuestos.iva * factor) / 100 * P.cef; // solo el dinero nuevo trae IVA nuevo
      const neto = brutoPiso - sustituye - regreso;
      // 5. fondo, imprenta
      const dividendo = fondo * 0.03; if (i > 0) fondo = fondo * (1 + q.fondo_r / 100) / (1 + g) - dividendo;
      // 6. cierre fiscal
      const base = pol.promesas ? P.senda_fmi[Math.min(i, 5)] : P.primario; // la senda del FMI da por hechos ajustes que nadie ha votado
      const corte = pol.recorte * Math.min(1, i / 5); let sinPiso = base + Tn - perdIA - edadNueva - dRenta - gasto + corte + dividendo;
      // quien no tiene crédito no puede seguir ahorrando ni invirtiendo de más
      const quiere = i > 0 ? pol.inversion + pol.fondo : 0, puede = crisis != null ? 0 : cerrado0 ? clip(sinPiso - Math.min(P.primario, 0), 0, quiere) : quiere, parte = quiere ? puede / quiere : 0;
      invReal = i > 0 ? pol.inversion * parte : 0; fondo += i > 0 ? pol.fondo * parte : 0; sinPiso -= puede;
      const prudencia = pol.reaccion && i > 0 && !cerrado0 ? clip(q.reaccion * (d - fondo - Math.max(60, d0)), 0, REACCION_MAX) : 0; sinPiso += prudencia; // el gobierno reacciona cuando la deuda ya subió
      let pago = 1, ajuste = 0;
      if (cerrado && fondo > 0) { const saca = clip(neto - sinPiso - presta, 0, fondo); fondo -= saca; sinPiso += saca; } // primero se rompe la alcancía
      if (cerrado && neto > 0) { // nadie presta: se paga lo que entra, sin empeorar el punto de partida
        const piso0 = cerrado0 ? Math.min(P.primario, 0) : 0; pago = clip((sinPiso + presta - piso0) / neto, 0, 1);
      }
      if (crisis != null && sinPiso + presta < 0) { ajuste = -(sinPiso + presta); sinPiso += ajuste; } // sin crédito no hay déficit: recorte forzoso
      const primario = sinPiso - neto * pago;
      // 7. deuda
      const j = Math.min(T, i + 5), j0 = j - 5, gente = Math.log(P.p1564[j] / P.p1564[j0]) / 5;
      // rg se define como tasa menos crecimiento: si el crecimiento sube (IA, optimismo), el interés también
      const rn = 100 * ((P.g_ptf + pulsoIA(P, pol.ia, i) + (op.g || 0)) / (1 - al) + gente) + pol.extra + rg, rm = d < 0 ? q.fondo_r : rn + (rendReal - rn) * Math.pow(0.85, i) + prima * (d - d0) + dTasa;
      if (i > 0) {
        rEf += (Math.max(-2, Math.min(rm, Math.max(20, rn + 10))) - rEf) / 7;
        if (cerrado0) d = d * 1 / (1 + (iso === 'VEN' ? 0 : g)) - Math.min(0, primario + presta); // en impago no se paga ni se refinancia
        else d = d * (1 + rEf / 100) / (1 + g) - primario - presta - rentaActivos;
      }
      if (!cerrado && d - fondo > lim) { cerrado = true; crisis = anio; d *= 1 - q.quita / 100; } // impago, quita y puerta cerrada
      // 8. efectos sobre el PIB del año siguiente
      const m = q.dano * clip(P.ingresos / 35, 0.4, 1.5); nivel -= m * (Tn - Tprev) / 100 + q.dano_recorte * (corte - Cprev) / 100; Tprev = Tn; Cprev = corte;
      if (pol.emision && i > 0) nivel -= infl > 100 ? 0.03 : infl > 11 && infl > P.inflacion ? 0.0095 * Math.log(infl / Math.max(11, P.inflacion)) : 0;
      const mpe = q.mpe_rico * rico + q.mpe_pobre * (1 - rico);
      trab = clip(1 + mpe * brutoPiso * pago / (P.laboral - dLS) * (piso.diseno === 'universal' ? q.receptores_netos : 1), 0.6, 1.1);
      // 9. hogares
      const media = suma(y0) / 100, quita = sustituye * pago / 100 / H * media * 2;
      const b1 = be.b.map((x) => x * avance * pago);
      const y1 = yt.map((x, j) => Math.max(0.05, x - (j < 50 ? Math.min(quita, 0.3 * x) : 0)));
      const con = y1.map((x, j) => x + b1[j]), a = be.acceso;
      const l100 = L; // la vara no cambia según a quién se le pague menos
      const pobreza = (L) => a * bajo(con, L) + (1 - a) * bajo(y1, L);
      const medio = y1.map((x, j) => x + a * b1[j]);
      S.push({ anio, Y, g, G, ypc, pob: P.pob[i], d: d - fondo, bruta: d, rEf, // d: deuda neta del fondo nuevo, la única que se juzga y se muestra
        primario, sinPiso, ingresos: P.ingresos + Tn - perdIA + dividendo - dRenta, impuestos: Tn, pedido, bruto, espacio, frontera: frontera(ypc), perdIA, edad, pens, dep: 100 * P.p65[i] / P.p1564[i],
        costoBruto: brutoPiso, neto, sustituye, regreso, pago, ajuste, prudencia, avance, piso: F, linea: L, interes: Math.max(0, d) * Math.max(0, rEf + P.inflacion) / 100, fondo, dividendo, inflacion: infl, colapso: im.colapso, emision: presta, LS: P.laboral - dLS,
        bajoPiso: pobreza(l100), bajoPisoSin: bajo(y0, l100), pobreza83: pobreza(8.3), pobreza83Sin: bajo(y0, 8.3), extrema: pobreza(3), gini: gini(medio), giniSin: gini(y0), trab, R: op.detalle ? Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v * factor])) : null,
        hogares: op.detalle ? { antes: y0, despues: medio } : null });
    }
    return { iso, pol, serie: S, crisis, lim, d0, veredicto: juzgar(P, pol, S, crisis, lim, cerrado0) };
  }

  /* Bola de nieve: la deuda neta sube más de 0,75 puntos por año (media de 5) y a ese paso pasa de 60 % en menos de 10 años */
  const ritmoDeuda = (S, i) => { const k = Math.min(5, i); return k ? (S[i].d - S[i - k].d) / k : 0; };
  const esBola = (S, i) => { const v = ritmoDeuda(S, i); return v > 0.75 && S[i].d + 10 * v > 60; };

  /* ───── Veredicto: reglas explícitas, en orden de gravedad ───── */
  function juzgar(P, pol, S, crisis, lim, cerrado0) {
    const f = S[T], conPiso = pol.piso.diseno !== 'ninguno', sube = ritmoDeuda(S, T);
    let e;
    if (S.some((s) => s.colapso)) e = 'inflacion';
    else if (crisis) e = 'quiebra';
    else if (cerrado0 && conPiso && f.pago < 0.99) e = 'impagable';
    else if ((cerrado0 && f.d > lim) || esBola(S, T)) e = 'bola';
    else if (!conPiso) e = 'quieto';
    else if (f.bajoPiso > 5) e = 'incompleto';
    else e = 'sostiene';
    return { estado: e, sostenible: e === 'sostiene' || e === 'quieto' || e === 'incompleto', cumple: e === 'sostiene', sube };
  }

  /* ───── Incertidumbre ───── */
  function azar(semilla) { let a = semilla >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function montecarlo(iso, pol, n = 400, semilla = 2050) {
    const u = azar(semilla), z = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
    const tri = (p) => { const x = u(), k = p.hi === p.lo ? 0.5 : (p.c - p.lo) / (p.hi - p.lo); return x < k ? p.lo + Math.sqrt(x * k) * (p.hi - p.lo) : p.hi - Math.sqrt((1 - x) * (1 - k)) * (p.hi - p.lo); };
    const est = {}, D = ANIOS.map(() => []), C = ANIOS.map(() => []), B = ANIOS.map(() => []), PIB = ANIOS.map(() => []); let cumple = 0, aguanta = 0;
    for (let k = 0; k < n; k++) {
      const q = {}; for (const id in PARAM) q[id] = tri(PARAM[id]);
      let e = 0; const ruido = ANIOS.map(() => { e = 0.3 * e + 0.018 * z(); return e - 0; });
      // ruido de ciclo: se suma y se resta, para no duplicar la incertidumbre de largo plazo que ya trae g
      for (let i = ruido.length - 1; i > 0; i--) ruido[i] -= ruido[i - 1];
      const s = simular(iso, pol, { q, g: M.sd_ptf * z(), ruido });
      est[s.veredicto.estado] = (est[s.veredicto.estado] || 0) + 1; cumple += s.veredicto.cumple; aguanta += s.veredicto.sostenible;
      s.serie.forEach((x, i) => { D[i].push(x.d); C[i].push(x.costoBruto); B[i].push(x.bajoPiso); PIB[i].push(x.G); });
    }
    const banda = (M2) => ({ p10: M2.map((v) => cuantil(v, 0.1)), p50: M2.map((v) => cuantil(v, 0.5)), p90: M2.map((v) => cuantil(v, 0.9)) });
    return { n, cumple: cumple / n, aguanta: aguanta / n, estados: est, deuda: banda(D), costo: banda(C), bajoPiso: banda(B), pib: banda(PIB) };
  }

  /* ───── La pregunta del original, respondida con aritmética: ¿cuándo alcanza? ───── */
  function fechaPluto(iso, pol, ia, extra = 0) {
    const P = DATOS.paises[iso], lib = JSON.parse(JSON.stringify(pol)); if (lib.piso.diseno === 'ninguno') lib.piso.diseno = 'universal';
    Object.assign(lib.piso, { inicio: M.anio0 + 1, rampa: 1 }); for (const k in lib.impuestos) lib.impuestos[k] = 0; Object.assign(lib, { recorte: 0, inversion: 0, fondo: 0, emision: 0, choques: [], ia: ia || pol.ia });
    const sin = JSON.parse(JSON.stringify(lib)); sin.piso.diseno = 'ninguno';
    const a = simular(iso, lib, { g: extra, q: { mpe_rico: 0, mpe_pobre: 0, limite_x: 1e6 } }).serie, b = simular(iso, sin, { g: extra, q: { limite_x: 1e6 } }) /* sin impago: borrar deuda a la fuerza no cuenta como tener con qué */.serie;
    const filas = a.map((x, i) => { const s = b[i], estable = s.d > 0 ? s.d * (s.rEf / 100 - s.g) / (1 + s.g) : 0, hueco = s.primario + rentaNeta(P) - estable; return { anio: x.anio, necesita: x.neto - hueco, puede: Math.min(x.espacio, CENTRAL.velocidad * i), espacio: x.espacio, costo: x.costoBruto, ypc: x.ypc }; });
    const ok = filas.find((r, i) => i > 0 && filas.slice(i).every((s) => s.puede >= s.necesita));
    return { anio: ok ? ok.anio : null, filas };
  }
  const rentaNeta = (P) => P.interes_bruto != null && P.interes != null ? Math.max(0, P.interes_bruto - P.interes) : 0;
  function crecimientoNecesario(iso, pol) { // crecimiento del PIB por persona 2026-2050 que haría pagable el piso, y cuántos países lo lograron
    const c = M.crec24, gpc = (f) => Math.log(f[T].ypc / f[0].ypc) / T; let lo = -0.01, hi = 0.2;
    const ok = (x) => { const f = fechaPluto(iso, pol, 'nada', x).filas[T]; return f.puede >= f.necesita; };
    const base = gpc(fechaPluto(iso, pol, 'nada').filas);
    if (!ok(hi)) return { base, g: null, percentil: 100, quien: [] };
    if (ok(lo)) return { base, g: base, percentil: null, quien: [] };
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; ok(m) ? (hi = m) : (lo = m); }
    const g = gpc(fechaPluto(iso, pol, 'nada', hi).filas); let per = 0; for (let p = 1; p < 100; p++) if (c.percentiles[p] < g) per = p;
    return { base, g, percentil: g > c.max ? 100 : per, quien: c.mejor_por_pais.filter((x) => x[2] / 100 >= g) };
  }

  /* ───── Lo que sí se puede pagar: mayor % del piso que no rompe nada en ningún año ───── */
  function maximoPagable(iso, pol) {
    const p = JSON.parse(JSON.stringify(pol)); if (p.piso.diseno === 'ninguno') p.piso.diseno = 'universal'; p.piso.cobertura = 100;
    const ok = (x) => { p.piso.suficiencia = x; const r = simular(iso, p); return r.veredicto.sostenible && r.serie.every((s) => s.pago > 0.999 || s.neto <= 0); };
    if (!ok(0.5)) return 0; if (ok(100)) return 100; let lo = 0.5, hi = 100;
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; ok(m) ? (lo = m) : (hi = m); }
    return lo;
  }

  /* ───── Planes listos para destrozar ───── */
  const plan = (n, lema, f) => ({ n, lema, crear: () => { const p = BASE(); f(p); return p; } });
  const PLANES = {
    nada: plan('No hacer nada', 'El plan favorito de todos los gobiernos. También tiene factura.', () => {}),
    campana: plan('Promesa de campaña', 'Piso digno para todos. ¿Quién paga? Siguiente pregunta.', (p) => { p.piso.diseno = 'universal'; }),
    imprenta: plan('La imprenta', 'El banco central pone el resto. ¿Qué podría salir mal?', (p) => { p.piso.diseno = 'universal'; p.emision = 8; }),
    ricos: plan('Que paguen los ricos', 'Patrimonio, capital y renta alta, bien arriba. Y nadie más.', (p) => { p.piso.diseno = 'universal'; Object.assign(p.impuestos, { patrimonio: 3, capital: 20, renta: 20 }); }),
    musk: plan('Esperar a los robots', '«Ingreso alto universal», sin impuestos nuevos: la IA proveerá.', (p) => { p.piso.diseno = 'universal'; p.ia = 'profecia'; p.piso.inicio = 2036; }),
    nordico: plan('Nórdico de verdad', 'Pagan todos, no solo los ricos. Por eso no sale en los carteles.', (p) => { p.piso.diseno = 'universal'; Object.assign(p.impuestos, { iva: 8, renta: 12, capital: 10, suelo: 1.5, carbono: 75, evasion: 50, patrimonio: 1 }); p.piso.rampa = 18; }),
    garantia: plan('Garantía de ingresos', 'Solo completa lo que falta, y se retira poco a poco. Menos épica, más aritmética.', (p) => { p.piso.diseno = 'garantia'; p.piso.sustituye = 0; Object.assign(p.impuestos, { iva: 2, renta: 6, capital: 5, suelo: 0.8, carbono: 40, evasion: 40, patrimonio: 0.75 }); p.piso.rampa = 12; }),
    focal: plan('Focalizada', 'Barata en el papel. En la calle deja fuera a casi la mitad.', (p) => { p.piso.diseno = 'focal'; p.piso.sustituye = 0; p.piso.menores = 100; /* completa hasta la línea, también a los niños */ Object.assign(p.impuestos, { renta: 4, suelo: 0.5, carbono: 25, evasion: 30 }); p.piso.rampa = 10; }),
    fondo: plan('Dividendo ciudadano', 'Ahorrar un poco y repartir otro poco desde 2028. Paciencia: el recurso más escaso.', (p) => { p.piso.diseno = 'universal'; p.piso.suficiencia = 25; p.fondo = 2; Object.assign(p.impuestos, { rentas: 30, capital: 8, suelo: 0.8, carbono: 50, evasion: 30 }); p.piso.rampa = 18; }),
  };

  for (const c of Object.values(DATOS.paises)) if (c.linea_nacional && c.linea_nacional.tipo === 'persona') {
    const a = parseInt(String(c.linea_nacional.anio).match(/\d{4}/g).pop(), 10); c.linea_nacional.desde = a; // solo se ofrece si es reciente: no se actualiza a ciegas
    if (a >= 2025) c.linea_nacional.usd_dia = c.linea_nacional.lcu_mes * Math.pow(1 + c.inflacion / 100, M.anio0 - a) / 30.42 / c.lcu_dia; else c.linea_nacional.tipo = 'vieja';
  }
  const API = { esBola, M, T, ANIOS, PARAM, CENTRAL, IA, IMPUESTOS, CHOQUES, PLANES, DATOS, BASE, validar, simular, montecarlo, fechaPluto, crecimientoNecesario, maximoPagable, arranque, rendimientos, imprimir, frontera, linea, bajo, gini, limite, sinMercado, incidencia, SENMAX, necesidad };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.PLUTO = API;
})(typeof self !== 'undefined' ? self : this);
