import json
from datetime import datetime, timezone
from fastapi import APIRouter, Body, HTTPException
from .services.discovery import collect, discover, detail

router = APIRouter()


def schema(db, parameter):
    for sql in (
        "CREATE TABLE IF NOT EXISTS ledger_events(home TEXT,tx_id TEXT,event_time TEXT NOT NULL,observed_at TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(home,tx_id))",
        "CREATE INDEX IF NOT EXISTS ledger_event_time ON ledger_events(home,event_time)",
        "CREATE INDEX IF NOT EXISTS ledger_receipt_time ON ledger_events(home,observed_at)",
        "CREATE TABLE IF NOT EXISTS account_profiles(home TEXT,account TEXT,profile TEXT NOT NULL,PRIMARY KEY(home,account))",
        "CREATE TABLE IF NOT EXISTS discovered_cases(home TEXT,id TEXT,payload TEXT NOT NULL,PRIMARY KEY(home,id))",
        "CREATE TABLE IF NOT EXISTS ledger_audit(home TEXT,recorded_at TEXT,payload TEXT NOT NULL)",
    ):
        db.execute(sql)
    if parameter == "?":
        for action in ("UPDATE", "DELETE"):
            db.execute(
                f"CREATE TRIGGER IF NOT EXISTS immutable_ledger_{action} BEFORE {action} ON ledger_events BEGIN SELECT RAISE(ABORT,'Ledger events are append-only'); END"
            )
    else:
        found = db.execute(
            "SELECT 1 FROM pg_trigger WHERE tgrelid='ledger_events'::regclass AND tgname='immutable_ledger'"
        ).fetchone()
        if not found:
            db.execute(
                """CREATE OR REPLACE FUNCTION reject_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN RAISE EXCEPTION 'Ledger events are append-only'; END; $$"""
            )
            db.execute(
                "CREATE TRIGGER immutable_ledger BEFORE UPDATE OR DELETE ON ledger_events FOR EACH ROW EXECUTE FUNCTION reject_ledger_change()"
            )


def objects(db, table, col, home, p):
    return [
        json.loads(row[0])
        for row in db.execute(f"SELECT {col} FROM {table} WHERE home={p}", (home,))
    ]


def create_routes(transaction):
    @router.post("/api/ingest/csv")
    def ingest(
        home: str,
        source: str,
        received_at: str = "",
        csv_text: str = Body(media_type="text/csv"),
    ):
        if len(csv_text) > 8_000_000:
            raise HTTPException(413, "Use a slice below 8 MB")
        try:
            with transaction() as (db, p):
                schema(db, p)
                existing = objects(db, "ledger_events", "payload", home, p)
                new, receipt = collect(existing, csv_text, home, source, received_at)
                if new:
                    cur = db.cursor()
                    cur.executemany(
                        "INSERT INTO ledger_events VALUES (" + ",".join([p] * 5) + ")",
                        [
                            (
                                home,
                                e["tx_id"],
                                e["event_time"],
                                e["observed_at"],
                                json.dumps(e),
                            )
                            for e in new
                        ],
                    )
                    cases, profiles = discover(existing + new, home)
                    for table, rows in [
                        (
                            "account_profiles",
                            [
                                (home, json.dumps(k), json.dumps(v))
                                for k, v in profiles.items()
                            ],
                        ),
                        (
                            "discovered_cases",
                            [(home, c["id"], json.dumps(c)) for c in cases],
                        ),
                    ]:
                        db.execute(f"DELETE FROM {table} WHERE home={p}", (home,))
                        cur.executemany(
                            f"INSERT INTO {table} VALUES ({p},{p},{p})", rows
                        )
                    now = datetime.now(timezone.utc).isoformat()
                    db.execute(
                        f"INSERT INTO ledger_audit VALUES ({p},{p},{p})",
                        (home, now, json.dumps(receipt)),
                    )
                return receipt
        except (ValueError, KeyError) as exc:
            raise HTTPException(422, str(exc)) from exc

    @router.post("/api/discovery-compare")
    def compare(home: str, csv_text: str = Body(media_type="text/csv")):
        if len(csv_text) > 8_000_000:
            raise HTTPException(413, "Use a slice below 8 MB")
        try:
            rows, _ = collect([], csv_text, home, home, "")
            return discover(rows, home)[0]
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc

    @router.get("/api/discovery")
    def queue(home: str):
        with transaction() as (db, p):
            schema(db, p)
            return {
                "cases": sorted(
                    objects(db, "discovered_cases", "payload", home, p),
                    key=lambda c: (-c["score"], c["id"]),
                ),
                "audit": [
                    json.loads(row[0])
                    for row in db.execute(
                        f"SELECT payload FROM ledger_audit WHERE home={p} ORDER BY recorded_at",
                        (home,),
                    )
                ],
            }

    @router.get("/api/discovery/{case_id}")
    def case(case_id: str, home: str, hours: int = 24):
        if not 1 <= hours <= 168:
            raise HTTPException(422, "Window must be 1–168 hours")
        with transaction() as (db, p):
            schema(db, p)
            row = db.execute(
                f"SELECT payload FROM discovered_cases WHERE home={p} AND id={p}",
                (home, case_id),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Unknown case")
            return detail(
                objects(db, "ledger_events", "payload", home, p),
                home,
                json.loads(row[0]),
                hours,
            )

    return router
