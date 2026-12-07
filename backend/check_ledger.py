"""HTTP/database contract. Uses an isolated bank namespace, safe to repeat."""

import json, os, uuid
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode

base = os.getenv("SCRN_URL", "http://localhost:8000")
bank = "A-" + uuid.uuid4().hex
root = Path(__file__).resolve().parents[1]


def req(path, data=None, **query):
    q = urlencode(dict(home=bank, **query))
    r = Request(
        base + path + "?" + q,
        data=data.encode() if data else None,
        headers={"Content-Type": "text/csv"},
    )
    with urlopen(r, timeout=30) as f:
        return json.load(f)


home = (root / "public/examples/home.csv").read_text().replace(",A,", "," + bank + ",")
partner = (root / "public/examples/partner.csv").read_text()


def upload(csv, source, received_at=""):
    return req("/api/ingest/csv", csv, source=source, received_at=received_at)


assert upload(home, bank)["accepted"] == 22
assert upload(home, bank)["duplicates"] == 22
assert len(req("/api/discovery-compare", home)) == 9
queue = req("/api/discovery")
assert len(queue["audit"]) == 1
case = next(c for c in queue["cases"] if c["behavioral"])
path = "/api/discovery/" + case["id"]
assert not req(path)["cashouts"]
try:
    upload(home.replace(",8000,", ",7999,"), bank)
except HTTPError as e:
    assert e.code == 422
else:
    raise AssertionError("Conflicting import accepted")
assert upload(partner, "B", "2025-05-08T17:44:00Z")["accepted"] == 1
assert len(req("/api/discovery")["audit"]) == 2
r = req(path)
assert r["cashouts"][0]["lead_seconds"] == 540 and r["events"][-1]["source_bank"] == "B"
print(
    "Persisted 22 home records and one later partner response; retry, rollback, queue, replay and audit passed."
)
