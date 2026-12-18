/* Pluto · el video. Calcula las cifras con el motor, arma el guion con ellas, genera la narración
   con la voz del sistema (macOS) y escribe video/datos.js y video/narracion.m4a.
   Uso: node video/construir.js            (todo)
        node video/construir.js --sin-voz  (solo cifras y guion, con duraciones estimadas) */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const P = require('../simulador/motor.js');
const AQUI = __dirname, TMP = path.join(AQUI, '.tmp'), SIN_VOZ = process.argv.includes('--sin-voz');
const ISO = 'COL', D = P.DATOS.paises[ISO], VOZ = 'Paulina', RITMO = 168, HZ = 22050;

/* ───── cifras ───── */
const plan = (k, f) => { const p = P.PLANES[k].crear(); if (f) f(p); return p; };
const corre = (p, q) => P.simular(ISO, p, q ? { q } : {});
const fin = (r) => r.serie.at(-1);
const mas = (p, k) => { for (const i in p.impuestos) p.impuestos[i] *= k; };
const R = {
  nada: corre(plan('nada')), nadaSin: corre(plan('nada', (p) => { p.promesas = false; })),
  campana: corre(plan('campana')), ricos: corre(plan('ricos')), imprenta: corre(plan('imprenta')), musk: corre(plan('musk')), nordico: corre(plan('nordico')),
  todo: corre(plan('campana', (p) => { for (const k in P.IMPUESTOS) p.impuestos[k] = P.IMPUESTOS[k].max; })),
  garantia: corre(plan('garantia')), focal: corre(plan('focal')), fondo: corre(plan('fondo')),
  garSinImp: corre(plan('garantia', (p) => mas(p, 0))), garMas: corre(plan('garantia', (p) => mas(p, 1.5))),
  garSinAjuste: corre(plan('garantia', (p) => { mas(p, 1.5); p.promesas = false; })),
  garAcceso: corre(plan('garantia'), { acceso_garantia: 0.8 }), garPropuesta: corre(plan('garantia', (p) => mas(p, 1.5)), { acceso_garantia: 0.8 }),
};
R.oficial = corre(plan('garantia', (p) => { p.piso.linea = 'nacional'; }));
const conAcceso = (a, f) => { const o = { ...P.PARAM.acceso_garantia }; Object.assign(P.PARAM.acceso_garantia, { lo: a, c: a, hi: a }); try { return f(); } finally { Object.assign(P.PARAM.acceso_garantia, o); } }; // mil futuros con el acceso fijo
const MC = { garantia: P.montecarlo(ISO, plan('garantia'), 1000), garMas: P.montecarlo(ISO, plan('garantia', (p) => mas(p, 1.5)), 1000),
  paquete: conAcceso(0.8, () => P.montecarlo(ISO, plan('garantia', (p) => mas(p, 1.5)), 1000)), oficial: P.montecarlo(ISO, plan('garantia', (p) => { p.piso.linea = 'nacional'; }), 1000) };
