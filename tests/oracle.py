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
    rate = {c["id"]: c.get("standin") for c in T["crew"]}
    shops = {s["id"]: s for s in T["supplier"]}
    n = problem.get("days", 0)
    due = {}
    for k, o in orders.items():
        d = iso(o["due"])
        due[k] = add_workdays(max(d, today), n) if k in problem.get("orders", []) else d
    line, prev, cost, hired = {}, {}, 0, set()
    for s in sorted(steps.values(), key=lambda s: s["start"]):
        line.setdefault(s["crew"], []).append(s["id"])
        prev[s["id"]] = [x["id"] for x in steps.values() if x["job"] == s["job"] and x["start"] < s["start"]]
    loose = {j["id"] for j in T["job"] if j.get("any")}
    many = {c["id"] for c in T["crew"] if c.get("many")}
    for i in steps:
        if steps[i]["job"] in loose:
            prev[i] = []
    for f in fixes:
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
        q.remove(f["step"])
        if f["kind"] == "standin":
            hired.add(f["step"])
            line["extra " + f["step"]] = [f["step"]]
            cost += rate[steps[f["step"]]["crew"]] * steps[f["step"]]["days"]
        else:
            q.insert(q.index(f["before"]), f["step"])
    # Someone who can do several things at once is played as one helper for each step.
    for c in list(line):
        if c in many:
            for i in line.pop(c):
                line[c + " " + i] = [i]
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

    def begin(k, c, day):
        s = steps[k]
        begun[k], done[k] = day, add_workdays(day, s["days"] - 1)
        if day < away_from and s["crew"] == problem.get("crew") and k not in hired and done[k] >= away_from:
            done[k] = add_workdays(done[k], n)
        if k == problem.get("step") and n:
            done[k] = add_workdays(max(done[k], yesterday), n)
        free[c] = max(free.get(c, day), on_workday(done[k] + ONE))

    # Steps that started before today stay where they are. The others start on the first morning they can.
    for c, q in line.items():
        for k in [k for k in q if iso(steps[k]["start"]) < today]:
            q.remove(k)
            begin(k, c, iso(steps[k]["start"]))
    while any(line.values()):
        for c, q in line.items():
            if not q or free.get(c, day) > day:
                continue
            k = q[0]
            s = steps[k]
            ok = day >= iso(s["start"]) and all(day > due[o] for o in needs.get(k, []))
            ok = ok and not (s["crew"] == problem.get("crew") and k not in hired and away_from <= day < away_until)
            ok = ok and all(i in done and done[i] < day for i in prev[k] + s.get("after", []))
            if ok:
                q.pop(0)
                begin(k, c, day)
        day = on_workday(day + ONE)
    fees, late = 0, 0
    for j in T["job"]:
        end = max(done[s["id"]] for s in T["step"] if s["job"] == j["id"])
        fees += max(0, (end - iso(j["promised"])).days) * j["fee"] if end > iso(j["promised"]) else 0
        late += end > iso(j["promised"])
    return {"start": {k: d.isoformat() for k, d in begun.items()}, "fees": fees, "late": late, "cost": cost}

print(json.dumps([[run(x["data"], c["problem"], c["fixes"]) for c in x["cases"]] for x in json.load(sys.stdin)]))
