"""Normalize observable records; outcome columns are never passed to detection."""

import csv
import hashlib
import io
import json
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

FIELDS = "tx_id event_time observed_at from_bank from_account to_bank to_account amount currency payment_rail channel".split()
IBM = [
    "Timestamp",
    "From Bank",
    "Account",
    "To Bank",
    "Account",
    "Amount Received",
    "Receiving Currency",
    "Amount Paid",
    "Payment Currency",
    "Payment Format",
    "Is Laundering",
]


def stamp(value, ibm=False):
    if ibm:
        dt = datetime.strptime(value, "%Y/%m/%d %H:%M").replace(tzinfo=timezone.utc)
    else:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            raise ValueError("Timestamps require an explicit UTC offset")
    return dt.astimezone(timezone.utc).isoformat(timespec="microseconds")


def amount(value):
    try:
        n = Decimal(value)
    except InvalidOperation as error:
        raise ValueError("Invalid amount") from error
    if not n.is_finite() or n < 0 or n > Decimal("1e18") or n.as_tuple().exponent < -12:
        raise ValueError("Amount outside supported range")
    return format(n, "f")


def read_csv(stream, with_labels=False):
    rows = csv.reader(stream, strict=True)
    header = next(rows, [])
    ibm = header == IBM or header == [*IBM[:4], "Account.1", *IBM[5:]]
    if not ibm and (len(set(header)) != len(header) or set(header) != set(FIELDS)):
        raise ValueError("Use the canonical ledger header or original HI-Small header")
    occurrences = Counter()
    for line, row in enumerate(rows, 2):
        try:
            if len(row) != len(header) or any(not field.strip() for field in row):
                raise ValueError("Missing field")
            label = None
            if ibm:
                date, fb, fa, tb, ta, received, rc, paid, pc, rail = row[:10]
                digest = hashlib.sha256(json.dumps(row[:10]).encode()).hexdigest()
                occurrences[digest] += 1
                event = dict(
                    zip(
                        FIELDS,
                        [
                            f"ibm-{digest}-{occurrences[digest]}",
                            stamp(date, True),
                            stamp(date, True),
                            fb,
                            fa,
                            tb,
                            ta,
                            amount(paid),
                            pc,
                            rail,
                            rail,
                        ],
                    )
                )
                event.update(received=amount(received), receiving_currency=rc)
                if with_labels:
                    label = int(row[10])
            else:
                event = dict(zip(header, row))
                event.update(
                    event_time=stamp(event["event_time"]),
                    observed_at=stamp(event["observed_at"]),
                    amount=amount(event["amount"]),
                )
                event.update(
                    received=event["amount"], receiving_currency=event["currency"]
                )
            if event["observed_at"] < event["event_time"]:
                raise ValueError("Receipt predates event")
            yield event, label
        except (ValueError, OverflowError) as exc:
            raise ValueError(f"Row {line}: {exc}") from exc


def parse(text):
    try:
        return [event for event, _ in read_csv(io.StringIO(text.lstrip("\ufeff")))]
    except csv.Error as error:
        raise ValueError(f"Invalid CSV: {error}") from error
