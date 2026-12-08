import json
from fastapi import APIRouter, Body, HTTPException

from .migrations import migrate
from .services.discovery import collect, discover, detail
from .services.ingestion import MAX_IMPORT_BYTES, ingest_csv

router = APIRouter()


def schema(db, parameter):
    """Apply transactional schema migrations; safe for old populated workspaces."""
    migrate(db, parameter)


def objects(db, table, col, home, parameter):
    return [
        json.loads(row[0])
        for row in db.execute(
            f"SELECT {col} FROM {table} WHERE home={parameter}", (home,)
        )
    ]


def create_routes(transaction):
    @router.post("/api/ingest/csv")
    def ingest(
        home: str,
        source: str,
        received_at: str = "",
        csv_text: str = Body(media_type="text/csv"),
    ):
        if len(csv_text.encode("utf-8")) > MAX_IMPORT_BYTES:
            raise HTTPException(413, "Use a slice below 8 MB")
        try:
            with transaction() as (db, parameter):
                return ingest_csv(
                    db, parameter, home, source, received_at, csv_text
                )
        except (ValueError, KeyError) as exc:
            raise HTTPException(422, str(exc)) from exc

    @router.post("/api/discovery-compare")
    def compare(home: str, csv_text: str = Body(media_type="text/csv")):
        if len(csv_text.encode("utf-8")) > MAX_IMPORT_BYTES:
            raise HTTPException(413, "Use a slice below 8 MB")
        try:
            rows, _ = collect([], csv_text, home, home, "")
            return discover(rows, home)[0]
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc

    @router.get("/api/discovery")
    def queue(home: str):
        with transaction() as (db, parameter):
            schema(db, parameter)
            return {
                "cases": sorted(
                    objects(db, "discovered_cases", "payload", home, parameter),
                    key=lambda case: (-case["score"], case["id"]),
                ),
                "audit": [
                    json.loads(row[0])
                    for row in db.execute(
                        f"SELECT payload FROM ledger_audit WHERE home={parameter} "
                        "ORDER BY recorded_at",
                        (home,),
                    )
                ],
            }

    @router.get("/api/discovery/{case_id}")
    def case(case_id: str, home: str, hours: int = 24):
        if not 1 <= hours <= 168:
            raise HTTPException(422, "Window must be 1–168 hours")
        with transaction() as (db, parameter):
            schema(db, parameter)
            row = db.execute(
                f"SELECT payload FROM discovered_cases "
                f"WHERE home={parameter} AND id={parameter}",
                (home, case_id),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Unknown case")
            return detail(
                objects(db, "ledger_events", "payload", home, parameter),
                home,
                json.loads(row[0]),
                hours,
            )

    return router
