"""Build an anonymous reference from the Study 3 plotting folder. Standard library only."""
import argparse
import csv
import json
import math
from collections import defaultdict, Counter
from pathlib import Path


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            yield {k.strip(): v.strip() for k, v in row.items()}


def build(folder):
    # The source field 'halfFOV' (also exported as 'fov') stores the full ring diameter.
    groups = {}
    scores = defaultdict(dict)
    pooled = defaultdict(list)
    for r in rows(folder / "rawData.csv"):
        dev, cond, eye = r["deviceName"], r["condition"], r["trial"]
        gid = (dev, cond, eye)
        g = groups.setdefault(gid, dict(device=dev, condition=cond, eye=eye,
            resolution=[int(r["resolutionX"]), int(r["resolutionY"])], rings={}))
        fov = int(r["fov"])
        cells = g["rings"].setdefault(fov, [[0, 0] for _ in range(8)])
        pos = list(map(float, r["allPostions"].strip(";").split(";")))
        answers = list(map(int, r["allAnwsers"].strip(";").split(";")))
        assert len(answers) == 8 and len(pos) == 24 and r["testStage"] == "PeripheralArea"
        used = set()
        for i, answer in enumerate(answers):
            x, y, z = pos[3*i:3*i+3]
            az = math.atan2(x, z)
            el = math.atan2(y, math.hypot(x, z))
            sector = round(math.atan2(el, az) / (math.pi / 4)) % 8
            assert sector not in used and answer in (0, 1)
            used.add(sector)
            cells[sector][0] += answer
            cells[sector][1] += 1
        assert sum(answers) == int(r["correctCount"])
        pooled[dev, fov].append(sum(answers) / 8)
        score = -math.log10(float(r["va"]))
        assert scores[gid].setdefault(r["ID"], score) == score
    # Verify against the exact table drawn by fovAccuracy.m and the CVVA summary.
    paper = {(r["deviceName"], int(r["fov"])): float(r["accuracy"])
             for r in rows(folder / "all_devices_accuracy.csv")}
    assert set(paper) == set(pooled)
    for key, values in pooled.items():
        assert math.isclose(sum(values) / len(values), paper[key], abs_tol=1e-10)
    verified = Counter((r["deviceName"], r["trail"].split(": ")[1], round(float(r["va"]), 5))
                       for r in rows(folder / "OVVA.csv"))
    observed = Counter((dev, "Both Eyes" if eye == "Both" else "Per Eye", round(s, 5))
                       for (dev, cond, eye), sessions in scores.items() for s in sessions.values())
    assert verified == observed
    for gid, g in groups.items():
        g["scores"] = sorted(round(s, 5) for s in scores[gid].values())
    return dict(study=3, doi="10.1109/TVCG.2024.3372127", groups=[groups[k] for k in sorted(groups)])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("study_folder", type=Path)
    args = parser.parse_args()
    result = build(args.study_folder)
    out = Path(__file__).resolve().parents[1] / "data" / "study3.json"
    out.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(result['groups'])} groups, {sum(len(g['scores']) for g in result['groups'])} sessions verified")

