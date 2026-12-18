# Pluto

**Úselo en línea:** https://arbeyaragon.github.io/PLUTO/

**El video (6 minutos, con voz):** https://arbeyaragon.github.io/PLUTO/video/ · el análisis, seis propuestas para Colombia y en qué se apoya cada una. También como archivo: [video/pluto.mp4](video/pluto.mp4). Se regenera con `node video/construir.js` (cifras, guion y voz; necesita macOS) y `node video/grabar.js` (graba el MP4; necesita Chrome y ffmpeg). La voz es sintética.


Simulador de una pregunta incómoda: **¿puede este país pagarle un piso de ingreso a toda su gente de aquí a 2050?**
Pluto era el dios griego de la riqueza. Aristófanes lo pintó ciego: repartía sin mirar a quién.

## Abrir

Doble clic en `simulador/index.html`. No necesita servidor, instalación ni internet, y no envía nada a ninguna parte.

## Qué hay dentro

| Vista | Qué responde |
|---|---|
| El plan | Veredicto, tira tornasol de 25 años, deuda, costo contra recaudación, quién gana y quién paga, cuánto se puede prometer de verdad |
| En maqueta 3D | Ocho estaciones que recorren el plan paso a paso, movidas por los mismos números |
| Comparar | Nueve planes en un país, o un plan en los 24 países |
| Datos y supuestos | De dónde sale cada cifra, cuánto se equivoca el modelo y qué es supuesto |

## Carpetas

- `simulador/`: la página. `motor.js` es el modelo, sin interfaz; `parametros.js`, cada supuesto con su rango y su fuente.
- `datos/`: `pluto_datos.js` (lo que usa la página) y `linaje.csv` (cada dato con fuente, año y estado).
- `etl/`: descarga, estimación y construcción de los datos. `investigacion.json` trae los parámetros hallados en la literatura y `verificacion.json`, la segunda lectura independiente.
- `docs/`: [autopsia del original](docs/AUTOPSIA.md), [método y límites](docs/METODO.md), [resultados](docs/RESULTADOS.md).
- `tests/`: pruebas del motor.

## Rehacer

```bash
python3 etl/descargar.py
```
```bash
python3 etl/estimar.py
```
```bash
python3 etl/construir.py
```
```bash
node etl/informe.js
```
```bash
node --test 'tests/*.test.js'
```

La estimación usa `numpy` y `scipy`. `etl/cache/` (46 MB) son las respuestas originales de las API: se puede borrar y se vuelve a descargar.
Solo si cambia la maqueta: `sh simulador/maqueta-fuente/construir.sh /ruta/a/node_modules` (requiere `three` y `rolldown`).
Incluye three.js (licencia MIT) dentro de `simulador/maqueta.js`.
