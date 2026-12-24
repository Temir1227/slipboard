# Argus

One thing goes wrong. See everything it touches.

Say what happened: a delivery is late, a machine is down, a step takes longer. Argus shows which jobs it hits and why, looks for a cheap way to catch up, and saves the new schedule with a list of what to do.

Try it: https://temir1227.github.io/slipboard/ (it was called Slipboard before, and the address stayed)

It runs in the browser. There is no server. The dates and plans come from fixed rules, and the same input always gives the same answer. One part uses a small model, which helps read loosely worded notes. It also runs in the browser. The public page may load scripts from its own address only and is blocked from contacting anything else, so your work and notes stay with you.

Both examples, a furniture factory and a kitchen remodeler, are made up.

## What is in it
- **How it works**: a tour in four steps. It opens the first time, and it uses a copy of the example, so it never changes your work.
- **Map**: suppliers, machines and jobs in 3D. A problem spreads over it from where it starts. Red is late, gold has moved. There is a flat version too.
- **Find a way to catch up**: the page shows its search one step at a time, with the real numbers from each step.
- **Check my notes**: after a save, paste shift notes, emails or work instructions. It marks the lines that still state the old date, machine or supplier. When a line does not name the step in its own words ("boxes go out Feb 1"), the small model works out which step it is, and its answer counts only if that step really had that date. It can miss lines. A weekday alone is read as the next one and is never called certain.
- **Schedule**: every step on a board, by job or by machine, with deliveries and promised dates.
- **Lists**: tables of jobs, steps, orders, suppliers and machines. Add, edit and delete. A change that breaks the schedule is refused with the reason.
- **More**: compare plans, load and save files, and a history with a way back.

## How it works
A step starts when its material has landed, the step before it is done, and its machine or crew is free. `engine.js` plays a delay through those three rules. Every fix is played through the whole schedule before it is offered. The plan search tries many combinations. It is not a proof that nothing cheaper exists.

| File | Job |
|---|---|
| `engine.js` | dates, reasons, fixes, saving a new schedule |
| `load.js` | reads and checks tables, and writes them |
| `notes.js` | finds lines in notes that still state the old plan |
| `model.js` | the small model, 4.9 MB, loaded only when Check my notes opens |
| `map3d.js` | draws the 3D map on a plain canvas, with no library |
| `app.js`, `app.css`, `page.template.html` | the page |
| `build.py` | puts it all in one file, `docs/index.html` |

## Run and check
To rename the tool, change `NAME` in `build.py`.

```
python3 build.py
node --test tests/tool.test.js tests/notes.test.js
node tests/page.check.js <path to playwright> <path to chrome>
```
The tests compare 6,397 cases with a second, separate day-by-day program in Python, save 1,502 changed schedules and check that each one holds together, and try 26 broken sets of tables that must be refused. The note checker was scored on 58 out-of-date lines it had not seen, in made-up notes: it found 56, with no wrong flags. That is not proof on a real floor.

## Limits
- It plans in whole workdays, Monday to Friday. No shifts, no hours, no holidays.
- A machine does one step at a time, and the steps of a job run one after another.
- It is not connected to any other system. Up to 100 jobs and 600 steps.
- It has not been used on a real floor or a real contractor's schedule yet.
- The rule behind it was tested on 337,886 real flights that followed a late plane. It found 74% of the late ones, and 90% of its warnings were right. It beat a simpler model by 3.5 points. The mark set in advance was 10, so that test was missed.

The fonts are Inter and Oxanium, under the SIL Open Font License (`FONT_LICENSE.txt`). The word vectors inside the small model come from potion-base-8M by MinishLab, under the MIT license (`MODEL_LICENSE.txt`).