const crec = P.crecimientoNecesario(ISO, plan('campana'));
const paises = {}; for (const c in P.DATOS.paises) paises[c] = P.simular(c, plan('garantia')).veredicto.estado;
const cuenta = (...e) => Object.values(paises).filter((x) => e.includes(x)).length;
const C = {
  hoyBajo: R.nada.serie[0].bajoPisoSin, deudaHoy: D.deuda, lim: R.nada.lim, recaudo: D.ingresos,
  viejosHoy: 100 * D.p65[0] / D.pob[0], viejos2050: 100 * D.p65[24] / D.pob[24], edad: fin(R.nada).edad,
  nadaDeuda: fin(R.nada).d, nadaSinCrisis: R.nadaSin.crisis, ajusteDe: -D.senda_fmi[0], ajusteA: D.senda_fmi[5],
  univNeto: fin(R.campana).neto, univCrisis: R.campana.crisis, univParte: 100 * fin(R.campana).neto / D.ingresos,
  ricosPedido: fin(R.ricos).pedido, ricosLlega: fin(R.ricos).impuestos, ricosCrisis: R.ricos.crisis,
  inflacion: Math.max(...R.imprenta.serie.map((s) => s.inflacion)), imprentaBajo: fin(R.imprenta).bajoPiso,
  muskCrisis: R.musk.crisis, todoPedido: fin(R.todo).pedido, todoLlega: fin(R.todo).impuestos, todoCrisis: R.todo.crisis,
  garNeto: fin(R.garantia).neto, garLlega: fin(R.garantia).impuestos, garPedido: fin(R.garantia).pedido, garDeuda: fin(R.garantia).d,
  sinPlanBajo: fin(R.garantia).bajoPisoSin, garBajo: fin(R.garantia).bajoPiso, garAguanta: 100 * MC.garantia.aguanta,
  garMasAguanta: 100 * MC.garMas.aguanta, garMasLlega: fin(R.garMas).impuestos, garSinImpCrisis: R.garSinImp.crisis, garSinAjusteCrisis: R.garSinAjuste.crisis,
  accesoBajo: fin(R.garAcceso).bajoPiso, accesoNeto: fin(R.garAcceso).neto, paqueteAguanta: 100 * MC.paquete.aguanta, garMediana: MC.garantia.deuda.p50.at(-1),
  linea2050: fin(R.garantia).linea, ajuste: D.senda_fmi[5] - D.senda_fmi[0], roboTarde: plan('musk').piso.inicio - plan('campana').piso.inicio, roboInicio: plan('musk').piso.inicio,
  oficialNeto: fin(R.oficial).neto, oficialAguanta: 100 * MC.oficial.aguanta, oficialBajo: fin(R.oficial).bajoPiso, oficialSin: fin(R.oficial).bajoPisoSin, oficialDeuda: fin(R.oficial).d,
  crecEspera: 100 * crec.base, crecNecesita: 100 * crec.g, crecLograron: crec.quien.length,
  cumplen: cuenta('sostiene'), aMedias: cuenta('incompleto'), noAguantan: cuenta('bola', 'quiebra', 'impagable', 'inflacion'),
  parametros: Object.keys(P.PARAM).length,
};
// el guion afirma cosas que solo son ciertas si el motor las sigue diciendo: si cambian, mejor fallar que narrar una mentira
const exige = (ok, que) => { if (!ok) throw Error('El guion ya no es cierto: ' + que); };
exige(R.campana.crisis && R.ricos.crisis && R.musk.crisis && R.todo.crisis && R.nadaSin.crisis, 'los planes sin respaldo terminan en crisis');
exige(R.imprenta.veredicto.estado === 'inflacion' && C.inflacion > 1000 && C.imprentaBajo > C.hoyBajo, 'la imprenta dispara la inflación y la pobreza');
exige(R.garantia.veredicto.estado === 'incompleto' && R.nada.veredicto.estado === 'bola', 'veredictos de garantía y de no hacer nada');
exige(Math.abs(C.garDeuda - C.deudaHoy) < 2.5 && C.garLlega > C.garNeto && C.garMediana > C.deudaHoy + 3, 'la garantía se paga, deja la deuda casi igual en el caso central y más alta en la mediana');
exige(C.univParte > 40 && C.univParte < 50 && C.roboTarde === 8 && plan('garantia').impuestos.iva === 2 && C.linea2050 > 8.35, 'proporciones, inicio de los robots, IVA del plan y línea que sube');
exige(C.garNeto / C.univNeto < 0.2 && C.accesoNeto / C.univNeto < 0.25 && C.accesoNeto / C.univNeto > 0.2, 'la garantía cuesta entre la quinta y la cuarta parte');
exige(C.paqueteAguanta < C.garMasAguanta - 5 && C.paqueteAguanta > C.garAguanta && C.oficialAguanta > C.garAguanta + 15 && C.oficialNeto < C.garNeto - 0.5, 'el paquete completo y la línea oficial');
exige(C.ajuste > 3.5 && C.ajuste < 4.5, 'el ajuste es de unos cuatro puntos');
exige(R.garSinImp.crisis && R.garSinAjuste.crisis, 'sin impuestos o sin ajuste la garantía quiebra');
exige(C.garMasAguanta > C.garAguanta + 15 && C.accesoBajo < C.garBajo - 2, 'más impuestos y más acceso mejoran la garantía');
exige(['focal', 'fondo', 'nada'].every((k) => fin(R[k]).bajoPiso > C.garBajo && fin(R[k]).impuestos < C.garLlega), 'la garantía deja menos gente fuera y cobra más impuestos que los otros planes sin crisis');

