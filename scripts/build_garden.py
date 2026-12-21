from __future__ import annotations

import argparse
import json
import os
import re
import unicodedata
from pathlib import Path
from typing import Any

import requests
import tomllib
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "garden.toml"
GENERATED = ROOT / "data" / "garden.generated.toml"
OPTIMIZED = ROOT / "static" / "garden" / "optimized"
CACHE = ROOT / ".garden-cache"
TMDB_BASE = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500"
MAX_WIDTH = 440
BLUE = (39, 129, 196, 255)


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    if not slug:
        raise ValueError(f"cannot make a slug from {text!r}; set slug manually")
    return slug


def tmdb_get(path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    token = (os.environ.get("TMDB_ACCESS_TOKEN") or "").strip()
    api_key = (os.environ.get("TMDB_API_KEY") or "").strip()
    headers = {"Accept": "application/json"}
    query = dict(params or {})
    if token:
        headers["Authorization"] = f"Bearer {token}"
    elif api_key:
        query["api_key"] = api_key
    else:
        raise RuntimeError(
            "TMDB credentials are missing. Set TMDB_API_KEY (or TMDB_ACCESS_TOKEN) "
            "in the environment, or add an image/image_url for this item."
        )

    response = requests.get(f"{TMDB_BASE}{path}", params=query, headers=headers, timeout=30)
    response.raise_for_status()
    return response.json()


def tmdb_result(data: dict[str, Any], media_type: str) -> dict[str, Any]:
    return {
        "tmdb_id": data.get("id"),
        "media_type": media_type,
        "title": data.get("title") or data.get("name") or "",
        "poster_path": data.get("poster_path"),
        "release_date": data.get("release_date") or data.get("first_air_date") or "",
    }


def result_title(result: dict[str, Any]) -> str:
    return str(result.get("title") or result.get("name") or "")


def result_date(result: dict[str, Any]) -> str:
    return str(result.get("release_date") or result.get("first_air_date") or "")


def rank_results(results: list[dict[str, Any]], title: str, year: Any) -> list[dict[str, Any]]:
    target = title.strip().casefold()

    def key(result: dict[str, Any]) -> tuple[bool, bool, float]:
        return (
            bool(year) and result_date(result).startswith(str(year)),
            result_title(result).strip().casefold() == target,
            float(result.get("popularity") or 0),
        )

    return sorted(results, key=key, reverse=True)


def fetch_tmdb_result(item: dict[str, Any], title: str, explicit_kind: str | None) -> dict[str, Any]:
    tmdb_id = item.get("tmdb_id", item.get("tmdb"))
    year = item.get("year")
    category = str(item.get("category") or "").lower()

    if tmdb_id is not None:
        tmdb_id = int(tmdb_id)
        if explicit_kind:
            kinds = [explicit_kind]
        else:
            kinds = ["tv", "movie"] if category in {"tv", "anime"} else ["movie", "tv"]
        last_error: Exception | None = None
        for kind in kinds:
            try:
                data = tmdb_get(f"/{kind}/{tmdb_id}")
                return tmdb_result(data, kind)
            except requests.HTTPError as error:
                if error.response is None or error.response.status_code != 404:
                    raise
                last_error = error
        raise RuntimeError(f"TMDB id {tmdb_id} was not found as a movie or tv show") from last_error

    if explicit_kind:
        endpoint = f"/search/{explicit_kind}"
        params: dict[str, Any] = {"query": title, "include_adult": "false"}
        if year:
            params["year" if explicit_kind == "movie" else "first_air_date_year"] = str(year)
        results = tmdb_get(endpoint, params).get("results", [])
        if not results:
            raise RuntimeError(f"no TMDB {explicit_kind} results for {title!r}")
        return tmdb_result(rank_results(results, title, year)[0], explicit_kind)

    results = tmdb_get("/search/multi", {"query": title, "include_adult": "false"}).get("results", [])
    candidates = [r for r in results if r.get("media_type") in {"movie", "tv"}]
    if year:
        year_matches = [r for r in candidates if result_date(r).startswith(str(year))]
        if year_matches:
            candidates = year_matches
    if not candidates:
        raise RuntimeError(
            f"no TMDB result for {title!r}; add a tmdb_id (and optionally kind = \"movie\"/\"tv\")"
        )
    best = rank_results(candidates, title, year)[0]
    return tmdb_result(best, best["media_type"])


def download(url: str, destination: Path) -> None:
    response = requests.get(
        url,
        headers={"User-Agent": "thatarcticpenguin-garden-builder/1.0"},
        timeout=60,
    )
    response.raise_for_status()
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(response.content)


def cached_poster(slug: str) -> tuple[Path, dict[str, Any]]:
    poster = CACHE / f"{slug}.jpg"
    meta_path = CACHE / f"{slug}.json"
    meta: dict[str, Any] = {}
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            meta = {}
    return poster, meta


def find_local_image(item: dict[str, Any]) -> Path | None:
    image = item.get("image")
    if not image:
        return None
    candidates = [
        ROOT / "static" / image,
        ROOT / "static" / "garden" / "posters" / image,
        ROOT / "static" / "garden" / image,
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return None


def resolve_poster(
    item: dict[str, Any],
    slug: str,
    title: str,
    explicit_kind: str | None,
    force: bool,
) -> tuple[Path, dict[str, Any], bool]:
    local = find_local_image(item)
    if local and not force:
        return local, {}, False

    poster, meta = cached_poster(slug)
    tmdb_id = item.get("tmdb_id", item.get("tmdb"))
    image_url = item.get("image_url")

    cache_valid = poster.exists() and poster.stat().st_size > 0
    if cache_valid and not force:
        if tmdb_id is not None and str(meta.get("tmdb_id")) != str(tmdb_id):
            cache_valid = False
        if image_url and meta.get("image_url") != image_url:
            cache_valid = False
    if cache_valid and not force:
        return poster, meta, False

    if image_url:
        download(image_url, poster)
        meta = {"image_url": image_url}
        meta_path = CACHE / f"{slug}.json"
        meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        return poster, meta, True

    result = fetch_tmdb_result(item, title, explicit_kind)
    poster_path = result.get("poster_path")
    if not poster_path:
        raise RuntimeError(f"TMDB has no poster for {title!r} (id {result.get('tmdb_id')})")
    download(f"{TMDB_IMAGE_BASE}{poster_path}", poster)
    meta = {
        "tmdb_id": result["tmdb_id"],
        "media_type": result["media_type"],
        "title": result["title"],
        "poster_path": poster_path,
    }
    (CACHE / f"{slug}.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return poster, meta, True


def render_images(source: Path, slug: str, threshold: float) -> None:
    with Image.open(source) as raw:
        image = raw.convert("RGB")
    if image.width > MAX_WIDTH:
        height = round(image.height * MAX_WIDTH / image.width)
        image = image.resize((MAX_WIDTH, height), Image.Resampling.LANCZOS)

    OPTIMIZED.mkdir(parents=True, exist_ok=True)
    image.save(OPTIMIZED / f"{slug}.webp", "WEBP", quality=80, method=6)

    thresholded = image.convert("RGBA")
    pixels = thresholded.load()
    for y in range(thresholded.height):
        for x in range(thresholded.width):
            r, g, b, _ = pixels[x, y]
            brightness = (r + g + b) / 3
            pixels[x, y] = BLUE if brightness < threshold else (0, 0, 0, 0)
    thresholded.save(OPTIMIZED / f"{slug}-threshold.webp", "WEBP", lossless=True, method=6)


def load_previous() -> dict[str, dict[str, Any]]:
    if not GENERATED.exists():
        return {}
    try:
        data = tomllib.loads(GENERATED.read_text(encoding="utf-8"))
    except (OSError, tomllib.TOMLDecodeError):
        return {}
    previous = {}
    for item in data.get("items", []):
        image = str(item.get("image") or "")
        if image:
            previous[Path(image).stem] = item
    return previous


def toml_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def toml_value(value: Any) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return repr(value)
    return toml_string(str(value))


def write_generated(items: list[dict[str, Any]]) -> None:
    lines: list[str] = []
    for item in items:
        if lines:
            lines.append("")
        lines.append("[[items]]")
        for key, value in item.items():
            if value is None:
                continue
            lines.append(f"{key} = {toml_value(value)}")
    GENERATED.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build garden assets from data/garden.toml")
    parser.add_argument("--force", action="store_true", help="re-fetch posters and regenerate all images")
    args = parser.parse_args()

    garden = tomllib.loads(SOURCE.read_text(encoding="utf-8"))
    previous = load_previous()
    CACHE.mkdir(parents=True, exist_ok=True)

    generated_items: list[dict[str, Any]] = []
    seen_slugs: set[str] = set()

    for raw in garden.get("items", []):
        title = raw.get("title") or raw.get("name")
        if not title:
            raise ValueError("every garden item needs a title")
        title = str(title)

        score = raw.get("score", raw.get("rating"))
        if "threshold" not in raw:
            raise ValueError(f"{title!r} is missing threshold")
        threshold = raw["threshold"]

        explicit_kind = raw.get("kind") or raw.get("tmdb_type")
        if explicit_kind:
            explicit_kind = str(explicit_kind).lower()
            if explicit_kind not in {"movie", "tv"}:
                raise ValueError(f"{title!r}: kind must be \"movie\" or \"tv\"")

        image = raw.get("image")
        slug = str(raw.get("slug") or (Path(str(image)).stem if image else slugify(title)))
        if slug in seen_slugs:
            raise ValueError(f"duplicate garden slug {slug!r} for {title!r}; set slug manually")
        seen_slugs.add(slug)

        out = OPTIMIZED / f"{slug}.webp"
        out_threshold = OPTIMIZED / f"{slug}-threshold.webp"
        poster = find_local_image(raw)
        downloaded = False
        meta: dict[str, Any] = {}
        if not poster or args.force:
            poster, meta, downloaded = resolve_poster(raw, slug, title, explicit_kind, args.force)

        prev = previous.get(slug)
        outputs_exist = out.exists() and out_threshold.exists()
        same_threshold = prev is not None and float(prev.get("threshold")) == float(threshold)
        if args.force or downloaded or not outputs_exist or (prev is not None and not same_threshold):
            render_images(poster, slug, float(threshold))

        category = raw.get("category")
        if not category:
            media_type = meta.get("media_type")
            if not media_type:
                media_type = "tv" if (explicit_kind == "tv" or str(raw.get("category") or "").lower() in {"tv", "anime"}) else "movie"
            category = "tv" if media_type == "tv" else "movies"

        result: dict[str, Any] = {
            "title": title,
            "image": f"{slug}.jpg",
            "category": category,
            "threshold": threshold,
        }
        if score is not None:
            result["score"] = score
        if raw.get("note") is not None:
            result["note"] = raw["note"]
        if raw.get("rating_label") is not None:
            result["rating_label"] = raw["rating_label"]
        generated_items.append(result)
        print(f"{title}: {poster.relative_to(ROOT) if poster.is_relative_to(ROOT) else poster} -> static/garden/optimized/{slug}.webp")

    write_generated(generated_items)
    print(f"Wrote data/garden.generated.toml ({len(generated_items)} items)")


if __name__ == "__main__":
    main()
