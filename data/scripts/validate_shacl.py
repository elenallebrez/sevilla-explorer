from pathlib import Path
import sys

from pyshacl import validate
from rdflib import Graph


ROOT = Path(__file__).resolve().parents[1]
TTL_PATH = ROOT / "turismoSevilla_final.ttl"


def main() -> int:
    graph = Graph().parse(TTL_PATH, format="turtle")
    conforms, _, report_text = validate(
        graph,
        shacl_graph=graph,
        inference="rdfs",
        abort_on_first=False,
    )

    print(report_text)
    return 0 if conforms else 1


if __name__ == "__main__":
    sys.exit(main())