/* ───── guion: cada frase es un tiempo del video ───── */
const n = (x, d = 0) => (+x.toFixed(d)).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
const E = (id, titulo, base, frases) => ({ id, titulo, base, frases });
const GUION = [
  E('pregunta', 'La pregunta', 'Datos del FMI, el Banco Mundial, la OIT y la OCDE. Cálculos del simulador Pluto, con Colombia como caso.', [
    'Esto es Pluto: un simulador que le hace la prueba ácida a una promesa.',
    'La promesa es darle a cada persona un ingreso mínimo. La pregunta es si Colombia puede pagarlo de aquí a 2050.',
    'La respuesta corta: como se promete en campaña, no. De otra manera, sí. Veamos por qué.']),
  E('partida', 'De dónde partimos', 'Encuestas de hogares y proyecciones de población del Banco Mundial; deuda y cuentas fiscales del FMI. El muro de la deuda es un supuesto de Pluto.', [
    `Hoy, ${n(C.hoyBajo)} de cada cien colombianos viven con menos de 8 dólares con 30 centavos al día. A eso lo llamaremos la línea.`,
    `El Estado debe ${n(C.deudaHoy)} por ciento de lo que el país produce en un año. Pluto supone que, si pasa de ${n(C.lim)}, nadie le presta más.`,
    `Y el país envejece: los mayores de 65 pasan de ${n(C.viejosHoy)} a ${n(C.viejos2050)} de cada cien. Eso cuesta ${n(C.edad, 1)} puntos más en pensiones y salud, sin prometer nada nuevo. Un punto es la centésima parte de lo que el país produce en un año.`]),
  E('nada', 'Si no se hace nada', 'Senda fiscal: FMI, Perspectivas de la economía mundial. Cómo reaccionan los gobiernos cuando sube la deuda: estimaciones del FMI.', [
    'Primero, el plan favorito de todos los gobiernos: no hacer nada.',
    `La deuda sube de ${n(C.deudaHoy)} a ${n(C.nadaDeuda)} por ciento, y sigue subiendo.`,
    `Y eso, si Colombia hace el ajuste que el Fondo Monetario ya da por hecho: que el Estado, sin contar los intereses de la deuda, pase de gastar ${n(C.ajusteDe, 1)} puntos de más a ahorrar ${n(C.ajusteA, 1)}. Sin ese ajuste, la crisis llega en ${C.nadaSinCrisis}.`]),
  E('campana', 'La promesa de campaña', 'Costo: ingreso por percentiles (Banco Mundial) y población. Qué pasa tras un impago: 327 reestructuraciones estudiadas por Graf von Luckner, Meyer, Reinhart y Trebesch.', [
    'Ahora la promesa: un piso para todos, sin decir quién paga.',
    `Cuesta ${n(C.univNeto, 1)} puntos cada año. Son más de cuatro de cada diez pesos que hoy recauda el Estado.`,
    `Sin impuestos nuevos, la deuda choca contra el muro en ${C.univCrisis}. Después no queda con qué pagar ni una parte.`]),
  E('atajos', 'Los atajos', 'Ritmo y supervivencia de las reformas tributarias: Akitoby y otros, FMI. Emisión e inflación: Fischer, Sahay y Végh. El escenario milagroso de inteligencia artificial es una caricatura a propósito.', [
    'Hay cuatro atajos populares. Ninguno funciona.',
    `Que paguen solo los ricos: se piden ${n(C.ricosPedido, 1)} puntos y llegan ${n(C.ricosLlega, 1)}. El piso cuesta ${n(C.univNeto)}. Crisis en ${C.ricosCrisis}.`,
    `Subir todos los impuestos al máximo: se piden ${n(C.todoPedido)} puntos y llegan ${n(C.todoLlega)}, porque un impuesto no sube de un día para otro. Crisis en ${C.todoCrisis}.`,
    'Imprimir el dinero: la inflación pasa de mil por ciento, y la pobreza sube en vez de bajar.',
    `Esperar a los robots: aun con una inteligencia artificial milagrosa, y empezando a pagar ocho años más tarde, la crisis llega en ${C.muskCrisis}. El piso sube con los ingresos, y el interés sube con el crecimiento.`]),
  E('garantia', 'Lo que sí cabe', 'Simulación del plan «Garantía de ingresos». Cuántos cobran de verdad una ayuda a la que tienen derecho: cerca de 65 de cada cien en Francia y Alemania, y entre 40 y 80 en cinco países europeos (DREES, 2022).', [
    'Lo que sí cabe es otra cosa: una garantía de ingresos. No les paga lo mismo a todos: le da más a quien menos tiene, y se va retirando a medida que la persona gana más.',
    `Cuesta ${n(C.garNeto, 1)} puntos, no ${n(C.univNeto)}. Y viene con impuestos con nombre: dos puntos más de IVA, menos evasión, y más renta, patrimonio y predial para los de arriba. Llegan ${n(C.garLlega, 1)} puntos.`,
    `En el caso central, la deuda termina en ${n(C.garDeuda)} por ciento, casi igual que hoy. Pero en la mitad de los futuros simulados termina en ${n(C.garMediana)} o más.`,
    `Y en 2050 quedan bajo la línea ${n(C.garBajo)} de cada cien, en vez de los ${n(C.sinPlanBajo)} que habría sin el plan. Eso, si la reciben 65 de cada cien personas con derecho, como en Europa: en Colombia nadie lo ha medido.`]),
  E('mapa', 'El mapa de los planes', 'Nueve planes simulados con las mismas reglas. La deuda es neta de lo que el plan ahorre.', [
    'Este mapa lo resume todo. Mientras más abajo está un plan, menos gente deja sin el mínimo. Mientras más a la izquierda del mapa, menos deuda deja.',
    'Los planes del recuadro rosado terminaron en crisis o en inflación: prometieron mucho y dejaron de pagar.',
    `La garantía es la que deja menos gente bajo la línea sin caer en crisis. También es la que más impuestos cobra entre los planes que aguantan. Y no llega al fondo: deja a ${n(C.garBajo)} de cada cien por fuera.`]),
  E('riesgo', 'Qué tan seguro es', `Mil simulaciones que mueven ${C.parametros} parámetros dentro de sus rangos, unos tomados de estudios y otros supuestos de Pluto, y el crecimiento según el error histórico del modelo.`, [
    '¿Qué tan seguro es? Pluto simula mil futuros, con buena y mala suerte.',
    `La garantía aguanta en ${n(C.garAguanta)} de cada cien. No es una certeza: es poco más que una moneda al aire.`,
    `Si esos impuestos se suben la mitad, aguanta en ${n(C.garMasAguanta)}.`]),
  E('propuestas', 'Las propuestas', 'Cada propuesta sale de comparar simulaciones hechas con las mismas reglas. Son conclusiones de un modelo, no asesoría oficial.', [
    'De ahí salen seis propuestas.',
    'Uno. Prometer una garantía, no un piso universal. Cuesta entre la quinta y la cuarta parte.',
    `Dos. Ponerle impuestos con nombre desde el primer día. Sin ellos, hasta la garantía quiebra en ${C.garSinImpCrisis}.`,
    `Tres. Hacer el ajuste que el Fondo Monetario da por hecho: ${n(C.ajuste)} puntos en cinco años. Es una proyección, no una ley, y Pluto no cuenta quién lo paga. Sin nada de ese ajuste, la garantía quiebra en ${C.garSinAjusteCrisis}, aun con más impuestos.`,
    `Cuatro. Inscribir a la gente automáticamente. Si la garantía la reciben 80 de cada cien personas con derecho, y no 65, quedan ${n(C.accesoBajo)} bajo la línea en vez de ${n(C.garBajo)}. Pero cuesta más: aun con los impuestos subidos la mitad, el plan aguanta en ${n(C.paqueteAguanta)} de cada cien futuros, no en ${n(C.garMasAguanta)}.`,
    `Cinco. Empezar por la línea de pobreza oficial de Colombia, que es más baja. Cuesta ${n(C.oficialNeto, 1)} puntos y no ${n(C.garNeto, 1)}, y aguanta en ${n(C.oficialAguanta)} de cada cien futuros, no en ${n(C.garAguanta)}.`,
    `Seis. No contar con atajos: ni emisión, ni robots, ni crecimiento. Como el piso sube con los ingresos, haría falta crecer ${n(C.crecNecesita, 1)} por ciento anual por persona, y solo ${C.crecLograron} países lo han logrado.`]),
  E('paises', 'En otros países', 'El mismo plan de garantía, sin cambiar nada, en los 24 países del simulador.', [
    `La misma garantía en 24 países: cumple del todo en ${C.cumplen}, aguanta sin cumplir en ${C.aMedias}, y en ${C.noAguantan} no se sostiene.`,
    'No hay receta universal. Por eso el simulador deja cambiar el país y cada palanca.']),
  E('limites', 'Hasta dónde creerle', 'Pruebas del modelo contra datos que no vio, en docs/METODO.md.', [
    'Tres advertencias. El modelo predice poco a 24 años: explica 6 por ciento de las diferencias entre países.',
    'El muro de la deuda es un supuesto. El año de una crisis es una advertencia, no una cita.',
    'Y esto es un modelo, no una recomendación oficial. Sirve para comparar promesas, no para adivinar el futuro.',
    'Pluto, el dios de la riqueza, era ciego. Las cuentas no tienen por qué serlo.']),
];

