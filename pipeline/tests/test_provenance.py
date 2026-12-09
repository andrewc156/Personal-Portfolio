"""Colorado publication records, including partial rebuilds and dirty generator checkouts."""

import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
if str(REPO) not in sys.path:
    sys.path.insert(0, str(REPO))

from pipeline import barcode, basin_mask, build_colorado, labels, provenance

OUT = REPO / "public" / "data" / "colorado"


def git(repo, *args):
    return subprocess.run(
        ["git", *args], cwd=repo, capture_output=True, text=True, check=True
    ).stdout.strip()


@pytest.fixture
def checkout(tmp_path):
    repo = tmp_path / "repo"
    module = repo / "pipeline" / "build_colorado.py"
    module.parent.mkdir(parents=True)
    module.write_text("# test generator\n")
    (repo / ".gitignore").write_text("pipeline/data/raw/\n")
    git(repo, "init", "-q")
    git(repo, "add", ".")
    git(
        repo,
        "-c",
        "user.email=test@example.org",
        "-c",
        "user.name=Test",
        "-c",
        "commit.gpgSign=false",
        "commit",
        "-qm",
        "test generator",
    )
    return repo


def test_clean_generator_ignores_outputs_and_raw_cache(checkout):
    (checkout / "notes.md").write_text("unrelated work")
    cache = checkout / "pipeline" / "data" / "raw"
    cache.mkdir(parents=True)
    (cache / "tile.tif").touch()
    assert provenance.generator_commit(checkout) == git(checkout, "rev-parse", "HEAD")


@pytest.mark.parametrize("change", ["staged", "unstaged", "untracked"])
def test_requires_committed_generator(checkout, change):
    name = "new_generator.py" if change == "untracked" else "build_colorado.py"
    (checkout / "pipeline" / name).write_text("# new version\n")
    if change == "staged":
        git(checkout, "add", "pipeline")
    with pytest.raises(RuntimeError, match="changes under pipeline/"):
        provenance.generator_commit(checkout)


def test_requires_git_checkout(tmp_path):
    with pytest.raises(RuntimeError, match="Git checkout"):
        provenance.generator_commit(tmp_path)


@pytest.mark.parametrize("module", [build_colorado, barcode, basin_mask, labels])
def test_dirty_build_aborts_before_publication(module, checkout, tmp_path, monkeypatch):
    (checkout / "pipeline" / "uncommitted.py").touch()
    actual = provenance.generator_commit
    monkeypatch.setattr(provenance, "generator_commit", lambda: actual(checkout))
    out = tmp_path / "output"
    out.mkdir()
    original = (OUT / "meta.json").read_bytes()
    (out / "meta.json").write_bytes(original)
    with pytest.raises(RuntimeError, match="changes under pipeline/"):
        module.main(["--out-dir", str(out)])
    assert list(out.iterdir()) == [out / "meta.json"]
    assert (out / "meta.json").read_bytes() == original


def test_published_manifest_covers_payloads():
    meta = json.loads((OUT / "meta.json").read_bytes())
    assert set(meta["files"]) == {
        p.name
        for p in OUT.iterdir()
        if p.is_file() and p.name != "meta.json" and not p.name.startswith(".")
    }
    for name, record in meta["files"].items():
        data = (OUT / name).read_bytes()
        assert record["bytes"] == len(data), name
        assert record["sha256"] == hashlib.sha256(data).hexdigest(), name
        assert re.fullmatch(r"[0-9a-f]{40}", record["generatorCommit"]), name


def test_standalone_barcode_updates_only_its_record(checkout, tmp_path, monkeypatch):
    revision = provenance.generator_commit(checkout)
    monkeypatch.setattr(provenance, "generator_commit", lambda: revision)
    shutil.copy(OUT / "grid.f32", tmp_path)
    meta = json.loads((OUT / "meta.json").read_bytes())
    meta["barcode"] = {}
    meta["files"].pop("barcode.json")
    (tmp_path / "meta.json").write_text(json.dumps(meta))
    assert barcode.main(["--out-dir", str(tmp_path)]) == 0
    rebuilt = json.loads((tmp_path / "meta.json").read_bytes())
    data = (tmp_path / "barcode.json").read_bytes()
    assert rebuilt["files"].pop("barcode.json") == {
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "generatorCommit": revision,
    }
    assert rebuilt["barcode"]["gridSha256"] == meta["files"]["grid.f32"]["sha256"]
    assert rebuilt["barcode"]["count"] == json.loads(data)["count"]
    del rebuilt["barcode"], meta["barcode"]
    assert rebuilt == meta
