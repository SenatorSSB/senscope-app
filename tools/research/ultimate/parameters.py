"""Read the preserved Excel export. Neither execute formulas nor modify the source."""
import csv
import hashlib
import json
from pathlib import Path
import re
import sys
from decimal import Decimal
import xml.etree.ElementTree as ET
from zipfile import ZipFile
from collections import Counter

sys.path.insert(0, "tools/dataset-compiler")
from dataset_compiler.workbook_legends import (
    _cell_value, _read_shared_strings, _sheet_path_for_name, _split_cell_ref,
    _read_style_fill_ids, _read_fill_rgbs,
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def stable(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def workbook(path):
    with ZipFile(path) as z:
        strings = _read_shared_strings(z)
        for sheet in ET.fromstring(z.read("xl/workbook.xml")).findall(".//{*}sheet"):
            name = sheet.get("name")
            root = ET.fromstring(z.read(_sheet_path_for_name(z, name)))
            data = {}
            for c in root.findall(".//{*}c"):
                value = _cell_value(c, strings)
                formula = c.findtext("{*}f")
                if value is None and formula is None:
                    continue
                if value is not None and c.get("t", "n") == "n":
                    value = float(value)
                    if value.is_integer():
                        value = int(value)
                if c.get("r") in data:
                    raise ValueError("Duplicate cell")
                data[c.get("r")] = [value, formula, c.get("t", "n")]
            yield name, data


TERMS = """stick flick threshold angle direction sensitivity neutral command escape guard
shield attack special throw item jump fall pass cliff wall passive stand damage hit_stop hitstop hitlag
input turn walk run squat dive dash pickup pick_up tap dodge ladder capture clatter
recovery roll tech sdi asdi delay launch ledge deadzone buffer knockback speed_up
crouch crawl drop trip zip jump_squat landing brake smash swing rebound
precede cont_value reaction_correct vect drift tilt charge appeal""".split()
PIN = "c8a52f312ef9d43b329922e8d2e9fe0b8195192a686ee3e0396a6d18d18611c7"
SHEETS = ["fighter_param (13.0.1)", "battle_object", "common", "fighter_param_motion (13.0.1)",
          "item", "etc", "sound", "item_common"]
RESOLVER = Path("data/compiled/ssbu-13.0.1-gc-left-stick/semantic_resolvers/special_action_selection.v0.json")


def classification(sheet, name, terms, established):
    if sheet in ("battle_object", "common") and name in established:
        return "existing_special_resolver_input"
    if sheet == "sound" or (name and re.search("camera|rumble|_se_|voice|_effect_", name)):
        return "irrelevant_presentation"
    if not name:
        return "additional_source_required"
    if name in ("escape_stick_y", "escape_fb_stick_x"):
        return "existing_numeric_filter_only"
    if re.search("flick|frame|life|time|precede|_count|interval|delay.*mul|repeat", name):
        return "state_or_timing"
    if name in ("escape_air_slide_stick", "hit_stop_delay_stick", "special_command_neutral_threshold",
                "stand_stick_y", "stand_fb_stick_x", "passive_fb_cont_value", "max_angle", "min_angle"):
        return "game_test_required"
    if re.search("stick|cont_value", name):
        return "candidate_coordinate_eligibility"
    if terms or sheet.startswith("fighter_") or sheet.startswith("item"):
        return "additional_source_required"
    return "no_direct_input_signal"


def extract(path, labels):
    # A label dictionary is a separate, newer naming hypothesis. Never repair original names.
    if digest(labels.read_bytes()) != PIN:
        raise ValueError("unapproved label dictionary")
    with labels.open(encoding="utf-8", newline="") as f:
        names = dict(csv.reader(f))
    expected = json.loads(RESOLVER.read_text())["source_refs"][0]["values"]
    facts = {}
    sheets = {}
    catalog = []
    for sheet, cells in workbook(path):
        def val(key):
            return cells.get(key, [None])[0]

        def record(key, h_cell, n_cell, d_cells, values):
            original = val(n_cell)
            h = val(h_cell)
            other = names.get(h)
            name = original or other
            context = "_".join(str(val(c) or "") for c in [n_cell, *d_cells])
            normalized = re.sub(r"\W+", "_", f"{context}_{other or ''}".lower())
            terms = [t for t in TERMS if t in normalized]
            kind = classification(sheet, name, terms, expected)
            entry = dict(sheet=sheet, key=key, hash40=h, workbook_name=original,
                         dictionary_name=other, terms=terms, classification=kind,
                         data_sha256=digest(stable(values).encode()))
            if isinstance(values, str) and re.fullmatch("0x[0-9A-Fa-f]+", values):
                entry["hex_unsigned"] = int(values, 16)
            if d_cells:
                entry["annotations"] = [c for c in d_cells if val(c) is not None]
            if isinstance(values, dict):
                # Full field screen, retaining only pertinent numerical facts across entities.
                numeric = {a: v for a, v in values.items() if isinstance(v, (int, float))}
                entry["populated"] = len(values)
                if numeric:
                    entry["numeric_range"] = [min(numeric.values()), max(numeric.values())]
                if name == "trait_original":
                    entry["examples"] = {k: values[k] for k in ("BH3","BH5","BH43","BH52")}
                if name and re.search(r"crawl|squat|jump|attach_wall|stick|flick|escape_air_slide|walk_(slow|middle|fast)|jump_speed_x|dive_speed|throw_speed_mul|throw_item_speed|pickup_range|lr_dir|wall_jump|wall_attach|jump_squat|jump_pre|trait_original", name):
                    entry["measurements"] = {k:v for k, v in values.items() if isinstance(v, (int,float))
                                             or re.fullmatch(r"-?(?:0x[\da-fA-F]+|\d+\.?\d*)", str(v))}
            elif kind in ("existing_special_resolver_input", "existing_numeric_filter_only",
                          "candidate_coordinate_eligibility", "game_test_required") or (
                              terms and kind != "irrelevant_presentation") or not original or (
                               sheet == "item" and 19 <= key <= 122) or (
                               sheet == "common" and 133 <= key <= 143):
                if isinstance(values, (float, int)) or values is None or re.fullmatch(
                        r"-?(?:0x[\da-fA-F]+|\d+\.?\d*)", str(values)):
                    entry["value"] = values
            if kind == "existing_special_resolver_input":
                if original in facts or Decimal(str(values)) != Decimal(str(expected[original])):
                    raise ValueError(f"{sheet} {key} {original} differs from stored resolver")
                facts[original] = [sheet, "B" + str(key), values, h, expected[original]]
            catalog.append(entry)

        meta = dict(populated=len(cells), typed_cells_sha256=digest(stable(cells).encode()))
        sheets[sheet] = meta
        if sheet.startswith("fighter") or sheet == "item_common":
            item = sheet == "item_common"
            begin = 2 if item else 4
            last = max(_split_cell_ref(k)[1] for k in cells)
            meta["entities_by_row"] = [val(f"B{i}") for i in range(begin, last+1)]
            meta["first_row"] = begin
            for key in sorted({re.sub(r"\d+$", "", k) for k in cells} - {"A", "B"},
                              key=lambda col: _split_cell_ref(col + "1")[0]):
                col = {key + str(i): val(key + str(i)) for i in range(begin, last+1)
                       if val(key + str(i)) is not None}
                record(key, None if item else key+"1", key+("1" if item else "2"),
                       [] if item else [key+"3"], col)
        else:
            for i in range(2, max(_split_cell_ref(k)[1] for k in cells)+1):
                if any(val(c+str(i)) is not None for c in "ABCDE"):
                    record(i, f"A{i}", f"C{i}", [f"D{i}", f"E{i}"], val(f"B{i}"))
    if list(sheets) != SHEETS or facts.keys() != expected.keys() or len(facts) != 5:
        raise ValueError("Sheet or special parameter identity mismatch")
    return dict(sheets=sheets, resolver_match=facts, resolver_sha256=digest(RESOLVER.read_bytes()),
                terms=TERMS, dictionary_sha256=PIN, records=len(catalog),
                classifications=dict(Counter(r["classification"] for r in catalog)),
                new_dictionary_matches=sum(1 for r in catalog if not r["workbook_name"] and r["dictionary_name"]),
                conflicting_labels=sum(1 for r in catalog if r["workbook_name"] and r["dictionary_name"]
                                       and r["workbook_name"] != r["dictionary_name"])), catalog


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("parameters.py <workbook.xlsx> <ParamLabels.csv> <new directory>")
    file, dictionary, dest = map(Path, sys.argv[1:])
    metadata, rows = extract(file, dictionary)
    dest.mkdir(parents=True, exist_ok=False)
    (dest/"parameters.jsonl").write_text("".join(stable(r)+"\n" for r in rows))
    (dest/"provenance.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+"\n")
    print("Excel export SHA-256", digest(file.read_bytes()), metadata["records"], "indexed")
    print(metadata["resolver_match"])
