# Argus

One thing goes wrong. See everything it touches.

It works for any plan with a date: a wedding, a move, a launch, a building job, a factory floor. Say what happened: something comes late, someone is away, a task takes longer. Argus shows what it hits and why, looks for a cheap way to catch up, and saves the new schedule with a list of what to do.

Try it: https://temir1227.github.io/slipboard/ (it was called Slipboard before, and the address stayed)

It runs in the browser. There is no server. The dates and plans come from fixed rules, and the same input always gives the same answer. One part uses a small model, named Six Eyes, which helps read loosely worded notes. It also runs in the browser. The public page may load scripts from its own address only and is blocked from contacting anything else, so your work and notes stay with you.

It opens on a wedding, four weeks before the day. The white fabric comes 5 days late. That moves 8 of the 13 parts, and 7 of them miss their date. The best plan it finds brings all of them back on time for $85. The other examples are a home builder and a furniture factory. All three are made up.

## The idea
Every plan has the same few kinds of things, with the same links between them. Only the words change.

| Kind | Wedding | Home builder | Factory |
|---|---|---|---|
| what has to be ready | part | job | job |
| what someone does for it | task | step | step |
| who or what does it | person | crew | machine |
| where things come from | shop | supplier | supplier |
| something on its way | delivery | delivery | delivery |

For your own plan, pick the closest set, type your own word for any of the five, and say whether weekends count.

## What is in it
- **How it works**: a tour in four steps. It opens the first time, and it uses a copy of the example, so it never changes your work.
- **Map**: shops, people and parts in 3D. A problem spreads over it from where it starts. Red is late, gold has moved. Drag to turn it. Use two fingers, or the wheel and Shift with a drag, to zoom and move it. There is a flat version too.
- **Find a way to catch up**: the page shows its search one step at a time, with the real numbers from each step.
- **Check my notes**: after a save, paste notes, messages or emails. It marks the lines that still state the old date, person or shop. When a line does not name the step in its own words ("boxes go out Feb 1"), the small model works out which step it is, and its answer counts only if that step really had that date. It can miss lines. A weekday alone is read as the next one and is never called certain.
- **Schedule**: every task on a board, by part or by person, with deliveries and promised dates.
- **Lists**: tables of the five kinds. Add, edit and delete. A change that breaks the schedule is refused with the reason.
- **More**: compare plans, load and save files, and a history with a way back.

## How it works
A step starts when its material has landed, the step before it is done, any other step it waits for is done, and the person, crew or machine is free. `engine.js` plays a delay through those three rules. Every fix is played through the whole schedule before it is offered. The plan search tries many combinations. It is not a proof that nothing cheaper exists.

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
node --test tests/*.test.js
node tests/page.check.js <path to playwright> <path to chrome>
```
The tests compare 9,720 cases with a second, separate day-by-day program in Python (3,323 of them have steps that wait for other jobs), save 1,502 changed schedules and check that each one holds together, and try 26 broken sets of tables that must be refused. The note checker was scored on 58 out-of-date lines it had not seen, in made-up shop notes: it found 56, with no wrong flags. That is not proof on real notes.

## Limits
- It plans in whole days, with or without weekends. No hours, no shifts, no holidays.
- A person or machine does one step at a time, and the steps of a job run one after another. A step can also wait for any step of another job.
- It is not connected to any other system. Up to 100 jobs and 600 steps.
- It has not been used on a real plan yet.
- On 74 made-up everyday notes it had not seen, the small model named the right step for 40 of the 55 notes that have one. Of the 42 steps it named, 40 were right. It mixes up steps that are close to each other, such as sewing a dress and altering it.
- The rule behind it was tested on 337,886 real flights that followed a late plane. It found 74% of the late ones, and 90% of its warnings were right. It beat a simpler model by 3.5 points. The mark set in advance was 10, so that test was missed.

The fonts are Inter and Oxanium, under the SIL Open Font License (`FONT_LICENSE.txt`). The word vectors inside the small model come from potion-base-8M by MinishLab, under the MIT license (`MODEL_LICENSE.txt`).
