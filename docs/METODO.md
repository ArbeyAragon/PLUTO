# Método y límites

## Cómo funciona

Un paso por año, de 2026 a 2050.

1. **Producción.** Cobb-Douglas con capital 0,40 y depreciación de 5 %. La productividad esperada sale de una regresión con cerca de 100 países; entre 2027 y 2031 se promedia con el crecimiento que proyecta el FMI.
2. **Inteligencia artificial.** Suma productividad según el escenario elegido y la exposición del país. Se desvanece tras diez años y quita participación al trabajo. El valor central es 0,2 puntos por año, donde se agrupan los pronosticadores oficiales.
3. **Impuestos.** Cada palanca tiene base, evasión y erosión propias. Después se descuentan el ritmo al que un país logra subir impuestos, lo que se pierde por marcha atrás política y la frontera que marcan los países que más recaudan a su nivel de ingreso.
4. **Edad.** Pensiones y salud crecen con la tasa de dependencia.
5. **El piso.** Universal, garantía que completa lo que falta, o focalizado con sus errores: gente excluida y dinero que llega a quien no es.
6. **Deuda.** Interés que sube con la deuda y con el crecimiento, gobierno que reacciona (o no) y un límite. Al cruzarlo hay quita, recesión y años sin crédito.
7. **Hogares.** Cien percentiles que reproducen la distribución de la encuesta oficial. Los impuestos se cobran por incidencia; la ayuda se calcula después de impuestos.
8. **Azar.** Monte Carlo que mueve todos los parámetros dentro de su rango, la productividad según su error histórico y el ciclo.

## Cuánto acierta

- **Productividad, fuera de muestra** (entrenado hasta 2010, predicho hasta 2025, 96 países): error medio de 0,80 puntos por año. El promedio mundial para todos da 0,84; prolongar el pasado, 0,92. La mejora es pequeña y así hay que leerla.
- **A 24 años** el modelo explica 6 % de las diferencias entre países. El otro 94 % es la mancha del gráfico.
- **PIB total** en 21 de los 24 países: 0,64 frente a 0,98 de prolongar el pasado. Usa la población que de verdad hubo, lo que le da ventaja.
- **Deuda en 2031** frente al FMI, sin política nueva: unos 5 puntos del PIB de diferencia media, con Noruega incluida: allí Pluto mezcla deuda bruta y ahorro, y se aparta 45 puntos. No es una validación independiente, porque Pluto parte de la senda fiscal del propio FMI.
- **Pobreza:** en los países ricos da 0 donde la estadística oficial da entre 0 y 3 %. No sirve para estudiar pobreza extrema allí.

## Dónde puede estar mal

- **Los impuestos caen enteros sobre el ingreso que ven las encuestas**, que es bastante menor que el de las cuentas nacionales. Así lo que paga el hogar coincide con lo que recibe el Estado, pero exagera el peso sobre los ingresos visibles.
- **Los recortes cuestan PIB, no servicios.** Pluto no sabe qué escuela se cerró.
- **Tras una crisis** la deuda se muestra con la quita ya hecha: una deuda menor en 2050 puede ser la de un país que incumplió.
- **La deuda que se juzga es neta del fondo que cree el plan.** Quien ahorra y debe a la vez no está en bola de nieve si lo ahorrado crece más que lo debido. El interés, en cambio, se cobra sobre la deuda bruta.
- **Bola de nieve** quiere decir que la deuda neta sube más de 0,75 puntos por año (media de cinco) y que a ese paso pasaría de 60 % del PIB en menos de diez años. Los dos umbrales son criterio de Pluto.
- **El límite de deuda es un supuesto** y mueve muchos veredictos. Avanzadas y China: 200 % del PIB, o 40 puntos más que hoy. Emergentes: 90, o 30 más. Bajos ingresos: 60, o 25 más. El año de una crisis es una advertencia, no una cita.
- **La reacción fiscal** (0,03 puntos de superávit por punto de deuda) se midió en 16 economías avanzadas entre 1880 y 2008. Se aplica a todos los países. Entre 2009 y 2019 el efecto estimado fue negativo.
- **No hay comercio, tipo de cambio, migración, cambio climático ni bancos.** Tampoco los beneficios indirectos del piso, como salud, educación o consumo local: Pluto puede ser injusto con las transferencias a largo plazo.
- **La línea digna sube con el ingreso mediano.** Por eso crecer no abarata el piso tanto como se cree.
- **Venezuela y Haití** tienen datos de calidad D. Sirven para órdenes de magnitud.
- **Singapur y Nueva Zelanda** no tienen encuesta de ingresos en el Banco Mundial: su distribución es aproximada.
- **La «profecía» de 8 puntos por año es una caricatura.** Quienes anuncian abundancia universal no dan cifra; se eligió una absurda a propósito.
- Los rangos del Monte Carlo se sortean por separado. En la vida real, las malas noticias llegan juntas.

## De dónde sale cada número

`datos/linaje.csv` para los datos de país, `simulador/parametros.js` para los parámetros y `etl/investigacion.json` para la lectura de las fuentes. Una segunda lectura independiente revisó esos parámetros (`etl/verificacion.json`): lo corregido se aplicó y lo refutado se descartó.

## Revisión adversarial

Antes de entregarlo, tres revisores automáticos intentaron tumbar el modelo, el código y los textos, y otros tres intentaron refutar lo hallado. De 30 defectos señalados, 29 eran reales y se corrigieron. Una segunda pasada, sin refutadores, encontró otros 11, varios creados por los propios arreglos; también se corrigieron. Los que más movieron los resultados:

- El interés no subía cuando la IA aceleraba el crecimiento, y la deuda se evaporaba sola.
- El envejecimiento se cobraba dos veces entre 2027 y 2031, porque la senda del FMI ya lo trae.
- Pagar menos a los niños bajaba la pobreza medida, porque movía la línea.
- Un país en impago seguía engordando su fondo soberano.
- Impuestos y ayudas usaban bases de ingreso distintas: repartir creaba dinero.
- El veredicto castigaba ahorrar, porque miraba la deuda sin restar el fondo.

Casi todos tienen hoy una prueba en `tests/`.
