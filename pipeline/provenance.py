"""Provenance shared by the Colorado manifest writers."""

import hashlib
import json
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]


def generator_commit(repo: Path = REPO) -> str:
    """Require a committed pipeline before publishing its revision with data."""

    def git(*args: str) -> str:
        return subprocess.run(
            ["git", *args], cwd=repo, text=True, capture_output=True, check=True
        ).stdout.strip()

    try:
        # Also reject an unpacked source tree inside an unrelated Git repository.
        if Path(git("rev-parse", "--show-toplevel")).resolve() != repo.resolve():
            raise RuntimeError("Run the Colorado generator from its own Git checkout")
        revision = git("rev-parse", "--verify", "HEAD^{commit}")
        changes = git(
            "status", "--porcelain", "--untracked-files=all", "--", "pipeline"
        )
    except (OSError, subprocess.CalledProcessError) as exc:
        raise RuntimeError(
            "Colorado provenance requires a Git checkout with a committed pipeline"
        ) from exc
    if changes:
        raise RuntimeError(
            f"Commit or set aside changes under pipeline/ before generating Colorado data:\n{changes}"
        )
    return revision


def file_record(data: bytes, revision: str) -> dict:
    return {
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "generatorCommit": revision,
    }


def write_manifest(out_dir: Path, meta: dict) -> None:
    (out_dir / "meta.json").write_bytes(
        (json.dumps(meta, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    )
