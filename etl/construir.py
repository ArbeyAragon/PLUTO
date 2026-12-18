#!/usr/bin/env python3
"""Pluto · paso 3: une API + investigación en datos/pluto_datos.js (simulador) y datos/linaje.csv (auditoría)."""
import csv, json, math
from pathlib import Path
import numpy as np
from estimar import wdi, weo, CACHE, DATOS, AQUI
from descargar import PAISES

ANIO0, FIN = 2026, 2050
NOMBRES = dict(COL="Colombia", IND="India", CHN="China", VEN="Venezuela", HTI="Haití", NGA="Nigeria", IDN="Indonesia", BRA="Brasil",
    BGD="Bangladesh", USA="Estados Unidos", AUS="Australia", DEU="Alemania", FRA="Francia", ESP="España", NOR="Noruega", FIN="Finlandia",
    SWE="Suecia", GBR="Reino Unido", CHE="Suiza", JPN="Japón", KOR="Corea del Sur", SGP="Singapur", CAN="Canadá", NZL="Nueva Zelanda")
MONEDA = dict(COL="COP", IND="INR", CHN="CNY", VEN="VES", HTI="HTG", NGA="NGN", IDN="IDR", BRA="BRL", BGD="BDT", USA="USD", AUS="AUD",
    DEU="EUR", FRA="EUR", ESP="EUR", NOR="NOK", FIN="EUR", SWE="SEK", GBR="GBP", CHE="CHF", JPN="JPY", KOR="KRW", SGP="SGD", CAN="CAD", NZL="NZD")
GRUPO = {**{c: "avanzada" for c in "USA AUS DEU FRA ESP NOR FIN SWE GBR CHE JPN KOR SGP CAN NZL".split()},
         **{c: "emergente" for c in "COL IND CHN IDN BRA VEN".split()}, **{c: "baja" for c in "HTI NGA BGD".split()}}
# IVA C-eficiencia por grupo cuando no hay dato nacional (IMF Departmental Paper 2025, OECD CTT 2024)
CEF = dict(avanzada=0.58, emergente=0.40, baja=0.27)
# elasticidad neta del gasto pensional a la tasa de dependencia: mediana OCDE 0,30; país cuando el cálculo existe
# (Corea: 1,34 sobre el nivel OCDE de 2,0 % del PIB equivale a 0,79 sobre el nivel SOCX de 3,8 %; Francia: 0 según COR jun-2026, que corrige a la OCDE)
ELAST_PENS = dict(KOR=0.79, USA=0.43, GBR=0.52, BRA=0.49, NZL=0.76, ESP=0.30, DEU=0.21, JPN=0.11, FRA=0.0, AUS=-0.46, SWE=-0.45)
linaje = []

def anota(iso, campo, valor, anio, fuente, estado="oficial", nota=""):
    linaje.append([iso, campo, "" if valor is None else valor, anio, fuente, estado, nota]); return valor

def ultimo(s, iso, desde=2000):
    d = {t: v for t, v in s.get(iso, {}).items() if t >= desde}
    return (d[max(d)], max(d)) if d else (None, None)

def cien(dec):
    """Deciles -> 100 grupos: Lorenz interpolada con una cúbica monótona (Fritsch-Carlson) y cola superior de Pareto."""
    d = np.array(dec, float); d = np.maximum.accumulate(d / d.sum())
    m = np.r_[d * 10]                      # ingreso medio relativo por decil
    x = np.arange(0.05, 1, 0.1); y = np.log(np.maximum(m, 1e-4))
    g = np.interp((np.arange(100) + .5) / 100, x, y)
    # extremos: prolonga la pendiente por abajo; Pareto en el último decil
    p = (np.arange(100) + .5) / 100
    g[:5] = y[0] + (p[:5] - .05) * (y[1] - y[0]) / .1
    v = np.exp(g)
    for _ in range(60):                    # ajusta para reproducir exactamente cada decil
        for k in range(10): v[k * 10:k * 10 + 10] *= m[k] / v[k * 10:k * 10 + 10].mean()
        s = np.convolve(np.r_[v[0], v, v[-1]], [.25, .5, .25], "valid"); s[90:] = v[90:]; v = s
    lo = v[89]; u = (np.arange(10) + .5) / 10; mejor = None
    for a in np.linspace(1.05, 8, 400):    # alfa de Pareto que reproduce la media del decil 10 desde el percentil 90
        w = lo * (1 - u) ** (-1 / a)
        if mejor is None or abs(w.mean() - m[9]) < mejor[0]: mejor = (abs(w.mean() - m[9]), w)
    v[90:] = mejor[1] * m[9] / mejor[1].mean()
    for k in range(9): v[k * 10:k * 10 + 10] *= m[k] / v[k * 10:k * 10 + 10].mean()
    v = np.maximum.accumulate(v)
    return v / v.mean()

