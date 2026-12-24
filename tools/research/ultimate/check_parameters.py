"""Check the Ultimate resolver and dictionary from the repo root, without fetching or writing data."""
import argparse
import json
from pathlib import Path

import parameters

REFERENCE = Path("data/reference/ultimate-13.0.1")
LABELS = REFERENCE / "ParamLabels.csv"
CATALOG = Path("docs/research/ultimate-20261214/parameters")


def checked(path, expected):
    data = path.read_bytes()
    if parameters.digest(data) != expected:
        raise ValueError(f"Unexpected reference digest for {path}")


def verify(compare=None):
    checked(LABELS, parameters.PIN)
    checked(CATALOG / "ParamLabels.LICENSE", "6061344f3068dd839e70978d2c3bb75cd6999f189f6c2f6caae52e6de93b6f6c")
    checked(parameters.RESOLVER, "6f43068021d358a090d0cdb4f4299e4bfb0ee88a9865effe7041dc92e8eff378")
    print("Verified the special resolver, parameter labels and dictionary notice.")
    if compare is None:
        return
    record, rows = parameters.extract(compare, LABELS)
    metadata = (json.dumps(record, ensure_ascii=False, indent=2) + "\n").encode()
    index = "".join(parameters.stable(r) + "\n" for r in rows).encode()
    if (parameters.digest(metadata) != "6990e3183530098d8b67809bbd1a009c54c054e1ba4bba327f9e8cb8aac09074"
            or parameters.digest(index) != "efbf2b713ccde4f7e23dc32c2e0da87d6d2e6034958c62b7ae14548994fad5c1"):
        raise ValueError("Workbook disagrees with recorded sheet or parameter data")
    print(f"Reproduced {len(record['sheets'])} sheet signatures and {len(rows)} indexed records.")
    print("Workbook SHA-256", parameters.digest(compare.read_bytes()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", type=Path, help="Check a separately obtained workbook in memory")
    verify(parser.parse_args().compare)