/* ───── voz ───── */
const PAUSA = 0.38, ENTRE = 0.95, ENTRADA = 0.7, SALIDA = 1.6;
function pcm(archivo) { const b = fs.readFileSync(archivo); let i = 12; while (i < b.length) { const id = b.toString('ascii', i, i + 4), len = b.readUInt32LE(i + 4); if (id === 'data') return b.subarray(i + 8, i + 8 + Math.min(len, b.length - i - 8)); i += 8 + len + (len % 2); } throw Error('WAV sin datos: ' + archivo); }
const silencio = (s) => Buffer.alloc(Math.round(s * HZ) * 2);
const trozos = [silencio(ENTRADA)]; let t = ENTRADA;
if (!SIN_VOZ) fs.mkdirSync(TMP, { recursive: true });
const escenas = GUION.map((e, i) => {
  const t0 = t - (i ? ENTRE / 2 : ENTRADA);
  const frases = e.frases.map((texto, j) => {
    let dur;
    if (SIN_VOZ) dur = 0.5 + texto.length / 15.5;
    else { const f = path.join(TMP, `${i}_${j}.wav`); execFileSync('say', ['-v', VOZ, '-r', String(RITMO), '-o', f, `--data-format=LEI16@${HZ}`, texto]); const d = pcm(f); trozos.push(d); dur = d.length / 2 / HZ; }
    const c = { texto, t0: +t.toFixed(3), t1: +(t + dur).toFixed(3) }; t += dur;
    const p = j < e.frases.length - 1 ? PAUSA : i < GUION.length - 1 ? ENTRE : SALIDA; trozos.push(silencio(p)); t += p; return c;
  });
  return { id: e.id, titulo: e.titulo, base: e.base, t0: +t0.toFixed(3), t1: +(t - (i < GUION.length - 1 ? ENTRE / 2 : 0)).toFixed(3), frases };
});
const dur = +t.toFixed(3);
if (!SIN_VOZ) {
  const datos = Buffer.concat(trozos), cab = Buffer.alloc(44);
  cab.write('RIFF', 0); cab.writeUInt32LE(36 + datos.length, 4); cab.write('WAVEfmt ', 8); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(1, 22);
  cab.writeUInt32LE(HZ, 24); cab.writeUInt32LE(HZ * 2, 28); cab.writeUInt16LE(2, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(datos.length, 40);
  const wav = path.join(TMP, 'narracion.wav'); fs.writeFileSync(wav, Buffer.concat([cab, datos]));
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, path.join(AQUI, 'narracion.m4a')]);
}

