#!/usr/bin/env python3
"""Makes the opening example: an invented wedding, four weeks before the day. Every name and price is made up.
Each task starts when its person and the task before it are free, so the plan holds together. Weekends count here."""
import csv, datetime, os
HERE = os.path.dirname(os.path.abspath(__file__))
MON = datetime.date(2027, 5, 10)
day = lambda n: (MON + datetime.timedelta(days=n)).isoformat()
# Part, task, person, days, not before this day, and what has to arrive first: (what, shop, days it lands early, price).
PLAN = [
    ("Dress", "Sew the dress", "Seamstress", 5, 3, ("White fabric", "Silk House", 1, 340)),
    ("Guest list", "Call the last guests", "Mom", 2, 0, None),
    ("Food", "Choose the menu", "Planner", 1, 0, None),
    ("Music", "Pick the songs", "Best friend", 2, 0, None),
    ("Guest list", "Fix the final count", "Planner", 1, 2, None),
    ("Rings", "Resize the rings", "Jeweler", 4, 1, None),
    ("Cake", "Taste and choose", "Mom", 1, 2, None),
    ("Food", "Cook a trial meal", "Caterer", 2, 3, None),
    ("Table plan", "Draw the table plan", "Planner", 2, 3, None),
    ("Rings", "Pick up the rings", "Best friend", 1, 5, None),
    ("Dress", "Try it on", "Mom", 1, 8, None),
    ("Bridesmaid dresses", "Sew the dresses", "Seamstress", 4, 8, ("Blue fabric", "Silk House", 3, 260)),
    ("Table plan", "Print the name cards", "Best friend", 1, 7, ("Card paper", "Paper Lane", 2, 45)),
    ("Table plan", "Write the names", "Mom", 2, 9, None),
    ("Dress", "Last changes", "Seamstress", 2, 12, None),
    ("Bridesmaid dresses", "Try them on", "Mom", 1, 12, None),
    ("Suits", "Fit the suits", "Seamstress", 2, 14, ("Suits", "Fine & Dapper", 2, 780)),
    ("Table pieces", "Make the table pieces", "Mom", 3, 13, ("Candles and ribbon", "Party Barn", 2, 120)),
    ("Lights", "Hang the lights", "Best friend", 2, 15, ("String lights", "Party Barn", 1, 160)),
    ("Suits", "Pick up the suits", "Best friend", 1, 17, None),
    ("Gift bags", "Fill the gift bags", "Mom", 2, 16, ("Sweets and bags", "Party Barn", 3, 95)),
    ("Flowers", "Choose the flowers", "Mom", 1, 18, None),
    ("Music", "Test the sound", "Best friend", 1, 19, ("Speakers", "Loud & Clear", 1, 210)),
    ("Cake", "Bake the layers", "Baker", 2, 20, ("Flour, eggs, butter", "Corner Market", 1, 60)),
    ("Flowers", "Tie the bouquets", "Florist", 2, 22, ("Roses", "Green Gate", 1, 290)),
    ("Food", "Prepare the food", "Caterer", 2, 23, ("Vegetables and fish", "Corner Market", 1, 900)),
    ("Cake", "Decorate the cake", "Baker", 1, 24, None),
]
SPARE = {"Dress": 2, "Guest list": 2, "Food": 1, "Music": 3, "Rings": 5, "Cake": 1, "Table plan": 3, "Bridesmaid dresses": 2, "Suits": 2, "Table pieces": 1, "Lights": 3, "Gift bags": 2, "Flowers": 1}
PEOPLE = [("Seamstress", 150), ("Mom", 60), ("Best friend", 50), ("Planner", 200), ("Baker", 180), ("Florist", 170), ("Caterer", 260), ("Jeweler", "")]
SHOPS = [("Silk House", "fabric", 6, 1), ("Cloth Corner", "fabric", 3, 1.25), ("Paper Lane", "paper", 3, 1), ("Fine & Dapper", "suits", 7, 1), ("Party Barn", "party", 3, 1), ("Fiesta Depot", "party", 2, 1.2), ("Loud & Clear", "sound", 2, 1), ("Corner Market", "groceries", 1, 1), ("Green Gate", "flowers", 2, 1), ("Petal Post", "flowers", 1, 1.3)]
# Tasks that also wait for a task of another part.
WAITS = {"Draw the table plan": "Guest list / 2", "Prepare the food": "Guest list / 2"}
free, done, no, steps, orders = {}, {}, {}, [], []
for part, task, who, days, early, needs in PLAN:
    at = max(early, free.get(who, 0), done.get(part, 0))
    no[part] = no.get(part, 0) + 1
    steps.append([part, no[part], task, who, day(at), days, WAITS.get(task, "")])
    if needs:
        what, shop, ahead, price = needs
        orders.append(["D-%d" % (len(orders) + 1), shop, part, no[part], day(at - ahead), what, price])
    free[who] = done[part] = at + days
order = list(dict.fromkeys(p[0] for p in PLAN))
steps.sort(key=lambda s: (order.index(s[0]), s[1]))
jobs = [[p, day(min(done[p] - 1 + SPARE[p], 25)), "", "", ""] for p in order]
for name, head, rows in (("jobs", "Job,Promised finish,Late fee per day,Address,Customer", jobs), ("steps", "Job,Step no,Step,Crew,Start,Workdays,Waits for", steps),
                         ("orders", "Order,Supplier,Job,Step no,Due,Item,Cost", orders), ("suppliers", "Supplier,Sells,Lead time,Price against usual", SHOPS), ("crews", "Crew,Stand-in cost per day", PEOPLE)):
    os.makedirs(os.path.join(HERE, "sample", "wedding"), exist_ok=True)
    with open(os.path.join(HERE, "sample", "wedding", name + ".csv"), "w", newline="", encoding="utf-8") as h:
        w = csv.writer(h, lineterminator="\n")
        w.writerow(head.split(","))
        w.writerows(rows)
