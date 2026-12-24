"""Draws the graphs in docs/ from comparison.json. Plain SVG, so no plotting library is needed.

    python -m ml.plots ml/reports/1.2.0/comparison.json ../docs/graphs
"""
import json
import sys
from html import escape
from pathlib import Path

INK, SOFT, GRID, OLD, NEW = "#191919", "#666666", "#e7e7e7", "#9c9c9c", "#257de0"


def bars(path: Path, title: str, note: str, rows: list[tuple[str, list[tuple[str, float, str]]]], legend: bool = True) -> None:
    """rows: (label, [(colour, percent, text at the end of the bar)])"""
    left, width, y = 300, 380, 92 if legend else 70
    body = []
    for label, items in rows:
        body.append(f'<text x="{left - 12}" y="{y + 10 * len(items)}" text-anchor="end" dominant-baseline="middle" fill="{INK}">{escape(label)}</text>')
        for colour, value, text in items:
            w = max(width * value / 100, 1)
            body.append(f'<rect x="{left}" y="{y}" width="{w:.1f}" height="18" rx="3" fill="{colour}"/>'
                        f'<text x="{left + w + 8:.1f}" y="{y + 10}" dominant-baseline="middle" fill="{INK}">{escape(text)}</text>')
            y += 20
        y += 14
    grid = "".join(f'<line x1="{left + width * p / 100}" x2="{left + width * p / 100}" y1="{84 if legend else 62}" y2="{y - 8}" stroke="{GRID}"/>'
                   f'<text x="{left + width * p / 100}" y="{y + 8}" text-anchor="middle" fill="{SOFT}">{p}%</text>' for p in (0, 25, 50, 75, 100))
    key = (f'<rect x="20" y="58" width="12" height="12" rx="2" fill="{OLD}"/><text x="38" y="68" fill="{SOFT}">1.1.0</text>'
           f'<rect x="90" y="58" width="12" height="12" rx="2" fill="{NEW}"/><text x="108" y="68" fill="{SOFT}">1.2.0</text>') if legend else ""
    path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 {y + 24}" font-family="system-ui, sans-serif" font-size="13">'
                    f'<rect width="100%" height="100%" fill="#ffffff"/><text x="20" y="28" font-size="17" font-weight="600" fill="{INK}">{escape(title)}</text>'
                    f'<text x="20" y="47" fill="{SOFT}">{escape(note)}</text>{key}{grid}{"".join(body)}</svg>\n')


def main(source: str, folder: str) -> None:
    sets, out = json.loads(Path(source).read_text())["sets"], Path(folder)
    out.mkdir(parents=True, exist_ok=True)

    def pairs(metric: str, count: str, total: str):
        return [(name, [(colour, 100 * s[v]["warned"][metric], f'{100 * s[v]["warned"][metric]:.1f}% ({s[v]["warned"][count]} of {s[total]})')
                        for v, colour in (("old", OLD), ("new", NEW))]) for name, s in sets.items() if s[total]]

    bars(out / "recall.svg", "Scams and phishing links that got a warning", "Share of the bad items in each set. Higher is better.", pairs("recall", "tp", "scams"))
    bars(out / "false_alarms.svg", "Genuine items that wrongly got a warning", "Share of the genuine items in each set. Lower is better.", pairs("fpr", "fp", "legitimate"))
    rows = []
    for name in ("old test part", "financial scams dataset"):
        for band, x in sets[name]["new"]["score_bands"].items():
            rows.append((f"{name}, score {band}", [(NEW, 100 * x["scams"] / x["n"], f'{100 * x["scams"] / x["n"]:.0f}% ({x["scams"]} of {x["n"]})')]))
    bars(out / "score_bands.svg", "How many messages in each score band were scams, version 1.2.0", "If the score were a verified probability, each bar would fall inside its band. Many do not.", rows, legend=False)


if __name__ == "__main__":
    main(*sys.argv[1:])
