# Slipboard

A schedule tool that knows what depends on what. Mark a delivery late, a machine down or a step running long. It moves every linked job, says why, looks for a cheap way to catch up, and saves the new schedule.

It runs in the browser. There is no server and no AI in it: the dates come from fixed rules, and the same input always gives the same answer. The public page is blocked from contacting any server, so nothing you load leaves your browser.

Both examples, a furniture factory and a kitchen remodeler, are made up.

## What is in it
- **Map**: suppliers, machines and jobs in 3D, with the lines between them. Red is late, gold has moved, and a taller job is later. There is a flat version too.
- **Find a way to catch up**: the page shows its search one step at a time, with the real numbers from each step.
- **Schedule**: every step on a board, by job or by machine, with deliveries and promised dates.
- **Records**: tables of jobs, steps, orders, suppliers and machines. Add, edit and delete. A change that breaks the schedule is refused with the reason.
- **What-ifs**: keep several plans and compare lateness and cost.
- **Files**: load CSV files or pasted cells, see problems by row, take your data out again.
- **History**: every saved change, with a way back.

## How it works
A step starts when its material has landed, the step before it is done, and its machine or crew is free. `engine.js` plays a delay through those three rules. Every fix is played through the whole schedule before it is offered. The plan search tries many combinations. It is not a proof that nothing cheaper exists.

| File | Job |
|---|---|
| `engine.js` | dates, reasons, fixes, saving a new schedule |
| `load.js` | reads and checks tables, and writes them |
| `map3d.js` | draws the 3D map on a plain canvas, with no library |
| `app.js`, `app.css`, `page.template.html` | the page |
| `build.py` | puts it all in one file, `docs/index.html` |

## Run and check
```
python3 build.py
node --test tests/tool.test.js
node tests/page.check.js <path to playwright> <path to chrome>
```
The tests compare 6,397 cases with a second, separate day-by-day program in Python, save 1,502 changed schedules and check that each one holds together, and try 26 broken sets of tables that must be refused.

## Limits
- It plans in whole workdays, Monday to Friday. No shifts, no hours, no holidays.
- A machine does one step at a time, and the steps of a job run one after another.
- It is not connected to any other system. Up to 100 jobs and 600 steps.
- It has not been used on a real floor or a real contractor's schedule yet.
- The rule behind it was tested on 337,886 real flights that followed a late plane. It found 74% of the late ones, and 90% of its warnings were right. It beat a simpler model by 3.5 points. The mark set in advance was 10, so that test was missed.

The fonts are Inter and Oxanium, under the SIL Open Font License (`FONT_LICENSE.txt`).
