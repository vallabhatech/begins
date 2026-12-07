"""Add two declared demonstration chains to mixed IBM rows; never use this for metrics."""

import csv
from datetime import datetime, timedelta
from backend.services.ledger import IBM


def write_mixed(rows, output):
    home = "070"
    when = datetime.strptime(rows[0][0], "%Y/%m/%d %H:%M")
    controls = []

    def add(t, sender, target, value, bank=home):
        controls.append(
            [
                t.strftime("%Y/%m/%d %H:%M"),
                home,
                sender,
                bank,
                target,
                str(value),
                "Indian Rupee",
                str(value),
                "Indian Rupee",
                "Wire",
                "0",
            ]
        )

    for day in range(8):
        at = when - timedelta(days=7 - day)
        add(at, "DEMO-PAYER", "DEMO-CLINIC", 10000)
        add(at + timedelta(minutes=5), "DEMO-CLINIC", "DEMO-TREASURY", 8000)
    for index in (1, 2):
        acct = f"DEMO-RECEIPTS-{index}"
        add(when - timedelta(days=7), "DEMO-OPEN", acct, 100)
        for n in range(4):
            add(when + timedelta(minutes=n), f"DEMO-SENDER-{n}", acct, 50000)
        add(
            when + timedelta(minutes=5 + index),
            acct,
            f"DEMO-TRANSIT-{index}",
            180000,
            "EXT-DEMO",
        )
    size = 5000 - len(controls)
    if len(rows) < size:
        raise ValueError("Provide enough IBM rows for the 5,000-row demonstration")
    with open(output, "w", newline="") as stream:
        w = csv.writer(stream)
        w.writerow(IBM)
        w.writerows(sorted(rows[:size] + controls, key=lambda r: r[0]))
    return {"rows": 5000, "ibm": size, "injected": len(controls), "bank": home}
