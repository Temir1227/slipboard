#!/usr/bin/env python3
"""A second, separate way to get the dates. It walks the calendar one day at a time: each morning every free crew starts
its next step if it can. It shares no code with engine.js. Input: [{data, cases: [{problem, fixes}]}] on stdin."""
import datetime, json, sys

iso = datetime.date.fromisoformat
ONE = datetime.timedelta(days=1)
EVERY_DAY = False  # set for plans where weekends count

def add_workdays(d, n):
    while n:
        d += ONE
        n -= EVERY_DAY or d.weekday() < 5
    return d

def on_workday(d):
    while d.weekday() > 4 and not EVERY_DAY:
        d += ONE
    return d

def run(data, problem, fixes):
    global EVERY_DAY
    EVERY_DAY = data.get("week") == 7
    T = data["things"]
    today = on_workday(iso(data["today"]))
    steps = {s["id"]: dict(s) for s in T["step"]}
    orders = {o["id"]: o for o in T["order"]}
    off = {c["id"]: {iso(a) + ONE * i for a, b in c.get("off") or [] for i in range((iso(b) - iso(a)).days + 1)} for c in T["crew"]}
    rate = {c["id"]: c.get("standin") for c in T["crew"]}
    shops = {s["id"]: s for s in T["supplier"]}
    n = problem.get("days", 0)
    due = {}
    for k, o in orders.items():
        d = iso(o["due"])
        due[k] = add_workdays(max(d, today), n) if k in problem.get("orders", []) else d
    line, prev, cost, hired = {}, {}, 0, set()
    for s in sorted(steps.values(), key=lambda s: (s["start"], s["id"])):
        for c in dict.fromkeys([s["crew"]] + s.get("with", [])):
            line.setdefault(c, []).append(s["id"])
        prev[s["id"]] = [x["id"] for x in steps.values() if x["job"] == s["job"] and x["start"] < s["start"]]
    loose = {j["id"] for j in T["job"] if j.get("any")}
    many = {c["id"] for c in T["crew"] if c.get("many")}
    for i in steps:
        if steps[i]["job"] in loose:
            prev[i] = []
    pull = any(f["kind"] == "sooner" for f in fixes)
    for f in fixes:
        if f["kind"] == "sooner":
            continue
        if f["kind"] == "swap":
            o = orders[f["order"]]
            due[f["order"]] = add_workdays(today, shops[f["supplier"]]["lead"])
            cost += o["cost"] * (shops[f["supplier"]]["price"] / shops[o["supplier"]]["price"] - 1)
            continue
        if f["kind"] == "give":
            s = steps[f["step"]]
            line[s["crew"]].remove(f["step"])
            s["crew"] = f["to"]
            q = line.setdefault(f["to"], [])
            at = next((n for n, k in enumerate(q) if iso(steps[k]["start"]) >= today and (steps[k]["start"], k) > (s["start"], f["step"])), len(q))
            q.insert(at, f["step"])
            continue
        q = line[steps[f["step"]]["crew"]]
        spot = q.index(f["step"])
        q.remove(f["step"])
        if f["kind"] == "standin":
            hired.add(f["step"])
            line["extra " + f["step"]] = [f["step"]]
            cost += rate[steps[f["step"]]["crew"]] * steps[f["step"]]["days"]
        else:
            q.insert(q.index(f["before"]) if f["before"] in q else spot, f["step"])
            for c in steps[f["step"]].get("with", []):
                if f["before"] in line[c]:
                    line[c].remove(f["step"])
                    line[c].insert(line[c].index(f["before"]), f["step"])
    # Someone who can do several things at once is played as one helper for each step.
    owner = {c: None if c.startswith("extra ") else c for c in line}
    for c in list(line):
        if c in many:
            for i in line.pop(c):
                line[c + " " + i] = [i]
                owner[c + " " + i] = c
    needs = {}
    for k, o in orders.items():
        needs.setdefault(o["step"], []).append(k)
    begun, done, free = {}, {}, {}
    day = min(iso(s["start"]) for s in steps.values())
    away_from = max(today, on_workday(iso(problem["from"]))) if problem.get("from") else today
    away_until = add_workdays(away_from, n)
    yesterday = today - ONE
    while yesterday.weekday() > 4 and not EVERY_DAY:
        yesterday -= ONE
    staff = {k: [c for c, q in line.items() if k in q] for k in steps}

    def works(k, d):
        """Everyone the step needs is there on that day."""
        for c in staff[k]:
            who = owner[c]
            if who and (d in off[who] or who == problem.get("crew") and away_from <= d < away_until):
                return False
        return EVERY_DAY or d.weekday() < 5

    def last_day(k, d, days):
        """The last of so many days of work, the first of them on d or later."""
        while True:
            days -= works(k, d)
            if days <= 0:
                return d
            d += ONE

    def begin(k, day):
        s = steps[k]
        begun[k], done[k] = day, last_day(k, day, s["days"])
        if k == problem.get("step") and n and not problem.get("later"):
            done[k] = last_day(k, max(done[k], yesterday) + ONE, n)
        for c in staff[k]:
            free[c] = max(free.get(c, day), on_workday(done[k] + ONE))

    # A step that starts later, and work that is pulled forward, only change the first morning they may start.
    if problem.get("later"):
        s = steps[problem["step"]]
        s["start"] = add_workdays(max(iso(s["start"]), today), n).isoformat()
    if pull:
        for k, s in steps.items():
            if iso(s["start"]) >= today and not s.get("on") and not s.get("note") and k != (problem.get("later") and problem["step"]):
                s["start"] = max(today, on_workday(iso(s["from"])) if s.get("from") else today).isoformat()
    day = min(day, *[iso(s["start"]) for s in steps.values()])
    # Steps that started before today stay where they are. The others start on the first morning they can.
    for k in steps:
        if iso(steps[k]["start"]) < today:
            for c in staff[k]:
                line[c].remove(k)
            begin(k, iso(steps[k]["start"]))
    while any(line.values()):
        if (day - today).days > 3000:
            raise SystemExit("stuck " + json.dumps([problem, fixes, line, {k: steps[k] for q in line.values() for k in q}]))
        for c in list(line):
            q = line[c]
            if not q:
                continue
            k = q[0]
            s = steps[k]
            ok = all(line[x][0] == k and free.get(x, day) <= day for x in staff[k])
            ok = ok and day >= iso(s["start"]) and all(day > due[o] for o in needs.get(k, []))
            ok = ok and works(k, day)
            ok = ok and all(i in done and done[i] < day for i in prev[k] + s.get("after", []))
            if ok:
                for x in staff[k]:
                    line[x].pop(0)
                begin(k, day)
        day = on_workday(day + ONE)
    missed = sum(done[s["id"]] > iso(s["by"]) for s in T["step"] if s.get("by"))
    fees, late = 0, 0
    for j in T["job"]:
        end = max(done[s["id"]] for s in T["step"] if s["job"] == j["id"])
        if j.get("free"):
            continue
        fees += max(0, (end - iso(j["promised"])).days) * j["fee"] if end > iso(j["promised"]) else 0
        late += end > iso(j["promised"])
    return {"start": {k: d.isoformat() for k, d in begun.items()}, "fees": fees, "late": late, "missed": missed, "cost": cost}

print(json.dumps([[run(x["data"], c["problem"], c["fixes"]) for c in x["cases"]] for x in json.load(sys.stdin)]))
