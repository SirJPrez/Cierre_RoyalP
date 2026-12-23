#!/usr/bin/env python3
"""Build catalog.js from the July 2026 public price list and the closing list."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LISTA = ROOT / "data" / "lista_precios_jul_2026.txt"
OUT = ROOT / "catalog.js"

# Right-hand spare-part column. Names reconstructed from wrapped PDF text.
# Codes and precio total are taken from the extract; names only join the printed fragments.
RIGHT_COLUMN = [
    ("RP4658", "MANGO LATERAL PAELLERA 20CTS RP", 149000),
    ("RP4425", 'MANGO LATERAL SARTÉN 10" 6 Y 8 CTS 5 CAPAS', 149000),
    ("RP4463", 'MANGO P/SARTÉN GOURMET DE 10"/24CM', 279000),
    ("RP4464", 'MANGO P/SARTÉN GOURMET DE 12"/30CM', 279000),
    ("RP4462", 'MANGO P/SARTÉN GOURMET DE 8"/20CM', 259000),
    ("RP4904", 'MANGO RP DE OLLA 3QT Y SARTÉN 8"', 229000),
    ("RP4906", 'MANGO RP DE SARTÉN 10,5"/26CM', 229000),
    ("RP4910", 'MANGO RP PARA SARTÉN GOURMET DE 10"', 229000),
    ("RP4909", 'MANGO RP PARA SARTÉN GOURMET DE 8"', 229000),
    ("RP4672", 'MANGO PLANCHA SENCILLA 11"/25CM RP', 279000),
    ("RP3610", "MOTOR (BASE) MAXTRACTOR/RP JUICER", 799000),
    ("RP1271", "OLLA A PRESIÓN 4 JUNTAS TÓRICAS", 49000),
    ("RP0003", "PERILLA TAPA VIDRIO EASY RELEASE", 139000),
    ("RP3617", "PIEZA PARA LIMPIAR MAXT/RPJUICER", 139000),
    ("RP3605", "PRESIONADOR DEL MAXTRACTOR", 99000),
    ("RP3414", "JARRA DE TRITAN PB MAX", 49000),
    ("RP3607", "RECIPIENTE PULPA SIN MANIJA MAX/RPJUICER", 159000),
    ("RP3606", "RECIPIENTE JUGO CON MANIJA MAXT/RPJUICER", 159000),
    ("RP2288", "RP CUBIERTA INDICADOR OLLA PRESIÓN", 69000),
    ("RP1259", "RP EXPERTEA MANIJA Y BASE", 1199000),
    ("RP3629", "RP EXTRACTOR JUGOS ULTRASQUEEZER", 1659000),
    ("RP2286", "RP MANGO NUEVA OLLA DE PRESIÓN", 119000),
    ("RP3338", "RP POWER BLENDER BASE PAD SILICONA", 69000),
    ("RP3336", "RP POWER BLENDER GASKET TAPA", 69000),
    ("RP3335", "RP POWER BLENDER TAPA TJ", 119000),
    ("RP3334", "RP POWER BLENDER TAPÓN DE TAPA TJ", 49000),
    ("RP1258", "RP TAPA EXPERTEA", 49000),
    ("RP1263", "RP TAZA INFUSORA EXPERTEA", 99000),
    ("RP1257", "RP VÁLVULA PARA EXPERTEA", 99000),
    ("RP3611", "TAPA INTELIGENTE DEL MAXTRACTOR", 99000),
    ("RP3636", "TAPA INTELIGENTE P/EXTRACTOR JUGOS RP", 149000),
    ("RP0022", "TAPA RETENCIÓN PARA OLLA A PRESIÓN", 69000),
    ("RP3609", "TAPÓN DE SILICONA DEL MAXTRACTOR", 19000),
    ("RP3632", "TAZÓN DEL EXTRACTOR DE JUGOS RP", 675000),
    ("RP3604", "TAZÓN DEL MAXTRACTOR", 359000),
    ("RP3600", "TOLVA DEL MAXTRACTOR", 249000),
    ("RP3628", "TOLVA ENSAMBLADA P/EXTRACTOR DE JUGOS RP", 899000),
    ("RP3601", "ULTRA SQUEEZER DEL MAXTRACTOR", 1049000),
    ("RP3603", "UNIDAD GIRATORIA DEL MAXTRACTOR", 119000),
    ("RP3631", "UNIDAD GIRATORIA P/EXTRACTOR JUGOS RP", 199000),
    ("RP3633", "UTENSILIO P/PRESIONAR EXTRACTOR JUGOS RP", 99000),
    ("RP4410", "VÁLVULA COMPLETA PARA 5 Y 9 CAPAS", 99000),
    ("RP4458", "VÁLVULA COMPLETA COLOR NEGRO RP", 89000),
    ("RP0021", "VÁLVULA DE OLLA A PRESIÓN", 99000),
]

SYSTEM_NOTES = {
    "CO4606": "Entrada",
    "CO4626": "Clásico equilibrado",
    "CO4636": "Muy completo",
    "CO4646": "Familiar",
    "CO4656": "SET ESTRELLA",
}

SYSTEM_NAMES = {
    "CO4606": "SC ESENCIAL 5PZ C/RECET & RSHINE",
    "CO4616": "SC COMPLEMENT 5PZ C/RECET&RSHINE",
    "CO4626": "SC CLASICO 7PZ C/RECET & RSHINE",
    "CO4636": "SC ESPECIAL 8PZ C/RECET & RSHINE",
    "CO4646": "SC FAMILIAR 10PZ C/RECET & RSHINE",
    "CO4656": "SC PROFESIONAL 15PZ C/RECET&RSHINE",
}

COMBOS = [
    {
        "id": "COMBO-01",
        "code": "COMBO",
        "name": 'Paellera 10" + Plancha Sencilla',
        "price": 5249000,
        "note": "Asados + paella",
        "parts": ["CO4780", "CO9687"],
    },
    {
        "id": "COMBO-02",
        "code": "COMBO",
        "name": 'Paellera 10" + Plancha Doble',
        "price": 6194000,
        "note": "Familias que asan",
        "parts": ["CO4780", "CO9685"],
    },
    {
        "id": "COMBO-03",
        "code": "COMBO",
        "name": 'Paellera 10" + Parrilla Redonda 12"',
        "price": 5774000,
        "note": "Parrilla + paella",
        "parts": ["CO4780", "CO9686"],
    },
    {
        "id": "COMBO-04",
        "code": "COMBO",
        "name": 'Paellera 10" + Sartén Gourmet 8"',
        "price": 5774000,
        "note": "Versátil",
        "parts": ["CO4780", "CO4745"],
    },
    {
        "id": "COMBO-05",
        "code": "COMBO",
        "name": 'Paellera 10" + Sartén Gourmet 10"',
        "price": 6404000,
        "note": "Upsell sartén",
        "parts": ["CO4780", "CO4750"],
    },
    {
        "id": "COMBO-06",
        "code": "COMBO",
        "name": 'Paellera 10" + Olla 4 cuartos c/tapa',
        "price": 6304000,
        "note": "Olla + paellera",
        "parts": ["CO4780", "CO4715"],
    },
    {
        "id": "COMBO-07",
        "code": "COMBO",
        "name": 'Paellera 10" + Olla 6 cuartos s/tapa',
        "price": 6194000,
        "note": "Capacidad media",
        "parts": ["CO4780", "CO4720"],
    },
    {
        "id": "COMBO-08",
        "code": "COMBO",
        "name": 'Paellera 10" + Olla 8 cuartos c/tapa',
        "price": 7244000,
        "note": "Familias grandes",
        "parts": ["CO4780", "CO4725"],
    },
]


def parse_money(value: str) -> int:
    return int(value.replace("$", "").replace(".", "").replace(" ", ""))


def clean_name(name: str) -> str:
    return re.sub(r"\s+", " ", name).strip()


def categorize(code: str, name: str, ctg: str) -> str:
    n = name.upper()
    if code.startswith("CO46") and "SC " in n:
        return "Sistemas de Cocina"
    if code in {"CO1451", "CO1455", "PR6100"} or "PRESION" in n or "PRESIÓN" in n:
        if code.startswith("RP") or code.startswith("SP") or code.startswith("LT"):
            return "Repuestos"
        return "Ollas a Presión"
    if code in {
        "CO4705", "CO4710", "CO4715", "CO4720", "CO4725", "CO4730", "CO4735",
        "CO9660", "CO9675", "CO9680", "CO9777", "CO9778", "CO9780",
    }:
        return "Ollas y sartenes"
    if code.startswith("CO48") or n.startswith("TAPA"):
        return "Tapas"
    if "COLADOR" in n and not code.startswith("RP36"):
        return "Coladores"
    if code in {"CO4840", "CO4780", "CO0101", "CO4911", "PR2124", "CO6589"}:
        return "Especiales"
    if code in {"CO9740", "CO9736", "CO9738", "CO9739", "SP0098", "CO9779"}:
        return "Easy Release"
    if code in {"CO4650", "CO4745", "CO4750"}:
        return "Sartenes Gourmet"
    if code in {"CO9685", "CO9686", "CO9687"}:
        return "Planchas y Parrillas"
    if code.startswith("CU") or code in {"PR1841", "SP0296", "SP0297"}:
        return "Cuchillería"
    if code.startswith("WF") or code in {"PR2012", "PR2013", "PR2014", "RP6196", "RP0160"}:
        return "Purificación"
    if code in {"JU0038", "PR1460", "PR1459", "PR2614"} or "EXTRACTOR" in n or "MAXTRACT" in n:
        if code.startswith("RP"):
            return "Repuestos"
        return "Jugos y extractores"
    if code.startswith("ES") or code.startswith("PE") or "BLENDER" in n or "LICUADORA" in n:
        if code.startswith("RP") or code.startswith("LT"):
            return "Repuestos" if code.startswith("RP") else "Recetarios y literatura"
        return "Licuadoras"
    if code in {"CO0902", "CO2106", "PR2129", "PR2128", "SP0135", "PR2134", "RP8003", "RP8004", "LT5260"}:
        return "Café"
    if code.startswith("SP18") or code == "SP2551":
        return "Precision Series"
    if code.startswith("LT") or code in {"LT0006", "SP5059"}:
        return "Recetarios y literatura"
    if code.startswith("RP") or code.startswith("SP") or ctg == "MISC":
        return "Repuestos"
    if ctg == "PREM":
        return "Complementos"
    return "Complementos"


def parse_standard(text: str) -> list[dict]:
    pattern = re.compile(
        r"^(MRCH|PREM|MISC)\s+([A-Z]{2}\d{4})\s+(.+?)\s+"
        r"(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)"
    )
    products = []
    seen_rp4802 = False
    rp5405_n = 0
    for line_no, line in enumerate(text.splitlines(), 1):
        match = pattern.match(line.strip())
        if not match:
            continue
        ctg, code, name, _compra, _iva, total = match.groups()
        price = parse_money(total)
        name = SYSTEM_NAMES.get(code, clean_name(name))
        item_id = code
        note = SYSTEM_NOTES.get(code, "")
        if code == "RP5405":
            rp5405_n += 1
            item_id = f"RP5405-{rp5405_n}"
            note = (
                "En la lista aparece dos veces con precios distintos: $99.000 y $279.000."
            )
        if code == "RP4802":
            if seen_rp4802:
                continue
            seen_rp4802 = True
        products.append(
            {
                "id": item_id,
                "code": code,
                "name": name,
                "price": price,
                "ctg": ctg,
                "cat": categorize(code, name, ctg),
                "note": note,
                "kind": "sistema" if code in SYSTEM_NOTES or code == "CO4616" else "producto",
            }
        )
    return products


def main() -> None:
    text = LISTA.read_text()
    products = parse_standard(text)
    existing = {p["code"] for p in products}

    for code, name, price in RIGHT_COLUMN:
        if code in existing:
            continue
        products.append(
            {
                "id": code,
                "code": code,
                "name": name,
                "price": price,
                "ctg": "MISC",
                "cat": "Repuestos",
                "note": "",
                "kind": "producto",
            }
        )
        existing.add(code)

    systems = [p for p in products if p["kind"] == "sistema"]
    others = [p for p in products if p["kind"] != "sistema"]

    combos = []
    price_by_code = {p["code"]: p["price"] for p in products}
    for combo in COMBOS:
        expected = sum(price_by_code[part] for part in combo["parts"])
        if expected != combo["price"]:
            raise SystemExit(
                f"Combo {combo['name']} price {combo['price']} != parts {expected}"
            )
        combos.append(
            {
                "id": combo["id"],
                "code": combo["code"],
                "name": combo["name"],
                "price": combo["price"],
                "ctg": "COMBO",
                "cat": "Combos",
                "note": combo["note"],
                "kind": "combo",
                "parts": combo["parts"],
            }
        )

    catalog = systems + combos + others
    payload = {
        "source": "Lista de Precios Royal Prestige Jul 2026 · Territorio Arangos · Colombia",
        "closingSource": "Lista de precios de cierre · Sistemas de Cocina y combos Paellera 10\"",
        "products": catalog,
    }
    OUT.write_text(
        "window.RP_CATALOG = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    codes = [p["code"] for p in catalog if p["kind"] != "combo"]
    print("systems", len(systems))
    print("combos", len(combos))
    print("products", len(others))
    print("catalog rows", len(catalog))
    print("unique product codes", len(set(codes)))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