def lognormal(gini):
    from statistics import NormalDist
    s = math.sqrt(2) * NormalDist().inv_cdf((gini + 1) / 2); p = (np.arange(1000) + .5) / 1000
    v = np.exp(s * np.array([NormalDist().inv_cdf(q) for q in p])).reshape(100, 10).mean(1)
    return v / v.mean()

def encuesta(iso):
    d = json.loads((CACHE / f"pip_{iso}_8.3.json").read_text())
    d = [x for x in d if x["reporting_level"] == "national" and x["decile1"] is not None]
    if iso == "HTI": d = [x for x in d if x["welfare_type"] == "consumption"]
    return max(d, key=lambda x: x["reporting_year"]) if d else None

def main():
    inv = json.loads((AQUI / "investigacion.json").read_text())
    V = {}
    for r in inv["paises"]: V.setdefault(r["field"], {}).setdefault(r["iso3"], r)
    # segunda lectura independiente de cada fuente: lo corregido manda, lo refutado se va (etl/verificacion.json)
    for bloque in json.loads((AQUI / "verificacion.json").read_text()):
        for x in bloque["v"]["verdicts"]:
            c, _, campo = x["ref"].partition(":")
            if campo not in V or c not in V[campo]: continue
            if x["verdict"] == "refuted": del V[campo][c]
            elif x["verdict"] == "corrected" and x.get("corrected_central") is not None:
                V[campo][c] = {**V[campo][c], "value": x["corrected_central"], "url": x.get("url") or V[campo][c]["url"], "note": "Corregido en verificación: " + x["reason"]}
    def iv(campo, iso, defecto=None, motivo="imputado"):
        r = V.get(campo, {}).get(iso)
        if r: return anota(iso, campo, r["value"], r["year"], r["url"], "investigado" if r["seen_in_source"] else "derivado", r["note"][:160])
        if defecto is not None: anota(iso, campo, defecto, "", motivo, "imputado")
        return defecto
    est = json.loads((DATOS / "estimaciones.json").read_text())
    W = {k: weo(k) for k in ("GGXWDG_NGDP", "GGR_NGDP", "GGXONLB_NGDP", "GGXCNL_NGDP", "PPPGDP", "NGDP", "NGDPD", "LP", "PCPIPCH", "PPPPC", "NGDP_RPCH")}
    proy = {}
    for ind in ("SP.POP.TOTL", "SP.POP.1564.TO", "SP.POP.65UP.TO", "SP.POP.0014.TO"):
        for x in json.loads((CACHE / f"proy_{ind}.json").read_text())[1]:
            if x["value"] is not None: proy.setdefault(ind, {}).setdefault(x["countryiso3code"], {})[int(x["date"])] = x["value"]
    usa_cpi = 1.0
    for t in range(2022, ANIO0 + 1): usa_cpi *= 1 + W["PCPIPCH"]["USA"][t] / 100
    ind = {k: wdi(k) for k in ("NE.GDI.FTOT.ZS", "NE.CON.PRVT.ZS", "NY.GDP.TOTL.RT.ZS", "EN.GHG.CO2.MT.CE.AR5", "PA.NUS.PRVT.PP", "SL.EMP.TOTL.SP.ZS", "SL.EMP.VULN.ZS",
        "SH.XPD.GHED.GD.ZS", "NV.IND.MANF.ZS", "GB.XPD.RSDV.GD.ZS", "EG.USE.ELEC.KH.PC", "EG.ELC.ACCS.ZS", "SH.H2O.BASW.ZS", "IT.NET.USER.ZS", "SI.POV.NAHC", "GOV_WGI_GE.EST", "SP.DYN.LE00.IN", "SN.ITK.MSFI.ZS", "SL.UEM.TOTL.ZS", "FP.CPI.TOTL", "NY.GDP.MKTP.KN", "NY.GDP.PCAP.PP.KD")}
    sal = {}
    for c in PAISES:
        g = GRUPO[c]; P = {"iso": c, "nombre": NOMBRES[c], "moneda": MONEDA[c], "grupo": g, "avisos": []}
        fW = "IMF WEO oct-2026 (SDMX)"
        f = lambda k, t=ANIO0: W[k].get(c, {}).get(t)
        for campo, k in (("ingresos", "GGR_NGDP"), ("primario", "GGXONLB_NGDP"), ("balance", "GGXCNL_NGDP"), ("deuda", "GGXWDG_NGDP")):
            t = ANIO0 if f(k) is not None else 2025; P[campo] = anota(c, campo + " %PIB", f(k, t), t, fW, "oficial" if P.get(campo) is None or t <= 2025 else "proyección")
        if c == "VEN":
            P["deuda"] = iv("debt_gdp", c); P["avisos"].append("Deuda: cerca de 206 % del PIB con terceros (242 % con lo que el Estado se debe a sí mismo), según el plan del Gobierno de nov-2026. En impago y sin reestructurar; el FMI no publica la cifra.")
        if P["primario"] is None: P["primario"] = anota(c, "primario %PIB", P["balance"] + (iv("interest_gdp", c) or 0), ANIO0, fW, "derivado", "balance + intereses")
        if c == "SGP": P["activos_netos"] = True; P["avisos"].append("Deuda bruta sin sentido económico: el Estado tiene activos netos (~85 % del PIB, FMI 2026). Pluto la ignora para el riesgo.")
        if c == "NOR": P["avisos"].append("Noruega debe y ahorra a la vez: Pluto suma los superávits nuevos contra la deuda bruta, así que una «deuda» negativa quiere decir activos. Su fondo petrolero actual entra solo por la renta que produce.")
        # senda primaria que el FMI supone hasta 2031 (promesas incluidas) y deuda que proyecta, para contrastar
        pb = [f("GGXONLB_NGDP", t) for t in range(ANIO0, 2032)]
        if None in pb: pb = [None if f("GGXCNL_NGDP", t) is None else f("GGXCNL_NGDP", t) + (P["primario"] - P["balance"]) for t in range(ANIO0, 2032)]
        P["senda_fmi"] = [P["primario"]] * 6 if None in pb else [round(x, 3) for x in pb]; P["ingresos_fmi"] = [f("GGR_NGDP", t) for t in range(ANIO0, 2032)]
        P["deuda_fmi"] = [f("GGXWDG_NGDP", t) for t in range(ANIO0, 2032)]; P["crec_fmi"] = [f("NGDP_RPCH", t) for t in range(ANIO0, 2032)]
        infl = [f("PCPIPCH", t) for t in range(ANIO0 + 1, 2032)]; infl = [x for x in infl if x is not None]
        P["inflacion5"] = float(np.mean(infl)) if infl else 30.0
        P["pib_usd"] = anota(c, "PIB USD", f("NGDPD") / 1e9, ANIO0, fW, "proyección")
        P["pib_lcu"] = anota(c, "PIB moneda local", f("NGDP"), ANIO0, fW, "proyección")
        P["pib_ppa_pc"] = anota(c, "PIB pc PPA (USD int. 2021)", f("PPPGDP") / f("LP") / usa_cpi, ANIO0, fW, "proyección", "deflactado con IPC EE. UU.")
        P["cons"] = anota(c, "consumo hogares %PIB", *ultimo(ind["NE.CON.PRVT.ZS"], c), "WDI NE.CON.PRVT.ZS") or anota(c, "consumo hogares %PIB", 65, "", "supuesto", "imputado")
        s = ind["NE.GDI.FTOT.ZS"].get(c, {}); s = [s[t] for t in sorted(s) if t >= 2018]
        P["inversion"] = anota(c, "inversión %PIB (media desde 2018)", float(np.mean(s)), "2018-25", "WDI NE.GDI.FTOT.ZS") if s else anota(c, "inversión %PIB", 15, "", "supuesto", "imputado")
        r = ind["NY.GDP.TOTL.RT.ZS"].get(c, {}); r = [r[t] for t in sorted(r)[-5:]]
        P["rentas"] = anota(c, "rentas naturales %PIB (media 5 a.)", float(np.mean(r)) if r else None, "", "WDI NY.GDP.TOTL.RT.ZS")
        P["co2"] = anota(c, "CO2 Mt", *ultimo(ind["EN.GHG.CO2.MT.CE.AR5"], c), "WDI EN.GHG.CO2.MT.CE.AR5 (EDGAR)")
        P["empleo"] = anota(c, "empleo/población 15+ %", *ultimo(ind["SL.EMP.TOTL.SP.ZS"], c), "WDI/OIT modelado")
        P["vulnerable"] = anota(c, "empleo vulnerable %", *ultimo(ind["SL.EMP.VULN.ZS"], c), "WDI/OIT modelado")
        P["salud"] = anota(c, "gasto público salud %PIB", *ultimo(ind["SH.XPD.GHED.GD.ZS"], c), "WDI/OMS") or 2.0
        ls = list(csv.DictReader(open(CACHE / f"ilo_{c}.csv")))
        ls = [x for x in ls if int(x["time"]) <= 2025]
        P["laboral"] = float(ls[0]["obs_value"]) if ls else 52.0
        anota(c, "participación laboral %PIB", P["laboral"], ls[0]["time"] if ls else "", "OIT SDG 10.4.1")
        if c == "VEN": P["laboral"] = 45.0; anota(c, "participación laboral %PIB", 45.0, "", "supuesto: la OIT publica 9,7 %, artefacto de la hiperinflación", "imputado")
        P["pension"] = iv("pension_spending_gdp", c, {"IDN": 1.0, "HTI": 0.5}.get(c), "supuesto: por debajo de la cota OIT de protección social total"); P["cobertura_pension"] = iv("pension_coverage", c)
        P["elast_pension"] = anota(c, "elasticidad pensión-dependencia", ELAST_PENS.get(c, 0.30), "", "OECD PAG 2025, cálculo propio; mediana si falta", "derivado")
        P["asistencia"] = iv("social_assistance_gdp", c, 1.0, "supuesto"); P["aipi"] = iv("aipi", c)
        P["iva"] = iv("vat_rate", c, iv("vat_rate_icms_legacy", c) or 0); P["cef"] = iv("vat_c_efficiency", c, CEF[g], "media del grupo, IMF DP 2025 / OECD CTT 2024")
        P["tributos"] = iv("tax_revenue_gdp", c); P["rend10"] = iv("sovereign_yield_10y", c); P["interes_bruto"] = iv("interest_gdp_gross", c); P["interes"] = iv("interest_gdp", c)
        P["etr_capital"] = iv("etr_capital", c, 0.28 if g == "avanzada" else 0.15, "Bachas et al.: 0,25-0,30 ricos; 0,14-0,19 en desarrollo")
        P["robots"] = iv("robot_density", c); P["difusion_ia"] = iv("ai_diffusion", c)
        P["inflacion"] = anota(c, "inflación de largo plazo % (WEO 2031)", W["PCPIPCH"][c].get(2031, 30.0 if c == "VEN" else None), 2031, fW, "proyección")
        # productividad esperada y capital
        tp = est["ptf_pais"].get(c); b = est["ptf_h24"]["coef"]
        if tp and tp["rel_usa"] is not None:
            P["g_ptf"] = float(b[0] + b[1] * tp["g_ptf_15"] + b[2] * tp["rel_usa"]); P["ky"] = tp["KY"]; P["g_ptf_pasado"] = tp["g_ptf_15"]
        else:
            rel = math.log(P["pib_ppa_pc"] / (f("PPPPC") and W["PPPPC"]["USA"][ANIO0] / usa_cpi))
            P["g_ptf"] = float(b[0] + b[2] * rel); P["ky"] = 2.7; P["avisos"].append("Sin serie completa de capital: productividad esperada según ingreso, sin historia propia.")
        anota(c, "PTF esperada %/año 2026-50", P["g_ptf"] * 100, "", "etl/estimar.py", "estimado"); anota(c, "capital/PIB", P["ky"], "", "inventario perpetuo WDI", "estimado")
        # demografía
        for k, i in (("pob", "SP.POP.TOTL"), ("p1564", "SP.POP.1564.TO"), ("p65", "SP.POP.65UP.TO"), ("p014", "SP.POP.0014.TO")):
            P[k] = [round(proy[i][c][t] / 1e6, 4) for t in range(ANIO0, FIN + 1)]
        anota(c, "demografía 2026-2050", "", "", "Banco Mundial, proyecciones de población (fuente 40)", "proyección")
        # distribución
        e = encuesta(c); ppa = ind["PA.NUS.PRVT.PP"].get(c, {}).get(2021); crec = ind["NY.GDP.PCAP.PP.KD"].get(c, {})
        def a2026(t0):  # ingreso real por persona desde el año de la encuesta hasta 2026
            return P["pib_ppa_pc"] / crec[t0] if t0 in crec else 1
        if c == "VEN":
            dec = [V[f"income_decile_{k}"][c]["value"] for k in range(1, 11)]
            k = (P["pib_ppa_pc"] / (f("NGDPD") / f("LP")))        # USD corrientes de mercado -> USD int. 2021
            P["media"] = float(np.mean(dec)) * 12 / 365 * k; P["dist"] = cien(dec); P["encuesta"] = "ENCOVI 2025 (UCAB)"
            P["avisos"].append("Distribución de ENCOVI 2025 convertida a PPA con el PIB del FMI: orden de magnitud, no precisión.")
        elif e is None:
            if c == "SGP": P["dist"] = lognormal(0.379); P["encuesta"] = "sintética: Gini 0,379 (SingStat 2025)"; med = 4160 * 12 / 365 / ppa / (ind["FP.CPI.TOTL"][c][2025] / ind["FP.CPI.TOTL"][c][2021]); P["media"] = med / float(np.median(P["dist"]))
            else:
                a = encuesta("AUS"); P["dist"] = cien([a[f"decile{k}"] for k in range(1, 11)]); P["encuesta"] = "sustituto: forma de Australia 2020"
                P["media"] = a["mean"] * P["pib_ppa_pc"] / crecA
            P["avisos"].append("El Banco Mundial no publica encuesta de ingresos para este país: distribución aproximada (" + P["encuesta"] + ").")
        else:
            P["dist"] = cien([e[f"decile{k}"] for k in range(1, 11)]); P["media"] = e["mean"] * a2026(e["reporting_year"])
            P["encuesta"] = f"{e['survey_acronym']} {e['reporting_year']} ({'ingreso' if e['welfare_type'] == 'income' else 'consumo'})"
            if c == "AUS": crecA = crec[e["reporting_year"]]
            # comprobación: pobreza del modelo frente a la oficial en las tres líneas
            P["chequeo"] = []
            for l in ("3", "4.2", "8.3"):
                o = next(x for x in json.loads((CACHE / f"pip_{c}_{l}.json").read_text()) if x["reporting_level"] == "national" and x["reporting_year"] == e["reporting_year"] and x["welfare_type"] == e["welfare_type"])
                y = P["dist"] * e["mean"]; n = np.interp(float(l), np.r_[0, y], np.r_[0, (np.arange(100) + 1) / 100]) if float(l) > y[0] else 0
                P["chequeo"].append([float(l), round(o["headcount"] * 100, 1), round(float(n) * 100, 1)])
            if ANIO0 - e["reporting_year"] > 5: P["avisos"].append(f"Encuesta de {e['reporting_year']}: la foto de ingresos es vieja; se actualizó solo con el PIB por persona.")
        anota(c, "media encuesta USD int. 2021/día, llevada a 2026", P["media"], ANIO0, "PIP " + P["encuesta"], "derivado")
        P["dist"] = [round(float(x), 5) for x in P["dist"]]
        # costo de 1 USD int./día por persona, en % del PIB y en moneda local
        if e is not None and c != "VEN" and ppa:
            cpi = e["cpi"] if e["ppp"] else ind["FP.CPI.TOTL"][c][e["reporting_year"]] / ind["FP.CPI.TOTL"][c][2021]
            for t in range(e["reporting_year"] + 1, ANIO0 + 1): cpi *= 1 + W["PCPIPCH"][c][t] / 100
            lcu = (e["ppp"] or ppa) * cpi
        elif ppa:
            cpi = 1
            for t in range(2022, ANIO0 + 1): cpi *= 1 + W["PCPIPCH"][c][t] / 100
            lcu = ppa * cpi
        else: lcu = P["pib_lcu"] / f("LP") / P["pib_ppa_pc"]
        P["lcu_dia"] = anota(c, "moneda local por USD int. 2021, 2026", lcu, ANIO0, "PIP ppp × IPC (PIP, WEO)", "derivado")
        P["costo_usd_dia"] = anota(c, "costo de 1 USD int./día para todos, %PIB", lcu * 365 * P["pob"][0] * 1e6 / P["pib_lcu"] * 100, ANIO0, "derivado", "derivado")
        ln = V.get("poverty_line_national_lcu_month", {}).get(c)
        P["linea_nacional"] = ({"lcu_mes": ln["value"], "anio": ln["year"], "nota": ln["note"][:200], "url": ln["url"], "tipo": "persona" if g != "avanzada" else "adulto solo"} if ln else None)
        # KPI reales
        K = {}
        for nom, k in (("manufactura", "NV.IND.MANF.ZS"), ("id", "GB.XPD.RSDV.GD.ZS"), ("kwh", "EG.USE.ELEC.KH.PC"), ("luz", "EG.ELC.ACCS.ZS"), ("agua", "SH.H2O.BASW.ZS"), ("internet", "IT.NET.USER.ZS"),
            ("pobreza_nacional", "SI.POV.NAHC"), ("gobierno", "GOV_WGI_GE.EST"), ("vida", "SP.DYN.LE00.IN"), ("hambre", "SN.ITK.MSFI.ZS"), ("desempleo", "SL.UEM.TOTL.ZS")):
            v, t = ultimo(ind[k], c); K[nom] = [None if v is None else round(v, 2), t]; anota(c, "KPI " + nom, v, t, "WDI " + k)
        P["kpi"] = K
        n_imp = sum(1 for x in linaje if x[0] == c and x[5] == "imputado")
        P["calidad"] = "D" if c in ("VEN", "HTI") else "C" if c in ("NGA", "SGP", "NZL") or n_imp > 3 else "B" if n_imp > 1 or (e and ANIO0 - e["reporting_year"] > 4) else "A"
        P["imputados"] = n_imp
        sal[c] = {k: (round(v, 6) if isinstance(v, float) and abs(v) < 1e6 else v) for k, v in P.items()}
    meta = {"generado": "2026-12-15", "anio0": ANIO0, "fin": FIN, "alfa": est["supuestos"]["alfa"], "delta": est["supuestos"]["delta"], "cpi_usa_2021_2026": usa_cpi,
        "sd_ptf": est["ptf_h24"]["desv_residual"], "r2_ptf": est["ptf_h24"]["r2"], "validacion": est["validacion_ptf"], "validacion_pib": est["validacion_pib"],
        "frontera": {k: est["frontera_fiscal"][k] for k in ("n", "q50", "q90", "puntos")}, "subida10": est["subida_10a"], "crec24": est["crecimiento_24a"]}
    (DATOS / "pluto_datos.js").write_text("/* Generado por etl/construir.py: no editar a mano. */\n(function(r){var D=" + json.dumps({"meta": meta, "paises": sal}, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module!=='undefined'&&module.exports)module.exports=D;else r.PLUTO_DATOS=D;})(typeof self!=='undefined'?self:this);\n", encoding="utf-8")
    with open(DATOS / "linaje.csv", "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.writer(fh); w.writerow(["iso3", "campo", "valor", "periodo", "fuente", "estado", "nota"]); w.writerows(linaje)
    print(f"{'':4}{'ingr':>6}{'prim':>6}{'deuda':>6}{'PPApc':>7}{'media':>7}{'$1/día':>7}{'gPTF':>6}{'LS':>5}  cal")
    for c, P in sal.items(): print(f"{c:4}{P['ingresos']:6.1f}{P['primario']:6.1f}{P['deuda']:6.0f}{P['pib_ppa_pc']:7.0f}{P['media']:7.1f}{P['costo_usd_dia']:7.2f}{P['g_ptf']*100:6.2f}{P['laboral']:5.0f}  {P['calidad']} {P['encuesta']} {P.get('chequeo')}")

if __name__ == "__main__":
    main()
