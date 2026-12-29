import argparse
import csv
import json
from pathlib import Path
import uuid


DEFAULT_INPUT = Path(
    r"C:\Users\bryce\AppData\Roaming\Code\User\globalStorage"
    r"\buenon.scratchpads\scratchpads\__globalScratchpads__\scratch.json"
)
DEFAULT_OUTPUT = Path(__file__).resolve().with_name("scratch.csv")


def main():
    parser = argparse.ArgumentParser(
        description="Convert feat JSON into a CSV for the feats database table."
    )
    parser.add_argument(
        "input",
        nargs="?",
        type=Path,
        default=DEFAULT_INPUT,
        help="Path to the feat JSON file.",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
        help="Path for the generated CSV.",
    )
    args = parser.parse_args()

    with args.input.open("r", encoding="utf-8") as file:
        feats = json.load(file)

    if not isinstance(feats, list):
        raise ValueError("Expected the JSON root to be a list of feats.")

    fieldnames = ["id", "name", "prerequisite", "text", "attributes", "source"]

    with args.output.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fieldnames)
        writer.writeheader()

        for feat in feats:
            if not isinstance(feat, dict):
                raise ValueError("Every feat entry must be a JSON object.")

            missing = [
                field
                for field in ("name", "text", "attributesIncreased", "contentSourceEnum")
                if field not in feat
            ]
            if missing:
                raise ValueError(
                    f"Feat is missing required field(s): {', '.join(missing)}"
                )

            writer.writerow(
                {
                    "id": uuid.uuid4(),
                    "name": feat["name"],
                    "prerequisite": feat.get("prerequisite") or "",
                    "text": feat["text"] or "",
                    "attributes": ", ".join(feat["attributesIncreased"]) if feat["attributesIncreased"] else "",
                    "source": feat["contentSourceEnum"],
                }
            )

    print(f"Wrote {len(feats)} feats to {args.output}")


if __name__ == "__main__":
    main()
