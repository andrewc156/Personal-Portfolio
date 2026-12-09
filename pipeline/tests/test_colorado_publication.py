"""Offline regression tests for publishing a complete Colorado build."""

import json
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
if str(REPO) not in sys.path:
    sys.path.insert(0, str(REPO))

from pipeline import build_colorado as driver


def files(directory):
    return {path.name: path.read_bytes() for path in directory.iterdir()}


@pytest.mark.parametrize("failure", ["basin", "labels"])
def test_failed_rebuild_and_retry(tmp_path, monkeypatch, failure):
    raw = tmp_path / "raw"
    out = tmp_path / "published"
    args = ["--out-dir", str(out), "--raw-dir", str(raw)]
    generation = b"first"
    interrupted_stage = failure

    def dem(staged, raw_dir):
        assert raw_dir == raw
        for name in ("grid.f32", "barcode.json", "hillshade.webp", "ATTRIBUTION.md"):
            (staged / name).write_bytes(generation)
        (staged / "meta.json").write_text("{}")

    def basin(staged, raw_dir, log):
        assert raw_dir == raw
        (staged / "basin-mask.bin").write_bytes(generation)
        if interrupted_stage == "basin":
            raise RuntimeError("interrupted basin stage")
        (staged / "basin-mask.json").write_bytes(generation)
        (staged / "meta.json").write_text(json.dumps({"basinMask": "basin-mask.bin"}))

    def labels(staged, raw_dir, log):
        assert raw_dir == raw
        (staged / "labels.json").write_bytes(generation)
        if interrupted_stage == "labels":
            raise RuntimeError("interrupted labels stage")

    monkeypatch.setattr(driver, "write_dem", dem)
    monkeypatch.setattr(driver.bm, "write", basin)
    monkeypatch.setattr(driver.lb, "write", labels)

    with pytest.raises(RuntimeError, match=f"interrupted {failure} stage"):
        driver.main(args)
    assert not out.exists()

    interrupted_stage = None
    assert driver.main(args) == 0
    (out / "maintainer-notes.txt").write_bytes(b"keep")
    before = files(out)

    interrupted_stage = failure
    generation = b"retry"
    with pytest.raises(RuntimeError, match=f"interrupted {failure} stage"):
        driver.main(args)
    assert files(out) == before

    interrupted_stage = None
    assert driver.main(args) == 0
    expected = {name: generation if data == b"first" else data for name, data in before.items()}
    assert files(out) == expected
    assert set(tmp_path.iterdir()) == {out}


def test_publication_error_restores_replaced_files(tmp_path, monkeypatch):
    staged = tmp_path / "staged"
    out = tmp_path / "published"
    staged.mkdir()
    out.mkdir()
    for name in ("grid.f32", "labels.json", "meta.json"):
        (staged / name).write_bytes(b"replacement")
    for name in ("grid.f32", "meta.json"):
        (out / name).write_bytes(b"original")
    before = files(out)
    replace = Path.replace

    def fail_installing_manifest(path, target):
        if path == staged / "meta.json":
            assert (out / "grid.f32").read_bytes() == b"replacement"
            assert (out / "labels.json").exists()
            raise OSError("manifest rename failed")
        return replace(path, target)

    monkeypatch.setattr(Path, "replace", fail_installing_manifest)
    with pytest.raises(OSError, match="manifest rename failed"):
        driver.publish(staged, out)
    assert files(out) == before
    assert set(tmp_path.iterdir()) == {out, staged}
