#!/usr/bin/env python3
"""Makes the second example: an invented office furniture factory. Every name and number is made up.
Each operation starts when its machine and the operation before it are free, so the plan holds together."""
import csv, datetime, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
rnd, MON = random.Random(11), datetime.date(2027, 1, 11)
def day(n):
    w, d = divmod(n, 5)
    return (MON + datetime.timedelta(days=7 * w + d)).isoformat()
MACHINES = [("Panel saw", 640), ("CNC router", 980), ("Edge bander", 560), ("Weld cell", 890), ("Powder coat line", 1150), ("Assembly bench 1", 480), ("Assembly bench 2", 480), ("Packing", 390)]
WOOD = [("Cut panels", "Panel saw", 1, 2), ("Rout and drill", "CNC router", 1, 3), ("Band edges", "Edge bander", 1, 2), ("Assemble", "bench", 2, 3), ("Pack", "Packing", 1, 1)]
STEEL = [("Weld frames", "Weld cell", 2, 4), ("Powder coat", "Powder coat line", 1, 2), ("Assemble", "bench", 1, 3), ("Pack", "Packing", 1, 1)]
WORK = [("WO-2041 Oak desks", 60, WOOD, "Harbor Schools"), ("WO-2042 Bench frames", 40, STEEL, "Lakeside Parks"), ("WO-2043 Bookcases", 80, WOOD, "Marlow Library"), ("WO-2044 Meeting tables", 24, WOOD, "Fenn & Cole"),
        ("WO-2045 Locker stands", 90, STEEL, "Harbor Schools"), ("WO-2046 Birch desks", 50, WOOD, "Orchard Clinics"), ("WO-2047 Shelf units", 120, WOOD, "Marlow Library"), ("WO-2048 Stool frames", 150, STEEL, "Tern Cafes"),
        ("WO-2049 Reception desk", 6, WOOD, "Orchard Clinics"), ("WO-2050 Table legs", 200, STEEL, "Fenn & Cole"), ("WO-2051 Lab benches", 30, WOOD, "Harbor Schools"), ("WO-2052 Coat racks", 75, STEEL, "Tern Cafes")]
BUY = {"Cut panels": ("Plywood sheets", ["Alder Panel Co", "Quarry Board Supply"], 30), "Band edges": ("Edge tape", ["Trimline Edging"], 4), "Weld frames": ("Steel tube", ["Kestrel Steel"], 26),
       "Powder coat": ("Powder, graphite", ["Vale Coatings"], 5), "Assemble": ("Hinges, bolts, feet", ["Pinecrest Hardware"], 7), "Pack": ("Cartons", ["Boxwell Packaging"], 3)}
free, jobs, steps, orders = {m: 0 for m, _ in MACHINES}, [], [], []
for k, (name, qty, route, customer) in enumerate(WORK):
    at = k // 3
    for no, (op, machine, lo, hi) in enumerate(route, 1):
        if machine == "bench":
            machine = min(("Assembly bench 1", "Assembly bench 2"), key=free.get)
        at = max(at, free[machine])
        days = rnd.randint(lo, hi)
        steps.append([name, no, op, machine, day(at), days])
        if at > 0 and op in BUY and (op in ("Cut panels", "Weld frames") or rnd.random() < 0.45):
            item, shops, price = BUY[op]
            orders.append(["PO-%d" % (7101 + len(orders)), shops[k % len(shops)], name, no, day(max(0, at - rnd.randint(1, 3))), "%s for %d" % (item, qty), qty * price])
        at = free[machine] = at + days
    jobs.append([name, day(at - 1 + rnd.randint(1, 3)), rnd.choice(["", 200, 350]), "", customer])
SHOPS = [("Alder Panel Co", "panels", 7, 1), ("Quarry Board Supply", "panels", 3, 1.14), ("Kestrel Steel", "steel", 9, 1), ("Ironbridge Tube", "steel", 4, 1.21), ("Trimline Edging", "edging", 4, 1), ("Vale Coatings", "powder", 6, 1),
         ("Brightcoat", "powder", 3, 1.3), ("Pinecrest Hardware", "hardware", 3, 1), ("Boxwell Packaging", "cartons", 2, 1)]
for name, head, rows in (("jobs", "Job,Promised finish,Late fee per day,Address,Customer", jobs), ("steps", "Job,Step no,Step,Crew,Start,Workdays", steps),
                         ("orders", "Order,Supplier,Job,Step no,Due,Item,Cost", orders), ("suppliers", "Supplier,Sells,Lead time,Price against usual", SHOPS), ("crews", "Crew,Stand-in cost per day", MACHINES)):
    with open(os.path.join(HERE, "sample", "factory", name + ".csv"), "w", newline="", encoding="utf-8") as h:
        w = csv.writer(h, lineterminator="\n")
        w.writerow(head.split(","))
        w.writerows(rows)
