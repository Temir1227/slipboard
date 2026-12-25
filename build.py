#!/usr/bin/env python3
"""Puts everything into one file. artifact.html is for claude.ai. docs/index.html is for a public host: it adds a rule
that lets the page load scripts from its own address only, and contact nothing else. The one script it loads is the
model, model.js, when someone opens Check my notes."""
import base64, json, os, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
def read(n):
    with open(os.path.join(HERE, n), encoding="utf-8") as h:
        return h.read()
def face(name, file, weight):
    with open(os.path.join(HERE, file), "rb") as h:
        return '@font-face{font-family:"%s";font-weight:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}' % (name, weight, base64.b64encode(h.read()).decode())
def sample(name, event, words, today, week=5):
    answers = json.loads(read("sample/%s/answers.json" % name)) if name == "remodeler" else {}
    return {"tables": {k: read("sample/%s/%s.csv" % (name, k)) for k in ("jobs", "steps", "orders", "suppliers", "crews")}, "answers": answers, "ev": event, "words": words, "today": today, "week": week}
late = lambda order: {"orders": [order], "main": order, "days": 5}
# Each example opens in the middle of a real question.
samples = {"wedding": sample("wedding", late("D-1"), "wedding", "2027-05-10", 7), "remodeler": sample("remodeler", late("PO-2202"), "jobs", "2027-01-11"), "factory": sample("factory", late("PO-7104"), "floor", "2027-01-11")}
# To rename the tool, change this one line.
NAME = "Argus"
# The name of the small model that reads notes. Empty means the page just says "a small model".
MODEL = "Six Eyes"
page = read("page.template.html").replace("{{NAME}}", NAME).replace("{{MODEL}}", MODEL)
for mark, text in (("/*ENGINE*/", read("engine.js")), ("/*LOAD*/", read("load.js")), ("/*CSS*/", read("app.css") + read("glass.css")), ("/*PLAN*/", read("glass.js") + read("eye3d.js") + read("plan.js") + read("fit.js") + read("say.js")), ("/*APP*/", read("app.js")), ("/*STAGE*/", read("map3d.js")), ("/*NOTES*/", read("notes.js")), ("/*SAMPLE*/", json.dumps(samples, ensure_ascii=False).replace("</", "<\\/")),
                   ("/*FONT*/", face("Inter Variable", "font.woff2", "100 900") + face("Oxanium", "font2.woff2", "200 800"))):
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
rule = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'self\'; style-src \'unsafe-inline\'; font-src data:; img-src data:; form-action \'none\'; base-uri \'none\'">\n'
os.makedirs(os.path.join(HERE, "docs"), exist_ok=True)
for name, text in (("artifact.html", page.replace("<!--CSP-->", "")), ("docs/index.html", page.replace("<!--CSP-->", rule))):
    with open(os.path.join(HERE, name), "w", encoding="utf-8") as h:
        h.write(text)
shutil.copy(os.path.join(HERE, "model.js"), os.path.join(HERE, "docs", "model.js"))
print("%d KB" % (len(page.encode()) // 1024))
