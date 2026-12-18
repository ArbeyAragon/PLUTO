#!/usr/bin/env python3
"""Pluto · paso 2: estima con datos de ~150 países lo que el original inventaba.
 A) crecimiento futuro de la productividad, validado fuera de muestra
 B) frontera de recaudación según nivel de ingreso
 C) historial mundial de crecimientos de 24 años
 D) velocidad histórica con que los países suben sus ingresos públicos
Requiere numpy. Salida: datos/estimaciones.json"""
import json, re
from pathlib import Path
import numpy as np
from descargar import PAISES

AQUI = Path(__file__).parent
CACHE, DATOS = AQUI / "cache", AQUI.parent / "datos"
ALFA, DELTA = 0.40, 0.05     # participación del capital y depreciación para la contabilidad del crecimiento
FIN = 2025

def wdi(ind):
    d = {}
    for x in json.loads((CACHE / f"wdi_{ind}.json").read_text())[1]:
        if x["value"] is not None and x["countryiso3code"]:
            d.setdefault(x["countryiso3code"], {})[int(x["date"])] = float(x["value"])
    return d

def weo(ind):
    d = {}
    for cab, cuerpo in re.findall(r"<Series (.*?)>(.*?)</Series>", (CACHE / f"weo_{ind}.xml").read_text(), re.S):
        c = dict(re.findall(r'([\w:]+)="([^"]*)"', cab))["COUNTRY"]
        for o in re.findall(r"<Obs ([^>]*)", cuerpo):
            a = dict(re.findall(r'([\w:]+)="([^"]*)"', o))
            try: d.setdefault(c, {})[int(a["TIME_PERIOD"])] = float(a["OBS_VALUE"])
            except (KeyError, ValueError): pass
    return d

def agregados():
    """Códigos del Banco Mundial que son regiones, no países."""
    return set("AFE AFW ARB CEB CSS EAP EAR EAS ECA ECS EMU EUU FCS HIC HPC IBD IBT IDA IDB IDX INX LAC LCN LDC LIC LMC LMY LTE MEA MIC MNA NAC OED OSS PRE PSS PST SAS SSA SSF SST TEA TEC TLA TMN TSA TSS UMC WLD".split())

def ptf():
    Y, sh, L = sin_quiebres(wdi("NY.GDP.MKTP.KN")), wdi("NE.GDI.FTOT.ZS"), wdi("SP.POP.1564.TO")
    pob, A, K = wdi("SP.POP.TOTL"), {}, {}
    for c in Y:
        if c in agregados() or c not in sh or c not in L or pob[c].get(2020, 0) < 1e6: continue
        anios = [t for t in range(1960, FIN + 1) if t in Y[c] and t in sh[c] and t in L[c]]
        # tramo final continuo
        ini = len(anios) - 1
        while ini > 0 and anios[ini] - anios[ini - 1] == 1: ini -= 1
        anios = anios[ini:]
        if len(anios) < 20: continue
        inv = {t: max(0.01, sh[c][t] / 100) * Y[c][t] for t in anios}
        g0 = np.clip(np.log(Y[c][anios[10]] / Y[c][anios[0]]) / 10, 0.005, 0.08)
        k = np.mean([inv[t] / Y[c][t] for t in anios[:5]]) * Y[c][anios[0]] / (g0 + DELTA)
        for t in anios:
            A.setdefault(c, {})[t] = np.log(Y[c][t]) - ALFA * np.log(k) - (1 - ALFA) * np.log(L[c][t])
            K.setdefault(c, {})[t] = k / Y[c][t]
            k = k * (1 - DELTA) + inv[t]
    return A, K

def sin_quiebres(d, tope=0.25):
    """Quita los países cuya serie salta >25 % log en un año (Honduras 1992-96 «se duplica»): es empalme
    estadístico o guerra, no productividad. Se conserva solo el tramo posterior al último salto."""
    sal = {}
    for c, s in d.items():
        a = sorted(s); ini = 0
        for i in range(1, len(a)):
            if abs(np.log(s[a[i]] / s[a[i - 1]])) > tope: ini = i
            elif i >= 5 and a[i] - a[i - 5] == 5 and np.log(s[a[i]] / s[a[i - 5]]) > 0.8: ini = i
        sal[c] = {t: s[t] for t in a[ini:]}
    return sal

def ols(X, y):
    b, *_ = np.linalg.lstsq(X, y, rcond=None)
    with np.errstate(all="ignore"):  # avisos espurios de Accelerate en macOS; se comprueba a mano
        e = y - X @ b
    assert np.isfinite(b).all() and np.isfinite(e).all()
    return b, e

