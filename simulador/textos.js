/* Pluto · la lengua. Frases armadas con los resultados del motor: si el número cambia, la frase cambia. */
(function (raiz) {
  const nf = (x, d = 0) => x == null || !Number.isFinite(x) ? '—' : (+x.toFixed(d) || 0).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const pc = (x, d = 0) => nf(x, d) + ' %';
  const ESTADOS = {
    sostiene: { n: 'Aguanta y cumple', c: 0 }, quieto: { n: 'Aguanta, sin piso', c: 0 }, incompleto: { n: 'Aguanta, no cumple', c: 1 },
    bola: { n: 'Bola de nieve', c: 2 }, quiebra: { n: 'Crisis de deuda', c: 3 }, impagable: { n: 'No hay con qué', c: 3 }, inflacion: { n: 'Inflación', c: 3 },
  };
  const ANIO = [{ n: 'Paga y llega', c: 0 }, { n: 'Paga, pero deja gente fuera', c: 1 }, { n: 'Vive de prestado', c: 2 }, { n: 'Sin crédito o sin pagar', c: 3 }];
  function anio(s, r) { // el color de cada año en la tira
    if (s.colapso || (r.crisis && s.anio >= r.crisis) || s.pago < 0.99) return 3;
    const M = raiz.PLUTO; if (M.sinMercado(M.DATOS.paises[r.iso]) && s.d > r.lim) return 3;
    if (M.esBola(r.serie, s.anio - r.serie[0].anio)) return 2;
    if (r.pol.piso.diseno !== 'ninguno' && s.bajoPiso > 5) return 1;
    return r.pol.piso.diseno === 'ninguno' && s.bajoPiso > 5 ? 1 : 0;
  }
  function causa(r) { // por qué queda gente bajo el piso, de la razón más gruesa a la más fina
    const p = r.pol.piso, f = r.serie[r.serie.length - 1];
    if (f.avance < 0.995) return `En 2050 solo se ha desplegado ${pc(100 * f.avance)} del plan.`;
    if (p.suficiencia < 100) return `Solo se paga ${pc(p.suficiencia)} de la línea.`;
    if (p.cobertura < 100) return `Solo se le prometió a ${pc(p.cobertura)} de la gente.`;
    if (p.diseno !== 'universal') return 'Se prometió a quien lo necesitara; llegó a los que encontraron la ventanilla.';
    return p.menores < 100 ? 'A los niños les tocó menos que a un adulto, y en los hogares más pobres eso no alcanza.' : 'Los impuestos nuevos también les llegaron a los de abajo.';
  }
  const cambio = (r) => { const p = r.pol; return Object.values(p.impuestos).some((v) => v > 0) || p.recorte || p.inversion || p.fondo || p.emision; };
  function veredicto(P, r) {
    const S = r.serie, f = S[S.length - 1], n = P.nombre, e = r.veredicto.estado, p = r.pol.piso, con = p.diseno !== 'ninguno', antes = r.crisis && S.find((x) => x.anio === r.crisis - 1);
    switch (e) {
      case 'sostiene': return ['Aguanta. No lo arruine.', `${n} paga el piso hasta 2050 y ${f.d < 0 ? `el Estado termina con ${pc(-f.d)} del PIB a favor` : `la deuda termina en ${pc(f.d)} del PIB`}. No es magia: son ${nf(f.impuestos, 1)} puntos del PIB en impuestos nuevos${f.impuestos < 1 ? ' y un punto de partida que casi nadie tiene' : ' que alguien tiene que votar'}.${f.avance < 0.995 ? ` Ojo: en 2050 solo se ha desplegado ${pc(100 * f.avance)} del plan.` : ''}`];
      case 'quieto': if (cambio(r)) return ['La caja cuadra. El piso, ni se menciona.', `Las cuentas de ${n} no revientan antes de 2050: ${f.d < 0 ? `el Estado termina con ${pc(-f.d)} del PIB a favor` : `la deuda termina en ${pc(f.d)} del PIB`}. Pero ${pc(f.bajoPiso)} de la gente sigue por debajo del piso. Ajustar sin repartir también es una decisión.`]; return ['No hacer nada sale barato. A los de arriba.', `Las cuentas de ${n} no revientan antes de 2050. Pero ${pc(f.bajoPiso)} de la gente sigue por debajo del piso, y eso no aparece en ningún déficit.`];
      case 'incompleto': return ['Cuadra la caja, no la promesa.', `${f.d < 0 ? `El Estado termina con ${pc(-f.d)} del PIB a favor` : `La deuda se porta bien (${pc(f.d)} del PIB en 2050)`}, pero ${pc(f.bajoPiso)} de ${n} sigue por debajo del piso. ${causa(r)}`];
      case 'bola': if (raiz.PLUTO.sinMercado(P)) return ['Ya explotó. Sigue creciendo entre los escombros.', `${n} ya está en impago. Sin reestructurar, la deuda llega a ${pc(f.d)} del PIB y ${r.veredicto.sube < 0 ? 'baja' : 'sube'} ${nf(Math.abs(r.veredicto.sube), 1)} puntos por año.`]; if (f.d < 0) return ['Se está comiendo los ahorros.', `${n} todavía tiene ${pc(-f.d)} del PIB a favor en 2050, pero pierde ${nf(r.veredicto.sube, 1)} puntos por año. A ese paso la alcancía se acaba pronto y empieza la deuda.`]; return ['No explota antes de 2050. Le deja la bomba al siguiente.', `La deuda de ${n} llega a ${pc(f.d)} del PIB y sigue subiendo ${nf(r.veredicto.sube, 1)} puntos por año. ${con ? 'El piso se paga con la tarjeta de los hijos de quienes lo reciben.' : 'Y eso sin prometerle nada nuevo a nadie.'}`];
      case 'quiebra': return [`Dura hasta ${r.crisis}.`, `Ese año la deuda de ${n} pasa de ${pc(r.lim)} del PIB y el mercado deja de prestar${antes ? ` (venía de ${pc(antes.d)})` : ''}. ${con ? (f.pago < 0.99 ? f.pago < 0.01 ? 'Después no queda con qué pagar el piso: ni la mitad, ni un poquito.' : `En 2050 solo hay plata para ${pc(100 * f.pago)} de lo prometido.` : 'El piso sobrevive; los acreedores, menos.') : raiz.PLUTO.simular(r.iso, raiz.PLUTO.BASE()).crisis ? 'Nadie prometió nada: es la inercia de pensiones, intereses y déficit.' : 'Nadie prometió un piso: lo que rompió la caja es lo que usted le cambió al plan base.'}`];
      case 'impagable': return ['Nadie le presta, y con lo que recauda no alcanza.', `${n} recauda ${pc(P.ingresos, 1)} del PIB y el piso completo cuesta ${pc(f.neto, 0)}. En 2050 pagaría ${pc(100 * f.pago)} de la promesa. El resto es discurso.`];
      case 'inflacion': return ['La imprenta también cobra. Y cobra primero a los pobres.', `Emitir dinero rinde como mucho unos 5 puntos del PIB al año, y solo con inflación cercana a ${pc(174)} (Fischer, Sahay y Végh). Descontando lo que ${n} ya saca con su inflación actual, quedan ${nf(raiz.PLUTO.imprimir(P.inflacion, 15).obtiene, 1)}; este plan pide ${nf(r.pol.emision, 1)}. Lo que sobra no financia nada: solo sube los precios.`];
    }
  }
  const PISO = { ninguno: 'Sin piso', universal: 'Universal: a todos', garantia: 'Garantía: completa lo que falta', focal: 'Focalizado: solo a quien se encuentre pobre' };
  const LINEA = { digna: 'Digna: línea social del país', ochotres: 'US$ 8,30 al día', extrema: 'US$ 3 al día (pobreza extrema)', nacional: 'Línea nacional de pobreza', propia: 'Otra' };
  const BAJO = { digna: 'la línea social del país', ochotres: 'US$ 8,30 al día', extrema: 'US$ 3 al día', nacional: 'la línea nacional de pobreza', propia: 'la línea elegida' };
  raiz.PLUTO_TEXTOS = { nf, pc, ESTADOS, ANIO, anio, veredicto, causa, PISO, LINEA, BAJO };
})(typeof self !== 'undefined' ? self : globalThis);
