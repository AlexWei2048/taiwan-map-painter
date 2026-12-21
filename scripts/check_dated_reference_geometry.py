"""Compare simplified SVG surfaces only. Ratios are not cadastral precision."""
import collections
import json
from pathlib import Path
import re
import shapely as shp

assets = Path(__file__).resolve().parents[1] / "assets"


def surface(path):
    result = shp.Polygon()
    for ring in path.split("M")[1:]:
        values = list(map(float, re.findall(r"-?[0-9.]+", ring)))
        assert len(values) % 2 == 0
        if len(values) >= 6:
            face = shp.Polygon(zip(values[::2], values[1::2]))
            if not face.is_valid:
                face = face.buffer(0)
            result = result.symmetric_difference(face)
    assert result.area > 0 and result.is_valid
    return result


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def audit():
    current = collections.defaultdict(list)
    for i in range(1, 6):
        for f in load(assets / f"map-villages-current-{i}.json"):
            current[f["county"]].append(f)
    summary = {}
    for path in sorted((assets / "local-boundary-references").glob("*.json")):
        ref = load(path)
        year, code = ref["year"], ref["code"]
        counts = summary.setdefault(year, dict(counties=0, villages=0, towns=0, districts=0, minimum=1.0))
        source = current[ref["county"]] if year == 2026 else load(
            assets / "village-history" / ref["date"] / (code + ".json"))
        polygons = {f["id"]: surface(f["d"]) for f in source}
        assert len(polygons) == len(source)
        counts["counties"] += 1
        counts["villages"] += len(source)
        for kind in ("towns", "districts"):
            covered = set()
            for key, row in ref[kind].items():
                area = surface(row["d"])
                members = [polygons[i] for i in row["memberIds"]]
                assert not covered.intersection(row["memberIds"])
                covered.update(row["memberIds"])
                ratio = min(g.intersection(area).area / g.area for g in members)
                counts["minimum"] = min(counts["minimum"], ratio)
                # Catch dropped rings and unexpected extra areas from path merging.
                assert ratio >= 0.9999, (year, code, kind, key, ratio)
                assert area.difference(shp.union_all(members)).area < 1e-7 * area.area
                counts[kind] += 1
            assert covered == set(polygons)
    assert sorted(summary) == [2022, 2024, 2026]
    for year, record in summary.items():
        assert record["counties"] == 22 and record["towns"] == 368
        print(year, record, flush=True)


if __name__ == "__main__":
    audit()
