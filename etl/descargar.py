#!/usr/bin/env python3
"""Pluto · paso 1: descarga datos oficiales y los guarda crudos en etl/cache/.
Solo biblioteca estándar. Uso: python3 etl/descargar.py [--refrescar]"""
import json, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CACHE = Path(__file__).parent / "cache"
CACHE.mkdir(exist_ok=True)
REFRESCAR = "--refrescar" in sys.argv
PAISES = "COL IND CHN VEN HTI NGA IDN BRA BGD USA AUS DEU FRA ESP NOR FIN SWE GBR CHE JPN KOR SGP CAN NZL".split()

# Indicadores del WDI. (mundo=True -> todos los países: se usan para estimar, no solo para mostrar)
WDI = {
    "NY.GDP.MKTP.KN": True, "NE.GDI.FTOT.ZS": True, "NE.GDI.FTOT.KN": True, "SP.POP.TOTL": True, "SP.POP.1564.TO": True,
    "NY.GDP.PCAP.PP.KD": True, "NY.GDP.PCAP.KD": True,
    "SL.EMP.TOTL.SP.ZS": False, "SL.UEM.TOTL.ZS": False, "SL.EMP.VULN.ZS": False, "NE.CON.PRVT.ZS": False,
    "NY.GDP.TOTL.RT.ZS": True, "EN.GHG.CO2.MT.CE.AR5": False, "NV.IND.MANF.ZS": False, "SH.XPD.GHED.GD.ZS": False,
    "FM.LBL.BMNY.GD.ZS": False, "GB.XPD.RSDV.GD.ZS": False, "EG.USE.ELEC.KH.PC": False, "EG.ELC.ACCS.ZS": False,
    "SH.H2O.BASW.ZS": False, "IT.NET.USER.ZS": False, "SI.POV.NAHC": False, "GOV_WGI_GE.EST": False,
    "SP.DYN.LE00.IN": False, "SN.ITK.MSFI.ZS": False, "NY.GDP.MKTP.PP.CD": False, "GC.TAX.TOTL.GD.ZS": False, "PA.NUS.PRVT.PP": False, "FP.CPI.TOTL": False,
}
PROYECCION = ["SP.POP.TOTL", "SP.POP.1564.TO", "SP.POP.65UP.TO", "SP.POP.0014.TO"]
WEO = ["GGXWDG_NGDP", "GGR_NGDP", "GGXONLB_NGDP", "GGXCNL_NGDP", "NGDP_RPCH", "PPPGDP", "NGDP", "NGDPD", "LP", "PCPIPCH", "PPPPC", "PPPEX"]

def bajar(nombre, url):
    destino = CACHE / nombre
    if destino.exists() and not REFRESCAR:
        return destino.read_text(encoding="utf-8")
    for intento in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "pluto-etl/1.0"}), timeout=40) as r:
                texto = r.read().decode("utf-8")
            destino.write_text(texto, encoding="utf-8")
            return texto
        except urllib.error.HTTPError as e:
            if e.code == 404:  # la fuente no tiene ese país (p. ej. Singapur en PIP): se registra vacío
                destino.write_text("[]", encoding="utf-8"); return "[]"
            error = e; time.sleep(2 ** intento)
        except Exception as e:  # red: reintentar con espera, fallar en voz alta al final
            error = e
            time.sleep(2 ** intento)
    raise RuntimeError(f"No se pudo bajar {url}: {error}")

def wdi(ind, mundo):
    c = "all" if mundo else ";".join(PAISES)
    u = f"https://api.worldbank.org/v2/country/{c}/indicator/{ind}?format=json&per_page=20000&date=1960:2025"
    d = json.loads(bajar(f"wdi_{ind}.json", u))
    if len(d) < 2 or not d[1]:
        print(f"  ! {ind}: sin datos -> {str(d)[:140]}"); (CACHE / f"wdi_{ind}.json").unlink(); return
    assert d[0]["pages"] == 1, f"{ind}: respuesta paginada, faltan filas"
    print(f"  {ind}: {sum(x['value'] is not None for x in d[1])} obs.")

def proy(ind):
    u = f"https://api.worldbank.org/v2/country/{';'.join(PAISES)}/indicator/{ind}?source=40&format=json&per_page=20000&date=1990:2100"
    d = json.loads(bajar(f"proy_{ind}.json", u)); assert d[0]["pages"] == 1
    print(f"  proyección {ind}: {len(d[1])} filas hasta {max(x['date'] for x in d[1])}")

def weo(ind):
    t = bajar(f"weo_{ind}.xml", f"https://api.imf.org/external/sdmx/2.1/data/IMF.RES,WEO/.{ind}.A?startPeriod=1990&endPeriod=2031")
    print(f"  WEO {ind}: {len(re.findall('<Series ', t))} series")

def pip(iso):
    for linea in ("3", "4.2", "8.3"):
        bajar(f"pip_{iso}_{linea}.json", f"https://api.worldbank.org/pip/v1/pip?country={iso}&year=all&povline={linea}&format=json")

def main():
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda kv: wdi(*kv), WDI.items())); list(ex.map(proy, PROYECCION))
        list(ex.map(weo, WEO)); list(ex.map(pip, PAISES))
    for c in PAISES:
        bajar(f"ilo_{c}.csv", f"https://rplumber.ilo.org/data/indicator/?id=SDG_1041_NOC_RT_A&ref_area={c}&format=.csv&timefrom=2004")
    print("Descarga completa en", CACHE)

if __name__ == "__main__":
    main()
