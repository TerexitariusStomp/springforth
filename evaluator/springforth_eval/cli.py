from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from .api import evaluate
from .canonical import canonical_text


def read_json(path: str) -> Any:
    if path == "-":
        return json.load(sys.stdin)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="springforth-eval")
    parser.add_argument("job", help="allocate|counterfactuals|allocation-sensitivity|partial-ranking|comparison-analysis|graded-logratio|vector-score|forecast-score|health")
    parser.add_argument("input", nargs="?", default="-", help="JSON input path, or - for stdin")
    parser.add_argument("--pretty", action="store_true", help="pretty-print JSON instead of RFC8785 canonical bytes")
    args = parser.parse_args(argv)
    payload = read_json(args.input)
    result = evaluate(args.job, payload)
    if args.pretty:
        print(json.dumps(result, indent=2, sort_keys=True))
    else:
        sys.stdout.write(canonical_text(result))
        sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
