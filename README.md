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

## Your own plan
Press **Make my own plan** and write one line for each task, paste a table, or open an Excel or CSV file with any headings. The page shows how it reads each line, and sets the dates itself: who is free, what has to end first, and what is due soonest. Only the task is needed.

```
Moving out, by Jan 12:
- Pack the boxes, me, 3 days, needs boxes from U-Haul on Jan 6
- Load the truck, Sam, 1 day
- Clean the old place, Dana, after load the truck
```

In your own plan nothing counts as done until you say so. Each day the page asks about the tasks and deliveries that should be finished by then. **More**, **Files and sharing** has a link that opens the plan on another device, a copy to keep, and a calendar file. The link holds the plan itself, after the # sign, so it is not sent to the web server. Anyone who has the link can read the plan.

You can type your own word for each of the five kinds, and say whether weekends count.

## What is in it
- **How it works**: a tour in four steps. It opens the first time, and it uses a copy of the example, so it never changes your work.
- **Week**: day by day, who does what, what arrives, what is due. Copy it as a message or print it. It says which tasks are not ticked off yet, and offers to start work sooner when that helps a late goal. "Check a message" finds a weekday that does not fit its date.
- **Map**: shops, people and parts in 3D. A problem spreads over it from where it starts. Red is late, gold has moved. Drag to turn it. Use two fingers, or the wheel and Shift with a drag, to zoom and move it. There is a flat version too.
- **Find a way to catch up**: the page shows its search one step at a time, with the real numbers from each step.
- **Check my notes**: after a save, paste notes, messages or emails. It marks the lines that still state the old date, person or shop. When a line does not name the step in its own words ("boxes go out Feb 1"), the small model works out which step it is, and its answer counts only if that step really had that date. It can miss lines. In a pasted chat or email, "tomorrow" counts from the day of the message. In plain notes it counts from today and is never called certain.
- **Schedule**: every task on a board, by part or by person, with deliveries and promised dates.
- **Lists**: tables of the five kinds. Add, edit and delete. When dates clash, it says why and offers to move them.
- **More**: add a list, compare plans, share and save the plan, and a history with a way back.

## How it works
A step starts when its material has landed, the step before it is done, any other step it waits for is done, and the person, crew or machine is free. A task that has not been marked done holds up what comes after it. `engine.js` plays a delay through those rules. Every fix is played through the whole schedule before it is offered. The plan search tries many combinations. It is not a proof that nothing cheaper exists.

| File | Job |
|---|---|
| `engine.js` | dates, reasons, fixes, saving a new schedule |
| `load.js` | reads and checks tables, and writes them |
| `plan.js` | reads a plain list, a table with any headings or an Excel file, and sets the dates |
| `say.js` | reads one sentence about what happened, such as "Ana is sick till Thursday" |
| `notes.js` | finds lines in notes that still state the old plan |
| `model.js` | the small model, 5.8 MB, loaded only when Check my notes opens |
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
The tests compare 22,382 cases with a second, separate day-by-day program in Python, read 3,000 messy made-up lists and tables, save 1,502 changed schedules and check that each one holds together, and try 26 broken sets of tables that must be refused. An earlier version of the note rules was scored on 58 out-of-date lines it had not seen, in made-up shop notes: it found 56, with no wrong flags. That is not proof on real notes.

The table reader was tried on 614 public files found by a search for plan and task spreadsheets. Rules were tuned on some of them. On 40 task tables kept aside, the first try found the right task column in 35. The five misses led to fixes that are in this version, so the 40 no longer count as unseen.

## Limits
- It plans in whole days, with or without weekends and personal days off. No hours and no shifts.
- A person does one step at a time, and the steps of a job run one after another, unless you say otherwise for that person or job. Several people can share a step.
- It guesses what each column of a table is. The page shows the guess, and you can change it.
- It is not connected to any other system. A shared link is a copy, so two people do not see each other's changes. Up to 600 steps.
- It has not been used on a real plan yet.
- On 53 made-up notes about a step, written before the model was changed, it was sure and right on 41. On 23 notes about nothing in the plan, it was wrongly sure once. The notes were written by the same AI that built it, and it has not seen a real plan with its own real notes. English only.
- The rule behind it was tested on 337,886 real flights that followed a late plane. It found 74% of the late ones, and 90% of its warnings were right. It beat a simpler model by 3.5 points. The mark set in advance was 10, so that test was missed.

The fonts are Inter and Oxanium, under the SIL Open Font License (`FONT_LICENSE.txt`). The word vectors inside the small model come from potion-base-8M by MinishLab, under the MIT license (`MODEL_LICENSE.txt`).

Six Eyes was also trained on to-do titles from Microsoft MS-LaTTE (CDLA-Permissive-2.0), sentences from Tatoeba (CC BY 2.0) and messages from OpenAssistant oasst1 (Apache 2.0). None of their text is in the file.