/* ───── series para las gráficas ───── */
const r1 = (x, d = 2) => +x.toFixed(d), serie = (r, k) => r.serie.map((s) => r1(s[k]));
const tira = (r) => { globalThis.PLUTO = P; require('../simulador/textos.js'); return r.serie.map((s) => globalThis.PLUTO_TEXTOS.anio(s, r)); };
const punto = (k, nombre) => ({ k, n: nombre, d: r1(fin(R[k]).d, 1), bajo: r1(fin(R[k]).bajoPiso, 1), crisis: R[k].crisis || (R[k].veredicto.estado === 'inflacion' ? 'inflación' : null) });
const G = {
  anios: P.ANIOS, lim: C.lim,
  deuda: { nada: serie(R.nada, 'd'), nadaSin: serie(R.nadaSin, 'd'), campana: serie(R.campana, 'd'), garantia: serie(R.garantia, 'd') },
  crisis: { nadaSin: R.nadaSin.crisis, campana: R.campana.crisis },
  tiras: { campana: tira(R.campana), garantia: tira(R.garantia) },
  bajo: { sin: serie(R.garantia, 'bajoPisoSin'), con: serie(R.garantia, 'bajoPiso') },
  abanico: { p10: MC.garantia.deuda.p10.map((x) => r1(x)), p50: MC.garantia.deuda.p50.map((x) => r1(x)), p90: MC.garantia.deuda.p90.map((x) => r1(x)) },
  atajos: [{ n: 'Solo los ricos', hasta: C.ricosCrisis, pide: r1(C.ricosPedido, 1), llega: r1(C.ricosLlega, 1) }, { n: 'Todos los impuestos al máximo', hasta: C.todoCrisis, pide: r1(C.todoPedido, 1), llega: r1(C.todoLlega, 1) },
    { n: 'La imprenta', hasta: R.imprenta.serie.find((s) => s.colapso).anio, nota: 'inflación' }, { n: 'Esperar a los robots', hasta: C.muskCrisis }],
  mapa: [punto('nada', 'No hacer nada'), punto('campana', 'Promesa de campaña'), punto('ricos', 'Solo los ricos'), punto('imprenta', 'La imprenta'), punto('musk', 'Esperar a los robots'), punto('nordico', 'Nórdico'), punto('garantia', 'Garantía'), punto('focal', 'Focalizada'), punto('fondo', 'Dividendo')],
  paises: Object.entries(paises).map(([c, e]) => ({ c, n: P.DATOS.paises[c].nombre, e })),
};
const cifras = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, typeof v === 'number' ? r1(v, 4) : v]));
fs.writeFileSync(path.join(AQUI, 'datos.js'), `/* Generado por video/construir.js. No editar a mano. */\nwindow.PLUTO_VIDEO = ${JSON.stringify({ pais: D.nombre, dur, conVoz: !SIN_VOZ, cifras, escenas, graf: G })};\n`);
const pal = GUION.flatMap((e) => e.frases).join(' ').split(/\s+/).length;
console.log(`${escenas.length} escenas, ${GUION.flatMap((e) => e.frases).length} frases, ${pal} palabras, ${Math.floor(dur / 60)} min ${Math.round(dur % 60)} s${SIN_VOZ ? ' (estimado, sin voz)' : ''}`);
for (const e of escenas) { console.log(`\n[${e.t0.toFixed(1)}–${e.t1.toFixed(1)}] ${e.titulo}`); for (const f of e.frases) console.log('  ' + f.texto); }
