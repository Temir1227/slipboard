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
    steps = {s["id"]: s for s in T["step"]}
    orders = {o["id"]: o for o in T["order"]}
    rate = {c["id"]: c.get("standin") for c in T["crew"]}
    shops = {s["id"]: s for s in T["supplier"]}
    n = problem.get("days", 0)
    due = {}
    for k, o in orders.items():
        d = iso(o["due"])
        due[k] = add_workdays(max(d, today), n) if k in problem.get("orders", []) else d
    line, prev, cost = {}, {}, 0
    for s in sorted(steps.values(), key=lambda s: s["start"]):
        line.setdefault(s["crew"], []).append(s["id"])
        prev[s["id"]] = max((x["id"] for x in steps.values() if x["job"] == s["job"] and x["start"] < s["start"]), key=lambda i: steps[i]["start"], default=None)
    for f in fixes:
        if f["kind"] == "swap":
            o = orders[f["order"]]
            due[f["order"]] = add_workdays(today, shops[f["supplier"]]["lead"])
            cost += o["cost"] * (shops[f["supplier"]]["price"] / shops[o["supplier"]]["price"] - 1)
            continue
        q = line[steps[f["step"]]["crew"]]
        q.remove(f["step"])
        if f["kind"] == "standin":
            line["extra " + f["step"]] = [f["step"]]
            cost += rate[steps[f["step"]]["crew"]] * steps[f["step"]]["days"]
        else:
            q.insert(q.index(f["before"]), f["step"])
    needs = {}
    for k, o in orders.items():
        needs.setdefault(o["step"], []).append(k)
    begun, done, free = {}, {}, {}
    day = min(iso(s["start"]) for s in steps.values())
    away_until = add_workdays(today, n)
    left = sum(map(len, line.values()))
    while left:
        for c, q in line.items():
            if not q or free.get(c, day) > day:
                continue
            s = steps[q[0]]
            started = iso(s["start"]) < today
            ok = day >= iso(s["start"])
            if not started:
                ok = ok and all(day > due[o] for o in needs.get(q[0], [])) and not (c == problem.get("crew") and day < away_until)
                ok = ok and (prev[q[0]] is None or (prev[q[0]] in done and done[prev[q[0]]] < day))
                ok = ok and all(w in done and done[w] < day for w in s.get("after", []))
            if ok:
                k = q.pop(0)
                left -= 1
                begun[k], done[k] = day, add_workdays(day, s["days"] - 1)
                if started and c == problem.get("crew") and done[k] >= today:
                    done[k] = add_workdays(done[k], n)
                if k == problem.get("step"):
                    done[k] = add_workdays(done[k], n)
                free[c] = on_workday(done[k] + ONE)
        day = on_workday(day + ONE)
    fees, late = 0, 0
    for j in T["job"]:
        end = max(done[s["id"]] for s in T["step"] if s["job"] == j["id"])
        fees += max(0, (end - iso(j["promised"])).days) * j["fee"] if end > iso(j["promised"]) else 0
        late += end > iso(j["promised"])
    return {"start": {k: d.isoformat() for k, d in begun.items()}, "fees": fees, "late": late, "cost": cost}

print(json.dumps([[run(x["data"], c["problem"], c["fixes"]) for c in x["cases"]] for x in json.load(sys.stdin)]))