def panel(serie, rel, h, pasado, origenes):
    f = []
    for c, s in serie.items():
        for t in origenes:
            if all(k in s for k in (t - pasado, t, t + h)) and t in rel.get(c, {}):
                f.append((c, t, (s[t] - s[t - pasado]) / pasado, rel[c][t], (s[t + h] - s[t]) / h))
    return f

def main():
    sal = {"supuestos": {"alfa": ALFA, "delta": DELTA}}
    A, KY = ptf()
    ypc = wdi("NY.GDP.PCAP.PP.KD")
    kd = sin_quiebres(wdi("NY.GDP.PCAP.KD"))
    pob = wdi("SP.POP.TOTL")
    # ingreso relativo a EE. UU.: PPA 2021 retropolada con PIB pc real
    rel = {}
    base = 2019
    for c in kd:
        if base in kd[c] and base in ypc.get(c, {}):
            for t in kd[c]:
                if t in kd["USA"]:
                    rel.setdefault(c, {})[t] = np.log(ypc[c][base] * kd[c][t] / kd[c][base]) - np.log(ypc["USA"][base] * kd["USA"][t] / kd["USA"][base])
    # A) validación fuera de muestra: estimar SOLO con información hasta 2010, predecir 2010-2025
    H, P = 15, 15
    ent = panel(A, rel, H, P, range(1980, 2010 - H + 1, 5))
    pru = panel(A, rel, H, P, [2010])
    X = lambda f: np.array([[1, r[2], r[3]] for r in f]); y = lambda f: np.array([r[4] for r in f])
    b, _ = ols(X(ent), y(ent))
    pred, real = X(pru) @ b, y(pru)
    mae = lambda p: float(np.mean(np.abs(p - real)) * 100)
    sal["validacion_ptf"] = {"paises": len(pru), "entrenamiento_obs": len(ent), "coef_hasta_2010": b.tolist(),
        "mae_pluto": mae(pred), "mae_extrapolar_pasado": mae(np.array([r[2] for r in pru])),
        "mae_promedio_mundial": mae(np.full(len(pru), y(ent).mean())), "mae_cero": mae(np.zeros(len(pru))),
        "sesgo_pluto": float(np.mean(pred - real) * 100)}
    # la misma prueba sobre el PIB de los 24 países: se predice 2025 parado en 2010
    Yr, inv, pet = wdi("NY.GDP.MKTP.KN"), wdi("NE.GDI.FTOT.ZS"), wdi("SP.POP.1564.TO")
    filas = []
    for c in PAISES:
        fin = max(A.get(c, {0: 0}))
        if fin < 2022 or not all(t in A[c] for t in (1995, 2010)): continue
        n = fin - 2010
        gA = b @ np.array([1, (A[c][2010] - A[c][1995]) / 15, rel[c][2010]])
        s0 = np.mean([inv[c][t] for t in range(2006, 2011)]) / 100
        k, yy = KY[c][2010] * Yr[c][2010], Yr[c][2010]
        for t in range(2011, fin + 1):
            k = k * (1 - DELTA) + s0 * yy
            yy = np.exp(A[c][2010] + gA * (t - 2010)) * k ** ALFA * pet[c][t] ** (1 - ALFA)
        r, m = (np.log(Yr[c][fin] / Yr[c][2010]) / n * 100, np.log(yy / Yr[c][2010]) / n * 100)
        ing = np.log(Yr[c][2010] / Yr[c][1995]) / 15 * 100
        filas.append([c, round(r, 2), round(m, 2), round(ing, 2), fin])
    sal["validacion_pib"] = {"filas": filas, "mae_pluto": float(np.mean([abs(f[1] - f[2]) for f in filas])),
        "mae_extrapolar": float(np.mean([abs(f[1] - f[3]) for f in filas])), "sesgo": float(np.mean([f[2] - f[1] for f in filas]))}
    # estimación final, horizonte 24 años (2026-2050), todos los datos
    for h in (15, 24):
        f = panel(A, rel, h, P, range(1975, FIN - h + 1, 3))
        bb, e = ols(X(f), y(f))
        # errores agrupados por país (bootstrap)
        cs = sorted({r[0] for r in f}); rng = np.random.default_rng(7); bs = []
        por = {c: [i for i, r in enumerate(f) if r[0] == c] for c in cs}
        for _ in range(400):
            idx = [i for c in rng.choice(cs, len(cs)) for i in por[c]]
            bs.append(ols(X(f)[idx], y(f)[idx])[0])
        sal[f"ptf_h{h}"] = {"obs": len(f), "paises": len(cs), "coef": bb.tolist(), "ee_boot": np.std(bs, 0).tolist(),
            "desv_residual": float(e.std(ddof=3)), "r2": float(1 - e.var() / y(f).var())}
    ult = {}
    for c in A:
        t = max(A[c])
        if t - P in A[c]: ult[c] = {"anio": t, "g_ptf_15": (A[c][t] - A[c][t - P]) / P, "KY": KY[c][t], "rel_usa": rel.get(c, {}).get(t)}
    sal["ptf_pais"] = ult
    # B) frontera de recaudación
    from scipy.optimize import linprog
    rev, yp, lp, rentas = weo("GGR_NGDP"), weo("PPPPC"), weo("LP"), wdi("NY.GDP.TOTL.RT.ZS")
    filas = []
    for c in rev:
        r = [rev[c][t] for t in range(2021, 2026) if t in rev[c]]
        rr = [v for t, v in rentas.get(c, {}).items() if t >= 2015]
        if len(r) >= 3 and 2024 in yp.get(c, {}) and c in pob and pob[c].get(2020, 0) > 1e6 and (np.mean(rr) if rr else 0) < 10:
            filas.append((c, np.log(yp[c][2024]), float(np.mean(r))))
    Xq = np.array([[1, f[1]] for f in filas]); yq = np.array([f[2] for f in filas]); n = len(filas)
    def cuantil(q):
        cst = np.r_[np.zeros(4), np.full(n, q), np.full(n, 1 - q)]
        s = linprog(cst, A_eq=np.c_[Xq, -Xq, np.eye(n), -np.eye(n)], b_eq=yq, bounds=[(0, None)] * (4 + 2 * n), method="highs")
        return [float(s.x[0] - s.x[2]), float(s.x[1] - s.x[3])]
    sal["frontera_fiscal"] = {"n": n, "q50": cuantil(.5), "q90": cuantil(.9), "max": sorted(filas, key=lambda f: -f[2])[:6],
        "puntos": [[c, round(float(a), 3), round(v, 1)] for c, a, v in filas], "nota": "ingresos gobierno general %PIB 2021-25 ~ a+b·ln(PIB pc PPA 2024); excluye <1M hab. y rentas naturales >=10% PIB"}
    # C) crecimiento pc de 24 años
    v = []
    for c, s in kd.items():
        if c in agregados() or pob.get(c, {}).get(2020, 0) < 1e6: continue
        for t in range(1960, FIN - 24 + 1):
            if t in s and t + 24 in s: v.append((np.log(s[t + 24] / s[t]) / 24, c, t))
    g = np.array([x[0] for x in v]); mejor = {}
    for x in sorted(v, reverse=True): mejor.setdefault(x[1], x)
    sal["crecimiento_24a"] = {"ventanas": len(v), "paises": len(mejor), "percentiles": {str(p): float(np.percentile(g, p)) for p in range(1, 100)}, "max": float(g.max()),
        "mejor_por_pais": [[c, t, round(x * 100, 2)] for x, c, t in sorted(mejor.values(), reverse=True)]}
    # D) subida de ingresos públicos en 10 años
    d10 = [(rev[c][t + 10] - rev[c][t], c, t) for c in rev if c in pob and pob[c].get(2020, 0) > 1e6 for t in range(1990, 2016) if t in rev[c] and t + 10 in rev[c]]
    mj = {}
    for x in d10: mj[x[1]] = max(mj.get(x[1], (-99,)), x)
    dd = np.array([x[0] for x in d10])
    sal["subida_10a"] = {"ventanas": len(dd), "paises": len(mj), **{f"p{p}": float(np.percentile(dd, p)) for p in (10, 50, 75, 90, 95)}}
    (DATOS / "estimaciones.json").write_text(json.dumps(sal, ensure_ascii=False, indent=1))
    for k in ("validacion_pib", "validacion_ptf", "ptf_h15", "ptf_h24", "subida_10a"): print(k, json.dumps(sal[k], indent=1))
    print({k: sal["frontera_fiscal"][k] for k in ("n", "q50", "q90", "max")})
    print(sal["crecimiento_24a"]["mejor_por_pais"][:12], {p: round(sal["crecimiento_24a"]["percentiles"][p] * 100, 2) for p in ("10", "50", "90", "99")})

if __name__ == "__main__":
    main()
