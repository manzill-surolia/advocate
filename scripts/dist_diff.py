"""The regression check for the site: compares two builds (dist/ trees) page by page and lists every
page added, removed or changed, grouped by Act. Asset names (/_astro/…) change with any code change,
so they are masked before comparing. Reads only.

    python3 scripts/dist_diff.py BASE_DIST NEW_DIST [--allow REGEX] [--mask REGEX]

Build the base in a worktree of the base commit:

    git worktree add ../base <base-commit> && ln -s "$PWD/node_modules" ../base/node_modules
    (cd ../base && npx astro build) && npx astro build
    python3 scripts/dist_diff.py ../base/dist dist --allow '^(iea/|sitemap\\.xml)'

With --allow, a page outside it that differs is an error (exit 1): the change reached pages it
shouldn't have. With --mask, text matching REGEX (DOTALL) is blanked in both builds before comparing:
a change every page shares, such as the Act's title button (PR AE), can then be set aside to check the rest:

    python3 scripts/dist_diff.py ../base/dist dist --mask '<div class="act-menu act-menu--bar">.*?</div>'

The report is Markdown, for a PR's check summary too.
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

ASSET = re.compile(rb"/_astro/[\w.-]+")
TEXT = (".html", ".json", ".xml", ".js", ".css", ".txt")


def files(root: Path) -> dict[str, Path]:
    return {p.relative_to(root).as_posix(): p for p in root.rglob("*") if p.is_file() and not p.relative_to(root).as_posix().startswith("_astro/")}


MASK: re.Pattern[bytes] | None = None


def same(a: Path, b: Path) -> bool:
    x, y = a.read_bytes(), b.read_bytes()
    if x == y:
        return True
    if a.suffix not in TEXT:
        return False
    x, y = ASSET.sub(b"/_astro/X", x), ASSET.sub(b"/_astro/X", y)
    if MASK is not None:
        x, y = MASK.sub(b"", x), MASK.sub(b"", y)
    return x == y


def page(path: str) -> str:
    """"iea/34/index.html" → "/iea/34/"."""
    return "/" + re.sub(r"(^|/)index\.html$", r"\1", path)


def main() -> int:
    global MASK
    args = sys.argv[1:]
    allow = None
    if "--mask" in args:
        k = args.index("--mask")
        MASK = re.compile(args[k + 1].encode(), re.DOTALL)
        del args[k:k + 2]
    if "--allow" in args:
        k = args.index("--allow")
        allow = re.compile(args[k + 1])
        del args[k:k + 2]
    base, new = Path(args[0]), Path(args[1])
    a, b = files(base), files(new)
    added = sorted(set(b) - set(a))
    removed = sorted(set(a) - set(b))
    changed = sorted(k for k in set(a) & set(b) if not same(a[k], b[k]))
    print(f"### Site: {len(a)} files in the base build, {len(b)} in this one\n")
    if not (added or removed or changed):
        print("No page differs from the base build.")
        return 0
    for name, paths in (("Added", added), ("Removed", removed), ("Changed", changed)):
        if not paths:
            continue
        groups: dict[str, list[str]] = defaultdict(list)
        for path in paths:
            groups[path.split("/")[0] if "/" in path else "(root)"].append(page(path))
        print(f"**{name}: {len(paths)}**\n")
        for group, pages in sorted(groups.items()):
            shown = ", ".join(pages[:12]) + (f" … and {len(pages) - 12} more" if len(pages) > 12 else "")
            print(f"- `{group}` ({len(pages)}): {shown}")
        print()
    if allow:
        outside = [p for p in added + removed + changed if not allow.search(p)]
        if outside:
            print(f"**Outside the expected pages ({len(outside)}):** " + ", ".join(page(p) for p in outside[:40]))
            return 1
        print("Every difference is within the expected pages.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
