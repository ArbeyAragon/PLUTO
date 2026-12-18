/* Pluto · registro de parámetros. Cada número del motor que no viene de datos del país vive aquí.
   c = central, lo/hi = rango que usa Monte Carlo. tipo: evidencia (leído en la fuente), derivado (calculado desde la fuente), supuesto (decisión del autor, discutible). */
(function (r) {
  const p = (c, lo, hi, u, tipo, que, fuente, url) => ({ c, lo, hi, u, tipo, que, fuente, url });
  const IMF = 'https://www.imf.org/-/media/files/publications/';
  const R = {
    // trabajo
    mpe_rico: p(-0.25, -0.5, -0.1, 'ingreso laboral por unidad transferida', 'derivado', 'Cuánto deja de ganarse por trabajo por cada unidad recibida sin trabajar, países ricos', 'Golosov et al. (−0,52), Cesarini et al. (−0,14 neta), Vivalt et al. QJE 2026 (≈−0,17)', 'https://voices.uchicago.edu/golosov/files/2023/02/Income-effects.pdf'),
    mpe_pobre: p(0, -0.1, 0.1, 'idem', 'derivado', 'Lo mismo en países de ingreso medio y bajo: los ensayos hallan cero o positivo', 'Crosta et al., metaanálisis; Banerjee et al.; Egger et al.', 'https://www.ipr.northwestern.edu/'),
    receptores_netos: p(0.5, 0.35, 0.65, 'proporción', 'supuesto', 'Parte del piso universal que no se devuelve en impuestos, y por tanto mueve la oferta laboral', 'Supuesto de Pluto', ''),
    // impuestos
    dano: p(0.5, 0.2, 1.1, '% del PIB por pp de PIB recaudado', 'derivado', 'Pérdida permanente de PIB por subir impuestos y devolverlos en transferencias', 'Alesina et al. (−2 al consolidar) menos multiplicador de transferencias (0,3–0,9) y recuperación posterior', 'https://didattica.unibocconi.it/mypage/upload/48917_20180516_102507_PP_2018_1_6P.PDF'),
    dano_recorte: p(0.5, 0, 1, '% del PIB por pp de PIB recortado', 'derivado', 'Pérdida de PIB por recortar gasto. No incluye lo que la gente deja de recibir en servicios: Pluto no sabe qué recortó', 'Alesina et al.: un plan basado en gasto cuesta cerca de medio punto, por menos de dos años. Aquí se trata como permanente; rango, criterio de Pluto', 'https://didattica.unibocconi.it/mypage/upload/48917_20180516_102507_PP_2018_1_6P.PDF'),
    velocidad: p(0.5, 0.2, 0.7, 'pp de PIB por año', 'derivado', 'Ritmo de un episodio fuerte de reforma tributaria; Pluto lo usa como tope', 'Akitoby et al., FMI WP/18/234: 0,5 al año es el umbral mínimo de un gran episodio; lo corriente es 0,2–0,3', IMF + 'wp/2018/wp18234.pdf'),
    retencion: p(0.75, 0.45, 1, 'proporción', 'derivado', 'Parte de la recaudación nueva que sobrevive a la política', 'Akitoby et al.: un tercio se sostiene, un tercio pierde algo, un tercio pierde más de un tercio', IMF + 'wp/2018/wp18234.pdf'),
    sobre_frontera: p(0.5, 0.2, 0.8, 'proporción', 'supuesto', 'Rendimiento del impuesto nuevo una vez pasada la frontera de recaudación observada en 118 países', 'Supuesto de Pluto sobre datos FMI WEO', ''),
    eti: p(0.25, 0.12, 0.4, 'elasticidad', 'evidencia', 'Elasticidad del ingreso gravable', 'Saez, Slemrod y Giertz', 'https://eml.berkeley.edu/~saez/saez-slemrod-giertzJEL12.pdf'),
    patrimonio_base: p(90, 60, 130, '% del PIB', 'supuesto', 'Riqueza gravable del 1 % más rico por encima del umbral', 'Supuesto de Pluto; calibrado para no superar lo observado (Suiza 1,16 % del PIB)', 'https://www.euronews.com/2025/09/29/wealth-taxes-in-europe-who-collects-them-and-how-much-do-they-raise'),
    patrimonio_fuga: p(0.2, 0.02, 0.43, 'caída de la base por pp', 'derivado', 'La riqueza declarada se encoge con la tasa', 'Brülhart et al., AEJ Policy 2022: 0,43 es la cota alta (entre cantones; casi la mitad es mudanza y precio de la vivienda)', 'https://www.aeaweb.org/articles?id=10.1257/pol.20200258'),
    brecha_etr: p(0.05, 0, 0.1, 'diferencia de tasa efectiva', 'supuesto', 'Cuánto menos recauda el Estado por cada unidad de renta que pasa del trabajo al capital', 'Orden de magnitud de Bachas et al. y Yale Budget Lab 2026', 'https://budgetlab.yale.edu/'),
    cumplimiento_iva: p(0.67, 0.59, 0.77, 'proporción', 'evidencia', 'Potencial de IVA realmente cobrado (la brecha es 23–41 %)', 'FMI TNM 2025/015', IMF + 'dp/2025/english/btcgdea.pdf'),
    // IA
    ia_laboral: p(0.8, 0.5, 1.4, 'pp de participación laboral por cada 1 % de PTF', 'derivado', 'Cuánto pierde el trabajo por cada punto de productividad que aporta la IA', 'Acemoglu 2024 (0,38 pp / 0,71 %) y FMI SDN/2024/001 (5,5 pp / ~4 %)', 'https://www.imf.org/en/Publications/Staff-Discussion-Notes/Issues/2024/01/14/Gen-AI-Artificial-Intelligence-and-the-Future-of-Work-542379'),
    // deuda
    prima_rica: p(0.03, 0.02, 0.05, 'pp de tasa por pp de deuda/PIB', 'evidencia', 'Encarecimiento de la deuda al crecer, economías avanzadas', 'Laubach 2003; Furceri et al., FMI WP/25/142', IMF + 'wp/2025/english/wpiea2025142-print-pdf.pdf'),
    prima_emergente: p(0.05, 0.03, 0.08, 'idem', 'derivado', 'Lo mismo en emergentes, con instituciones más débiles', 'Baldacci y Kumar, FMI WP/10/184', 'https://www.imf.org/external/pubs/ft/wp/2010/wp10184.pdf'),
    rg_rico: p(0, -1, 1, 'pp', 'derivado', 'Tasa real menos crecimiento a largo plazo, avanzadas', 'Mauro y Zhou, FMI WP/20/52 (media 2009-18: +0,5; desde 1980: +0,1)', IMF + 'wp/2020/english/wpiea2020052-print-pdf.pdf'),
    rg_emergente: p(-0.5, -2.9, 2, 'pp', 'derivado', 'Lo mismo en emergentes. La historia dice −2,9; los rendimientos de 2026 dicen otra cosa', 'Mauro y Zhou (−2,9) corregido por rendimientos locales de dic-2026', IMF + 'wp/2020/english/wpiea2020052-print-pdf.pdf'),
    reaccion: p(0.03, 0, 0.06, 'pp de superávit por pp de deuda', 'evidencia', 'Cuánto se aprieta el cinturón un gobierno cuando su deuda sube. Antes de 2009 reaccionaban; en 2009-2019 la respuesta media fue −0,015. Medido solo en 16 economías avanzadas; extenderlo a las demás es supuesto', 'FMI WP/24/174, anexo I (+0,031 en 1880-2008)', IMF + 'wp/2024/english/wpiea2024174-print-pdf.pdf'),
    crisis_pib: p(4.8, 0, 10, '% del PIB', 'evidencia', 'Caída máxima del PIB tras un impago soberano', 'Kuvshinov y Zimmermann 2016; Furceri y Zdzienicka (10 %)', 'https://www.econstor.eu/'),
    quita: p(30, 0, 60, '% de la deuda', 'derivado', 'Parte de la deuda que pierden los acreedores al reestructurar', 'Graf von Luckner, Meyer, Reinhart y Trebesch (327 casos; media cercana al 30 %)', 'https://www.nber.org/system/files/working_papers/w32599/w32599.pdf'),
    limite_x: p(1, 0.8, 1.3, 'multiplicador', 'supuesto', 'Dónde dice basta el mercado: avanzadas 200 % del PIB (o deuda actual +40), emergentes 90 (+30), bajos ingresos 60 (+25)', 'Supuesto de Pluto. La mitad de los impagos de renta media ocurrió con menos del 60 % (Reinhart, Rogoff y Savastano): el límite es generoso', 'https://mpra.ub.uni-muenchen.de/45219/'),
    // pensiones y salud
    salud_edad: p(0.11, 0.06, 0.32, 'elasticidad', 'derivado', 'Gasto en salud frente a la tasa de dependencia', 'Ageing Report 2024, Comisión Europea (cálculo propio)', 'https://economy-finance.ec.europa.eu/publications/2024-ageing-report-economic-and-budgetary-projections-eu-member-states-2022-2070_en'),
    pension_extra: p(0, -0.3, 0.57, 'elasticidad adicional', 'derivado', 'Riesgo de que las reformas pensionales se reviertan (bruta 0,87 frente a neta 0,30)', 'Ageing Report 2024; OECD Pensions at a Glance 2025', 'https://economy-finance.ec.europa.eu/publications/2024-ageing-report-economic-and-budgetary-projections-eu-member-states-2022-2070_en'),
    // programas
    admin_universal: p(1, 0.4, 3, '% del programa', 'derivado', 'Costo de administrar un pago universal', 'SSA 2026 (0,4–0,8 %), ampliado para registros débiles', 'https://www.ssa.gov/oact/TR/2026/'),
    admin_focal: p(5, 2, 11, '% del programa', 'derivado', 'Costo de administrar un programa con prueba de ingresos', 'Hanna y Olken (+0,8–1,7 % solo por focalizar); Lindert (10–12 % programas condicionados)', 'https://economics.mit.edu/sites/default/files/publications/JEP%20UBI%20vs%20Targeted%20Final.pdf'),
    acceso_garantia: p(0.65, 0.4, 0.8, 'proporción', 'evidencia', 'Quienes cobran realmente una garantía de ingresos a la que tienen derecho', 'DREES 2022 (cinco países europeos)', 'https://drees.solidarites-sante.gouv.fr/'),
    exclusion_focal: p(0.45, 0.2, 0.7, 'proporción', 'supuesto', 'Pobres que la focalización deja por fuera', '0,45 es decisión de Pluto, entre la meta de 20 % (Hanna y Olken) y lo observado, 44–97 % (Kidd y Athias, fuente militante)', 'https://www.developmentpathways.co.uk/?p=5656'),
    fuga_focal: p(0.27, 0.22, 0.4, 'proporción del gasto', 'evidencia', 'Dinero focalizado que llega a quien no es pobre', 'Hanna y Olken: 22–31 % en Indonesia y Perú', 'https://economics.mit.edu/sites/default/files/publications/JEP%20UBI%20vs%20Targeted%20Final.pdf'),
    // otros
    fondo_r: p(4.5, 2, 6.2, '% real anual', 'evidencia', 'Rentabilidad de un fondo soberano', 'NBIM: 4,50 % real neto desde 1998', 'https://www.nbim.no/en/investments/returns/'),
    ef_inversion: p(0.65, 0.5, 0.85, 'proporción', 'supuesto', 'Parte de la inversión pública que acaba siendo capital útil', 'Supuesto de Pluto, orden de magnitud de evaluaciones de inversión pública del FMI', ''),
    carbono_cobertura: p(0.6, 0.3, 0.8, 'proporción', 'supuesto', 'Emisiones que el impuesto alcanza de verdad (media mundial hoy: 29 %)', 'Supuesto; referencia: Banco Mundial, State and Trends of Carbon Pricing 2026', 'https://www.worldbank.org/'),
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = R; else r.PLUTO_PARAM = R;
})(typeof self !== 'undefined' ? self : this);
