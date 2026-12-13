#!/usr/bin/env python3
"""Exporta o baralho do Tōryū (/workspace/japones/cards.json) para packs/japones/cards.json.
Uso: python3 tools/exportar-japones.py [caminho/do/cards.json]"""
import json, sys, pathlib
origem = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/workspace/japones/cards.json")
destino = pathlib.Path(__file__).resolve().parent.parent / "packs/japones/cards.json"
cards = json.loads(origem.read_text(encoding="utf-8"))
campos = ("id", "deck", "front", "kana", "romaji", "pt", "example")
saida = [{k: c[k] for k in campos if c.get(k)} for c in cards]
destino.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(saida)} cards -> {destino}")
