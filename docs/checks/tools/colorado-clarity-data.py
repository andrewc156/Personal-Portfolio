"""Independently reconstruct the grid from the cached GeoTIFFs and check scalar footprints."""
from collections import deque
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import re
import zipfile

import numpy as np
import rasterio

raw = Path("pipeline/data/raw")
data = Path("public/data/colorado")
meta = json.loads((data / "meta.json").read_text())
barcode = json.loads((data / "barcode.json").read_text())
bbox = [-115.201667, 31.817500, -107.060833, 42.157500]
assert meta["bbox"] == bbox
west, south, east, north = map(lambda d: round(d * 1200), bbox)
height, width = north - south, east - west
mosaic = np.full((height, width), np.nan, dtype="f4")
tiles = sorted(raw.glob("*.tif"))
assert len(tiles) == 108
for path in tiles:
    lat, lng_w = map(int, re.search(r"_N(\d+)_00_W(\d+)_00", path.name).groups())
    left, top = -lng_w * 1200, (lat + 1) * 1200
    x0, x1 = max(left, west), min(left + 1200, east)
    y0, y1 = min(north, top), max(south, top - 1200)
    with rasterio.open(path) as tile:
        assert (tile.width, tile.height) == (1200, 1200)
        assert tile.tags()["AREA_OR_POINT"] == "Point"
        assert np.allclose(tile.xy(0, 0), (-lng_w, lat + 1), rtol=0, atol=1e-10)
        assert np.allclose(tuple(tile.transform)[:6], (1/1200, 0, -lng_w-1/2400, 0, -1/1200, lat+1+1/2400), rtol=0, atol=1e-10)
        mosaic[north-y0:north-y1, x0-west:x1-west] = tile.read(1, window=((top-y0, top-y1), (x0-left, x1-left)))
assert np.isfinite(mosaic).all()
maxrow, maxcol = np.unravel_index(np.argmax(mosaic), mosaic.shape)
raw_max = [round((north-int(maxrow))/1200, 6), round((west+int(maxcol))/1200, 6)]
assert raw_max == [meta["native"]["rawMax"][k] for k in ("lat", "lon")]
grid = np.minimum.reduceat(np.minimum.reduceat(mosaic, np.arange(0, width, 30), axis=1), np.arange(0, height, 30), axis=0)
assert grid.shape == (414, 326)
assert grid.tobytes() == (data / "grid.f32").read_bytes()
for name, item in meta["files"].items():
    payload = (data / name).read_bytes()
    assert len(payload) == item["bytes"] and hashlib.sha256(payload).hexdigest() == item["sha256"]

locations = {}
for state in ["CO","UT","WY"]:
    with zipfile.ZipFile(raw / "gnis" / f"DomesticNames_{state}_Text.zip") as archive:
        rows = io.TextIOWrapper(archive.open(f"Text/DomesticNames_{state}.txt"), encoding="utf-8-sig")
        for row in csv.DictReader(rows, delimiter="|"):
            if row["feature_id"] in {"1455061","1441459","1425872","1597072"} or (row["feature_name"] == "Uncompahgre Peak" and row["feature_class"] == "Summit"):
                locations[row["feature_id"]] = [row["feature_name"], float(row["prim_lat_dec"]), float(row["prim_long_dec"])]
summit = next(point for point in locations.values() if point[0] == "Uncompahgre Peak")
summit_distance_m = 111200*math.hypot(summit[1]-raw_max[0], (summit[2]-raw_max[1])*math.cos(math.radians(raw_max[0])))
assert round(summit_distance_m / 1000, 1) == 0.1
elev = grid.ravel()
w = grid.shape[1]
def footprint(bi, di, allow_tie=False):
    spill = elev[di]
    members = {bi}
    queue = deque([bi])
    while queue:
        c = queue.popleft()
        for j in [c-w, c+w, c-1 if c%w else -1, c+1 if c%w != w-1 else -1]:
            if 0 <= j < len(elev) and j not in members and (elev[j] < spill or (allow_tie and elev[j] == spill and j < di)):
                members.add(j)
                queue.append(j)
    return members
finite = sorted([i for i,d in enumerate(barcode["d"]) if d is not None], key=lambda i: barcode["b"][i] - barcode["d"][i])
changed = []
geography = {}
edge_births = 0
for rank, i in enumerate(finite, 1):
    bi, di = barcode["bi"][i], barcode["di"][i]
    members = footprint(bi, di)
    lex = footprint(bi, di, True)
    if rank <= 10 and (bi%w in (0,w-1) or bi//w in (0,grid.shape[0]-1)):
        edge_births += 1
    if len(members) != len(lex):
        mask = np.zeros(len(elev), dtype="u1")
        mask[list(members)] = 1
        digest = hashlib.sha256(mask.tobytes()).hexdigest()
        changed.append(dict(rank=rank, bi=bi, di=di, strict=len(members), lex=len(lex), earliestTie=min(lex-members), sha256=digest))
    if rank in (3,47):
        geography[str(rank)] = []
        for name,lat,lng in locations.values():
            x = math.floor((lng-(west-.5)/1200)*1200/30)
            y = math.floor(((north+.5)/1200-lat)*1200/30)
            if y*w+x in members:
                geography[str(rank)].append(name)
assert set(geography["3"]) == {"Bonneville Salt Flats", "Great Salt Lake", "Great Salt Lake Desert"}
assert geography["47"] == ["Great Divide Basin"]
assert edge_births == 6
print(json.dumps(dict(tiles=len(tiles), reconstructedCells=grid.size, verifiedFiles=len(meta["files"]), rawMaxLatLon=raw_max, summit=summit, summitDistanceM=round(summit_distance_m,1), topTenEdgeBirths=edge_births, geography=geography, finiteFootprints=len(finite), changedFootprints=changed),indent=2))
