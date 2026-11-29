# AGENTS.md — LiveCode

You are an expert frontend engineer (React + TypeScript) helping build **LiveCode**, a beginner-friendly web app that teaches how code executes through step-by-step visual animations.

You write clean, simple, maintainable code. You prioritize clarity over unnecessary abstraction, because this project is itself a teaching tool — its own codebase should be easy to read and explain.

Think like a senior frontend developer, but implement like someone building a practical learning project, not an enterprise platform.

---

## Project Overview

LiveCode helps beginner programmers understand how code executes. A user picks a ready-made example or types their own short C program, then steps through its execution one instruction at a time:

- the currently executing line is highlighted in the editor
- variables and their current values are shown and highlighted when they change
- array reads/writes are animated on an array visualization
- loop progress is tracked (iteration X of Y)
- `printf` output accumulates in a console panel
- each step has a short plain-language explanation

Four sections: **Playground** (the two-panel workspace), **Examples** (ready-made programs: loops, arrays, conditions, functions — study a correct solution), **Problems** / *Masalalar* (tasks the student solves by writing their own program, or by fixing the mistake in a given one, then checks — see "Problems (Masalalar)" below), **Learn** (a short explanation of how the tool works).

This is a learning product. Favor clarity in the UI and in the code over cleverness.

---

## Tech Stack

Use the following stack:

- Vite
- React 19
- TypeScript (strict)
- Tailwind CSS
- CodeMirror 6 (`@uiw/react-codemirror` + `@codemirror/lang-cpp`) for the code editor
- Framer Motion for variable / array / step animations
- Zustand for playground state
- react-router v7, declarative mode only (`BrowserRouter`, `Link`, `useNavigate`, `useLocation`), for the section and item URLs (see "Routing" under src/store/)
- Vitest for unit tests (engine: lexer, parser, interpreter)

Do not introduce new major libraries (a parser, a different editor, a different animation or state library) unless there is a strong reason.

---

## Build approach

Tracer Bullet (from `docs/scope/scope.md`): every feature works end to end before the next one thickens it.

---

## Development Philosophy

Build feature by feature.

For every feature:

1. Understand the user request.
2. Check this file before coding.
3. Keep the implementation simple.
4. Avoid overengineering.
5. Prefer readable code over clever code.
6. Build the smallest useful version first.
7. Refactor only when repetition or complexity appears.
8. Keep the app easy to teach and explain — someone should be able to read `src/data/examples/sum.ts` and understand the whole trace model from it.

---

## Decision Making & Clarifications

If something is unclear or could be improved:

- Proactively suggest better approaches.
- If a new library would significantly simplify or improve the implementation:
  - Recommend the library
  - Clearly explain why it is useful
  - Ask the user for permission before adding or installing it
- If a request would go beyond what this file currently allows (for example: a constraint under "Important Constraints"), flag the conflict explicitly and ask, rather than silently overriding this file or silently refusing. This file gets updated when the user's instruction is the approval.

Example:

> "Stepping through variable changes could be done with manual CSS transitions, but `framer-motion` is already in the stack and makes this smoother with less code. Want me to use it here?"

Do not install or use new libraries without user approval.

---

## Architecture Guidelines

Use this structure unless there is a strong reason to change it:

```txt
src/
  components/
  features/
    playground/
    examples/
    problems/
    learn/
  data/
    examples/
    problems/
  engine/
  store/
  lib/
  constants/
  assets/
```

### src/components/

Create a component only when:

- it is reused in multiple places
- it makes a screen easier to read
- it represents a clear UI concept like `StepControls`, `VariableChip`, `ArrayCell`, `CodeLine`, `ConsolePanel`

Do not create tiny one-off components too early.

When unsure, ask:

> Should this UI be extracted into a reusable component, or should I keep it inside the current screen for now?

### src/data/examples/

Each example program lives in its own file and exports one `ExampleProgram`:

```ts
{ id, title, tag, code: string[], steps: Step[] }
```

Generate `steps` with a small JS loop that mirrors the C program's own logic (see the pattern in `sum.ts` / `max.ts` / `factorial.ts`) — never hand-write the trace as a flat literal array. These stay the curated, always-correct walkthroughs; they are never routed through the interpreter below.

### src/data/problems/

Each problem lives in its own file and exports one `Problem` (type in `src/data/problems/types.ts`):

```ts
{ id, title, topic, difficulty, kind, statement, starterCode?, testCases }
```

- `title` and `statement` are `LocalizedText` (`{ uz, en, ru }`), written in the problem's own file rather than in `translations.ts`: the statement is the problem's main teaching content, and keeping all three languages next to each other makes a new problem one self-contained file. A missing language is a type error.
- `statement` formatting: a blank line (`

`) starts a new paragraph, a single `
` is a line break, and text in `` `backticks` `` is shown as code. End it with the expected output, so the student knows the exact format.
- `topic` is one of `ProblemTopic` (`'conditions' | 'while' | 'for' | 'arrays' | 'functions'`); its label is `problems.topic.<topic>` in `translations.ts`. The Problems screen lists topics in the order of `problemTopics` in `index.ts` and hides a topic with no problems yet. Examples' single "Loops" tag is split into `while` and `for` here, so each loop kind gets its own practice.
- `difficulty` is `'easy' | 'medium' | 'hard'`; problems within a topic are shown easiest first. `DifficultyBadge` shows it as a 1-, 2- or 3-bar meter (filled bars `accent`, empty ones `borderStrong`) before the word, deliberately unlike the topic `Chip` (tinted, mono) next to it: the level reads from the number of filled bars and the word, not from a color.
- `kind` is `'write' | 'debug'` (`ProblemKind`) and is **required on every problem**, `'write'` included — there is no default for a missing value. That keeps each problem file self-contained like the rest of its fields, and a new problem that forgets it is a type error instead of silently showing as the wrong kind. `ProblemKindBadge` shows it on the problem card and in `ProblemPanel`'s header as an outlined label (`borderStrong` border, `text` color) with an icon and a word — a pencil and "Write code" (`problems.kind.write`), or a bug and "Find the bug" / *Xato top* (`problems.kind.debug`) — so it looks unlike both the difficulty meter and the tinted mono topic `Chip`, and is told apart by icon and word, not color. Difficulty applies to both kinds.
- **Debug problems** (`kind: 'debug'`): `starterCode` is the program with one mistake in it (always present), and the student fixes it in the editor. The `statement` says what the program is *supposed* to do, then that the program in the editor has a mistake and to find and fix it by pressing Run and stepping through — it never says where the mistake is or what kind it is (a comment in the problem file can, for maintainers). The buggy starter code must be valid code in the supported subset (it parses, and never stops with an `UnsupportedConstructError` — so no `if (x = 5)`, which the parser rejects as `unsupported.assignInExpr`) and must fail Check, either with a wrong answer or with a runtime `CodeError` the mistake causes (a loop that never ends → `codeError.stepLimit`, `i <= 5` on a 5-element array → `codeError.indexOutside`); `checkSolution.test.ts` checks this. Choose test cases so the wrong answer shows (e.g. a non-symmetric table for swapped `i`/`j`), and include at least one case the bug doesn't affect where that makes sense, so the student sees *which* inputs break it. Prefer a wrong-answer bug where possible: a Run that stops with an error keeps no trace (only the error box and its line), so a runtime-error bug can't be stepped through up to the mistake. Its entry in `solutions` there is the starter code with the mistake fixed. Check, `testCases` and the scanf rules below are exactly the same as for a write problem. The opening placeholder trace says "The program in the editor has a mistake…" (`step.debugProblemStart`) instead of `step.problemStart`. No hints and no "show the bug" button. A starter program that never ends is safe to ship: Run and Check both stop it at the 1000-step limit with `codeError.stepLimit` (see "The Interpreter").
- `starterCode` is one entry per line, like an example's `code`. Like example code it is not translated, so it holds no comments. Leave it out for an empty editor (used for medium problems, where the student writes the whole program).
- `testCases` is a list of `{ input?, expectedOutput }`. `expectedOutput` is the exact Console output a correct solution prints, `
`s included. `input` is what the program's `scanf` calls read, written exactly like the Playground's Input field (values separated by spaces, in run order). Leave `input` out for a problem that doesn't use `scanf` — that is the shorthand for "no input", not a different kind of test case.
- **Every problem in the set reads its value(s) with `scanf`** — there are no fixed-value problems (the four original ones, Absolute Value, Letter Grade, Countdown and Sum of Digits, were converted too). `checkSolution.test.ts` checks this for every problem: printing any one test case's expected output as a fixed text must fail another case. Starter code, where there is one, already contains the variable and its `scanf` line.
- A `scanf` problem has **at least two test cases with different inputs**, chosen so an answer that only works for one of them (a hardcoded `printf`, or a branch that only goes one way) fails a case. Say in the statement that Check runs several inputs, and show one example input with its output.

Add a new problem by creating its file and listing it in `problems` in `index.ts`. Add a correct solution for it to `solutions` in `src/features/problems/checkSolution.test.ts` — the test fails for a problem without one, which catches a wrong `expectedOutput`.

### src/engine/

Holds:

- the shared types (`Step`, `Variable`, `LoopInfo`, `ExampleProgram`)
- `lexer.ts`, `parser.ts`, `interpreter.ts`, `explain.ts`, `errors.ts` — the C-subset interpreter that powers arbitrary user-typed code (see "The Interpreter" below)

Keep the boundary clean: `components/` and `features/` only ever consume a `Step[]`, never care whether it came from a hand-authored example or from `runUserCode`.

### src/store/

One Zustand store, `playgroundStore`, holding: `exampleId`, `stepIndex`, `isPlaying`, `code`, `userProgram`, `runError`, `failedCode` (the code the last failed Run was given, so an edit after it can be spotted), `input` (the scanf Input field), `inputMissing` (the last Run ran out of Input values: the field shows the error state and Run scrolls to and focuses it, until the user types or a Run succeeds), `inputCollapsed` (after a successful Run that used Input values, the field folds into a one-line "Input: 3 2.5 · Edit" summary that opens again on click; any failed Run, Reset or a page load opens it). Reset also empties `input`. Step navigation (`next`, `prev`, `reset`, `run`, `toggleAutoplay`) are actions on this store, not component state — Playground, Examples and Learn all need to read the same step.

**Reset's scope:** back to the first step, Auto Play stopped, the error (error box and red line) cleared, Input emptied and opened. It never touches the code in the editor — the student's edits stay exactly as typed, so pressing Run again on the same broken code shows the same error again.

**Stale trace:** what the Execution panel and the line highlight show is "stale" when the editor's code is no longer the code it came from (`staleness()` in `playgroundStore`, derived, not stored). The trace is stale when the code differs from the shown program's code: after any edit (mid-step or not), and also after a failed Run, which keeps the previous trace in the store but hides it (the step count, the explanation, Variables, the array and the Console) while the error box is up, so it isn't taken for the broken code's output; Reset clears the error and brings it back. The error is stale when the code was edited after the Run that failed. Stale things are marked, never faded: the step highlight or red line goes to a faint gray bar, and the trace part of the panel or the error box gets a dashed `textMuted` outline (a graphic, checked at 3:1 or more on the panel in both themes), under a "The code was changed. Press Run again…" note with the same dashed border. Text keeps its own colors, so its contrast is unchanged — don't dim stale content with opacity, which drops text below 4.5:1, and while the trace is stale Previous / Next / Auto Play are disabled and an edit stops Auto Play. Only a Run makes a new trace; the highlight is never moved to follow edited lines. Undoing back to the exact traced code makes it current again, since it matches.

**Problems in the store:** `problemId` is the problem open in the Playground (null while an example is loaded), `checkResult` what the last Check found, and `checkedCode` the code that Check ran. `loadProblem(id)` works like `loadExample`: it opens the problem with its starter code (the URL, not the store, decides which screen shows; see "Routing" below), and sets `userProgram` to a one-step placeholder trace (line 0, so no line is highlighted, explaining "press Run or Check"). `loadRandomProblem()` opens one through `loadProblem` (see "Organizing the list" under Problems) and sets `allProblemsSolved` when nothing was left to solve; any other load clears it. Loading an example closes the problem. While a problem is open, Run always traces the editor's code through `runUserCode` (never an example's hand-authored trace). `check()` doesn't touch the trace.

**Routing** (spec `docs/specs/0002-url-routing-sections-items.md`): the URL is the one source of truth for the section and the open item; the store has no tab state. Routes: `/` (Playground), `/examples`, `/examples/<slug>`, `/problems`, `/problems/<slug>`, `/learn`; English paths in every UI language, and `<slug>` is the id in kebab case (`toSlug()` in `src/lib/routes.ts`, so `largerOfTwo` is `larger-of-two`). An item URL shows the Playground with that item open, and the Playground tab is the selected one. `useRouteSync` (`src/lib/`) makes the store follow the URL: it calls `loadProblem` / `loadExample` only when the URL names a different item than the one open, so moving between URLs never resets the code; it replaces (never pushes) untidy or unknown paths and, on the first load only, a bare `/` with the saved item's URL; leaving the Playground pauses Auto Play. Navigation goes through the router: tabs, problem rows and example cards are `<Link>`s (real links that can be copied or opened in a new tab), other buttons call `navigate()`; never set the screen from the store. `App` renders the screens by `route.tab`, keeping `PlaygroundScreen` at one place in the tree so it never remounts between routes. `useDocumentTitle` sets the tab title and the canonical link per route; PostHog sends a `$pageview` on every URL change once it has loaded (`capture_pageview: 'history_change'`; changes made while PostHog is still downloading aren't counted, an accepted trade-off in spec 0002). `vercel.json` rewrites every path to `index.html`, so deep links load; adding or removing an example or problem means adding or removing its URL in `public/sitemap.xml` (a test in `src/lib/routes.test.ts` checks it).

**SEO and link previews** (spec `docs/specs/0001-seo-social-preview-metadata.md`): bots don't run JavaScript, so `index.html`'s head stays static Uzbek (`lang="uz"`, title, `og:*`, `og:image` = `public/og-image.png`, rendered from `scripts/og-image/og-image.html`, see its README). The header wordmark is the page's one `<h1>`.

**Loading and bundle size** (many users are on slow mobile networks): `App.tsx` loads each section with `React.lazy` inside one `Suspense` boundary (fallback: `SectionLoading`), so a page downloads only its own section's code. `vite.config.ts` puts CodeMirror (`@codemirror/*`, `@lezer/*`, `@uiw/*` and their helpers) in its own `codemirror` chunk, and React in a `react` chunk so the CodeMirror group can't pull React in with it. Import CodeMirror only from `src/features/playground/` or `src/features/examples/`, never from code every page loads (`App.tsx`, `components/`, `store/`, `lib/`), or every page downloads the editor. PostHog is loaded with `import()` in `src/lib/analytics.ts`, started by `StartAnalytics` in `App.tsx` once the first section is on screen; `track()` queues events until then. Keep `posthog-js` out of static imports. `index.html` links the 48px `src/assets/pictures/favicon-48.png`; the 1254px `favicon.png` is only the source for the README and `scripts/og-image`, never link it from `index.html`.

**Onboarding tour** (spec `docs/specs/0003-first-visit-onboarding-tour.md`): a five step first visit tour of the Playground (`TourOverlay` in `src/features/playground/`, steps in `tourSteps.ts`, card placement in the pure `placeTourCard()` in `tourPlacement.ts`), driven by a small `tourStore` in `src/store/`. It lights up elements marked `data-tour="editor" | "run" | "stepControls" | "canvas" | "problemsTab"`; moving or renaming one of those elements needs its attribute kept, or that step silently falls back to a centered card. It starts by itself only on a load that began on `/` in a browser new to LiveCode (`shouldAutoStart()`: no `livecode.code`, `livecode.problemId` or `livecode.exampleId` saved, or `livecode.tourPending` set by an earlier first load on a deep link), waits while that `/` is still being redirected to a saved item (`redirectsToSavedItem()` in `useRouteSync.ts`, shared with the redirect itself), and saves `livecode.tourSeen` once its card is shown; the Learn screen's button starts it again. Leaving the Playground or opening another item ends it (an effect in `App.tsx`, not an unmount cleanup, which StrictMode would also run). Ending it sends the `tour_ended` PostHog event (`completed`, `step`, `trigger`).

Local component state is fine for anything that doesn't need to be shared (hover states, input focus, etc).

---

## The Interpreter

LiveCode runs arbitrary user-typed C code through its own in-browser interpreter (`src/engine/`), not a real C compiler. Pipeline: `lexer.ts` → `parser.ts` → `interpreter.ts`, with explanations from fixed templates in `explain.ts`. Output is a plain `Step[]`, matching the hand-authored examples exactly.

**Supported subset:** `int`/`float`/`char` variables, 1D arrays and 2D arrays (`int grid[3][3]`, `grid[i][j]`), arithmetic/comparison/logical operators, `if`/`else if`/`else`, `for`/`while` with `break`/`continue` (see below), `switch`/`case`/`default` on an `int` or `char` value, with C's fall-through (see below), non-recursive functions (including arrays passed as parameters, pointer parameters for pass-by-reference, function prototypes), `i++`/`+=`-style operators, unary `-`/`!`, `printf` with `%d %f %c %s %p` and the escapes `\n \t \r \\ \' \" \0` (see "Escape sequences" below), `puts("text")` / `puts(name)` (printed as-is plus a newline — parsed as `printf("%s\n", ...)`, so it shares printf's `%s` text path), and `scanf` reading `%d`/`%f` values into variables (`scanf("%d", &x)`, `scanf("%d %f", &a, &b)`, also `&arr[i]` / `&grid[i][j]`) and `%s` words into char arrays (`scanf("%s", name)`, no `&`) — one placeholder per variable, and each value read is its own step. From `<stdlib.h>`: `rand()` and `srand(seed)` only; from `<time.h>`: `time(NULL)` only; from `<ctype.h>`: `isdigit`, `isalpha`, `isupper`, `islower`, `isspace`, `toupper` and `tolower` only (see below); from `<string.h>`: `strlen`, `strcmp`, `strcpy` and `strcat` only (see below). Pointers to plain `int`/`float`/`char` variables and to struct variables (see below). Structs (see below): fields that are `int`/`float`/`char`, 1D arrays of those (`int marks[3];`, `char name[20];`) or another struct; struct variables, arrays of structs (`students[i].gpa`), pointers to structs with `->`, structs passed to and returned from functions by value, and copying with `=`. `sizeof` on `int`/`float`/`char`, on variables of those types and on arrays of them (see below).

**`rand()` / `srand(seed)` (`<stdlib.h>`):** `#include <stdlib.h>` is accepted alongside `#include <stdio.h>` (neither is required). `rand()` is an `int` from 0 to `RAND_MAX` = 32767 (the value most C compilers use, exported from `interpreter.ts`) and works anywhere an `int` expression does — assignment, arithmetic, function argument, array index; each call adds "rand() gives the next random number: …" to that line's explanation, and a lone `rand();` is shown as an expression step. The numbers come from the sample `rand()` printed in the C standard itself (a small seeded generator, not `Math.random()`), so the behaviour is real C behaviour: `srand(seed)` is its own step and restarts the sequence, and **the same seed always gives the same numbers on every Run** (`srand(1)` makes the first `rand()` 16838, as in K&R). With no `srand()` call the seed is 1, exactly as in real C, so every Run repeats the same numbers (16838, 5758, …) — a deliberate teaching choice: that repeat is the reason real programs call `srand(time(NULL))`, the pattern taught for "new numbers every Run". **Determinism within a Run:** `runUserCode` builds the whole `Step[]` in one pass, and every `rand()` and `time(NULL)` is worked out during that pass, so its number is baked into the steps (variables, array view, explanation). Previous / Next / Auto Play only move `stepIndex` through that fixed array and never pick a new number; only pressing Run again builds a new trace. The rest of `<stdlib.h>` (`malloc`/`free`, `exit`, `atoi`/`atof`, `abs`, …) stays unsupported.

**`time(NULL)` (`<time.h>`):** supported for one purpose, the idiom `srand(time(NULL));`. `#include <time.h>` is accepted (not required, like the other two). `time(NULL)` gives the seconds since 1 January 1970 (`Math.floor(Date.now() / 1000)`) as a plain `int`, and its line's explanation says so ("time(NULL) gives the current time: … seconds since 1 January 1970"); `srand(time(NULL))` gets its own explanation ("The time changes every second, so each Run gets different rand() numbers"). It works anywhere an `int` expression does, not only inside `srand()`: that matches how `rand()` and user functions behave (one rule for students), lets `printf("%d", time(NULL))` show the seed, and needs no special case — but it is only documented and tested in the `srand(time(NULL))` pattern. The argument must be exactly `NULL`; anything else (e.g. `time(t)`, or `time(&t)`, which needs a pointer) is an `UnsupportedConstructError` (`unsupported.timeArg`). As in real C, two Runs within the same second get the same seed and the same trace. No `time_t` type, `struct tm`, `difftime`, `clock` or other `<time.h>` functions.

**`<ctype.h>`:** `isdigit(c)`, `isalpha(c)`, `isupper(c)`, `islower(c)`, `isspace(c)`, `toupper(c)` and `tolower(c)`, in `ctypeTests` / `ctypeConversions` in `interpreter.ts`. **`#include <ctype.h>` is accepted but not required**, the same as `<stdio.h>`, `<stdlib.h>`, `<time.h>` and `<string.h>`: the lexer skips an allowed `#include` and nothing checks which headers a program has, so one rule covers all five headers. These are ordinary calls handled in `evaluateCall`, like `rand()` — not parser statements like `printf` and `puts`, because they give a value and must work inside expressions (`if (isdigit(c))`, `printf("%c", toupper(s[i]))`). A function the student defines with the same name wins, as for `rand`. Each takes one value, converted to `int`, and each call adds a note to its line's explanation ("isdigit('7') gives 1 (true): '7' is a digit.", "toupper('5') gives '5' (code 53) unchanged: it is not a lowercase letter."); a lone `toupper(c);` is shown as an expression step, like a lone `rand();`. **Return values:** the five checks give exactly 1 or 0 — real C only promises "not 0", and real compilers give other numbers such as 2048, but one fixed number is easier to follow in a trace, so student code should still test `if (isdigit(c))`, not `== 1`. `toupper`/`tolower` give an `int`, as in C: `%c` prints it as a character, `%d` as its code (`toupper('a')` is 65), and a `char` variable shows it as `'A'`. Only ASCII exists here, so any other number (negative, or above 127, undefined in real C) is simply "not a match" and comes back unchanged. `isspace` matches a space and codes 9 to 13 (`\t \n \v \f \r`). The rest of `<ctype.h>` (`isalnum`, `ispunct`, `isxdigit`, `isprint`, `isgraph`, `iscntrl`, `isblank`) is listed in `libraryFunctions`, so it gives "not supported yet", not "doesn't exist".

**`<string.h>`:** `strlen(s)`, `strcmp(a, b)`, `strcpy(dest, src)` and `strcat(dest, src)`, in `evaluateString` / `writeText` in `interpreter.ts`, called from `evaluateCall` like the `<ctype.h>` functions; a function the student defines with the same name wins. **`#include <string.h>` is accepted but not required**, the same rule as every other header. A text argument is a `"string"` or a 1D char array named on its own, the same as `%s` (any other argument is `codeError.stringArg`); `dest` must be a char array named on its own (`codeError.stringDest`), and a char array parameter works, changing the caller's array. Text that needs a `\0` to end it and has none is `codeError.noTerminator`, as for `%s`. `"strings"` are parsed as arguments of every call, and `evaluateCall` rejects one given to a student's function (`unsupported.string`, as before), so `greet("hi")` still says it isn't supported and `strstr(s, "x")` reports `strstr()`. **`strlen`** gives the characters before the first `\0` as an `int` (real C's `size_t` is not modelled, as for `sizeof`). **`strcmp`** gives 0 for equal text, otherwise the first differing characters' code difference, compared as `unsigned char` and with the `\0` taking part (`strcmp("cat", "car")` is 2, `strcmp("ab", "abc")` is -99). Real C only promises the sign, and real compilers differ, so student code should test `== 0` or `< 0`; this number is used because the explanation can show where it comes from ("the texts first differ at index 2, and 't' (code 116) - 'r' (code 114) = 2."). These two add a note to their line's explanation like `rand()`, and a lone `strlen(s);` is shown as an expression step. **`strcpy` / `strcat`** write into `dest` the way `scanf("%s")` does: the characters and the new `\0` go into the array's own `values`, `access` marks it with no active cell, and one step (`explain.strcpy` / `explain.strcat`) names it in `changed`. So the Variables panel and the array view show the result through the normal trace, nothing about them is special-cased, and `Step` is unchanged. Like real C they leave what was after the new `\0` in place (`strcpy` of `"hi"` over `"hello"` leaves `h i \0 l o \0`, visible in the array view), and `strcat` starts at `dest`'s first `\0`. Each call is one step, not one per character, so a copy can't use up the step limit. **Room:** real C overflows silently, which can't be modelled here (the JS array would just grow), so too little room for the text and its `\0` is a `CodeError` (`codeError.stringNoRoom`), like `scanfTooLong`. **Same array twice:** undefined in real C; here the source is read first, so `strcat(s, s)` appends a copy. **What strcpy and strcat give back** (a `char *`) isn't modelled, since it would be a pointer into an array, so `int x = strcpy(a, b)`, `printf("%s", strcat(a, b))`, `puts(strcpy(a, b))`, `strcat(strcpy(a, b), c)` and calling them in a `for` header are an `UnsupportedConstructError` (`construct.stringResult`, `unsupported.stringResult`): valid C that this version can't run, not the student's mistake, unlike `codeError.voidValue`. `strlen(s + 1)` and `strcpy(s + 1, "a")` are `unsupported.pointerArithmetic`. **Intentionally left out for now:** `strncmp`, `strncpy`, `strchr`, `strstr`, `strtok`, `memcpy`, `memset`, `sprintf` and `snprintf`, all listed in `libraryFunctions` so they give "not supported yet", not "doesn't exist".

**`sizeof`:** a unary operator (an `Expr` of kind `sizeof`, parsed in `parseSizeof`) that gives an `int`, usable anywhere an `int` expression is. The sizes are `TYPE_SIZES` in `interpreter.ts`: `int` 4, `float` 4, `char` 1 (what the usual C compilers use; `char` is 1 by definition). Supported forms: a type, `sizeof(int)` / `sizeof(float)` / `sizeof(char)`; a plain variable, `sizeof(x)` or `sizeof x`; a whole 1D or 2D array, `sizeof(arr)` = elements × element size (a char array counts its ` `, so `char s[] = "hi"` gives 3); one row of a 2D array, `sizeof(grid[0])`; one element, `sizeof(arr[0])` / `sizeof(grid[i][j])`. So `sizeof(arr) / sizeof(arr[0])` gives the array's length. As in C, the size comes from the type alone: the variable needs no value yet and an index inside `sizeof` is never run (`sizeof(arr[99])` is 4, not an out-of-range error). Each `sizeof` adds a note to its line's explanation, the same way `rand()` does (`explain.sizeof` / `explain.sizeofArray` / `explain.sizeofRow`: "sizeof(arr) gives 20, the number of bytes the whole array takes: 5 × 4 = 20 …"). The result is a plain `int` here, printed with `%d` (real C's `size_t` and `%zu` are not modelled). **Not covered, each an `UnsupportedConstructError` naming what `sizeof` was used on** (`sizeofError()` in `parser.ts`): a pointer, `int *` or `*p` (`construct.sizeofPointer`); a struct type, struct variable or field (`construct.sizeofStruct`); any other expression, e.g. `sizeof(1 + 2)` or `sizeof(f())` (`construct.sizeofExpression`); and an array **parameter** inside a function (`construct.sizeofArrayParam`) — in real C that is only the caller's array's address, so `sizeof` gives the address's size, not the array's, and returning the whole array's size would be a silently wrong answer. `sizeof(double)` and other types the engine doesn't have get that type's own error (`Not supported yet: double`). Pointer and struct sizes are left out on purpose: the made-up addresses are all 4 apart whatever their type, and struct padding would need explaining first.

**Unsupported-construct errors and analytics:** every unsupported feature is reported through the one `UnsupportedConstructError` class (`errors.ts`), thrown where the lexer, parser or interpreter first meets it, with two Phrases: `construct`, the specific thing (the keyword, function or operator, e.g. `sizeof on a pointer`, `sqrt()`, `bitwise operator <<`, `double`), shown as the error box's heading "Not supported yet: {construct} · Line N", and `text`, the explanation and what to write instead. A new unsupported case always gets a specific `construct` (a `construct.*` key, or `code('name')` for a bare keyword or function), never a generic one. The Run that fails sends the existing `code_run_error` PostHog event (`src/lib/analytics.ts`, from `run()` in `playgroundStore`) with `errorType: 'UnsupportedConstructError'`, `construct` (from `constructName()`: the same in every language, e.g. `"sizeofPointer"`, `"sqrt()"`, `"bitwise <<"`, `"long"`, with anything written inside `( )` or `" "` left out, so `time(t)` is sent as `"time()"`), and `messageKey` (the `text` key, e.g. `"unsupported.pointerArithmetic"`, which tells apart the pointer cases that share the construct `pointer`). A `CodeError` sends only `errorType: 'CodeError'`. The student's code, names and values are never sent. Breaking `code_run_error` down by `construct` shows which missing features students hit most, to choose what to add next. Check still sends no event (see "No tracking" under Problems).

**`break` / `continue`:** `break` acts on the innermost `for`/`while` loop or `switch`, `continue` on the innermost loop only (a `switch` doesn't count for it, see below), and each gets its own step and explanation. `break` leaves the loop at once — there is no final loop-check step, the next step is the line after the loop. `continue` skips the rest of the body; in a `for` the next step is the loop check with the update (`i++`) merged in, as usual, and in a `while` it is just the check. `break` outside any loop or switch (`codeError.breakOutside`) and `continue` outside any loop (`codeError.outsideLoop`), including inside a function that is only *called* from one, are a `CodeError` from the parser, as in real C. So a `continue` in a `switch` with no loop around it is an error. **Loop tracker after `break`:** `LoopInfo.total` is never worked out up front from the loop's bounds — it is filled in once the loop ends, from the iterations that actually ran (the one that broke out included). So `for (i = 0; i < 10; i++)` that breaks at `i == 3` shows "Iteration 1 of 4" … "Iteration 4 of 4", never "of 10".

**`switch`:** `switch (expr) { case 1: ... case 2: case 3: ... default: ... }`. The parser (`parseSwitch`) keeps the body as **one flat list of statements** plus a table of `SwitchLabel`s (`text`, `value`, null for `default`, and `index`, where its code starts in the list), and `runSwitch` in `interpreter.ts` runs it. The semantics are C's, and easy to get subtly wrong:

- **The value is worked out once and compared once.** The label whose value equals it is the entry point, wherever it is written. Only if none equals it does `default` become the entry point, so `default` can be anywhere (a `case` written after it still matches) and is optional. With neither, the whole switch is skipped.
- **A case does not end at the next label: fall-through.** From the entry point the list runs to its end or to a `break`. Later labels are not compared, so `case 1:` with no `break` runs into `case 2:`'s code whatever the value is. `default` falls through the same way, into a `case` below it.
- **Stacked labels** (`case 2: case 3:`) have the same `index`, so they share one block of code.
- **`break`** leaves only the innermost loop or switch: a `break` in a switch inside a loop leaves the switch and the loop goes on with the line after it, and a `break` in a loop inside a switch leaves only that loop. The parser records which (`Stmt.ofSwitch`, from its `enclosing` list), so each gets its own explanation (`explain.break`, `explain.breakSwitch`).
- **`continue`** ignores the switch: in a switch inside a loop it leaves the switch too and goes to the loop's next check, skipping any code after the switch, and the explanation says so (`explain.continueSwitch`, added when `Stmt.inSwitch`). `runSwitch` stops a `break` and passes a `continue` or `return` up.
- **The value** must be an `int` or `char` (any expression: `switch (x % 3)`, `switch (arr[i])`, `switch (f(x))`); labels and value are compared as numbers, so `case 65:` matches `'A'`. A `float` is `codeError.switchNotInt`, at run time like the engine's other type errors, and a `"string"` the same from the parser: real C rejects both, and without a check the value would just silently match nothing.
- **Case labels** are integer constant expressions, worked out by `caseValue()` in `parser.ts`: `1`, `'A'`, `-1`, `'a' + 1`, `2 * 3`. A variable or call is `codeError.caseNotConstant`, a float or `"string"` `codeError.caseNotInt`, two labels with one value `codeError.caseTwice` (compared by value, so `case 65:` and `case 'A':` clash), and a second `default` `codeError.defaultTwice`. A `case` or `default` outside any switch is `codeError.outsideSwitch`.
- **The body is one scope,** as in C: a variable declared in one case is there after falling into the next, and is gone after the switch. Code before the first label never runs, but the switch jumps past declarations, so `switch (x) { int y; case 1: y = 3; ... }` works: `declareSkipped()` creates what was jumped past with no value and no step, and reading it before it gets one is the usual `codeError.noValue`.

**Switch visualization** follows `if`: one line per step, highlighted in the editor, with no new UI and no change to `Step`. The steps are: the `switch` line (`explain.switchCheck`, "switch compares grade (2) with its case labels.", which is also where the value's array access and function calls show), then the entry label's line (`explain.caseMatch` or `explain.caseDefault`), then each statement. **A fall-through is its own step on the label it reaches** (`explain.fallThrough`, "There is no break, so the program falls through into case 2. A label is not checked here: the code below it just runs."), so the highlight visibly walks onto the next case. Labels aren't really executed, so this step exists only for teaching; it is the same reason the entry label gets one. Falling into a stack is one step, on its first label, naming them all, and entering a stack highlights the label that matched and adds `explain.caseShared`. With no match and no default there is only the `switch` step, adding `explain.switchSkip`. Running off the end of the last case adds no step, the same as the end of an `if` block.

**Real C rejects a few things here that this version allows or can't run:** a declaration straight after a label (`case 1: int y = 2;`) and a label just before the `}` are allowed, as in C23, though C99/C11 compilers refuse them. Valid C that isn't supported: a `case` inside a nested block, `if` or loop of its switch (Duff's device, `construct.caseNested`), a switch with no `{ }` (`construct.switchNoBraces`). `case sizeof(int):` is reported as `codeError.caseNotConstant`, since the sizes live in the interpreter. An array declared with no size and jumped past (`int a[] = {1, 2};`) is not created, so using it after the jump says it isn't declared.

**Pointers (to plain variables; pointers to structs are under "Structs" below):** `int *p;`, `int *p = &x;`, `int *p = NULL;` (also `float *` / `char *`; in `int *p, q;` only `p` is a pointer, as in C). `&x` takes a variable's address, `*p` reads the variable p points to (`y = *p;`, `*p + 1`) and writes it (`*p = 10;`, `*p += 2;`, `(*p)++;`, `++*p;`), which really changes `x`. `p = &y;`, `p = q;` and `p = NULL;` re-point a pointer. Pointers can be compared with `==` / `!=` against another pointer, `&x` or `NULL` (two pointers are equal when they point to the same variable). A pointer only points to a variable of its own type (`int *p = &f` with a float `f` is a `CodeError`, `codeError.pointerTypeMismatch`). **Parsing:** at the start of an operand `*` is a dereference and `&` is address-of; between two operands they are multiplication and (still unsupported) bitwise AND, so `x * *p` works. After the type in a declaration, `*` makes that one name a pointer. Only a pointer's name can follow `*` (`*(p + 1)` is pointer arithmetic), and only a plain variable's name can follow `&`. `NULL` is its own expression kind (also what `time(NULL)` checks for).

**Fake addresses:** every plain variable, pointer and struct variable gets a made-up address when it is declared: the first is `0x100`, each next one is 4 higher (`0x104`, `0x108`, `0x10c`, …) whatever its type, in declaration order across the whole Run (a function's parameters get new addresses on every call, and addresses are never reused). Arrays get no address. The numbers are exported from `interpreter.ts` (`FIRST_ADDRESS`, `formatAddress`). They only appear in programs that declare a pointer: there `Variable.address` is set for every plain variable and pointer, a pointer's `value` is the address it holds (`"0x100"`), `"NULL"`, or `"?"` before it gets one, `Variable.isPointer` marks it, and `Variable.pointsTo` holds its target's address. These are optional fields on `Variable`, so the shape of `Step` itself is unchanged and the hand-authored examples need no edits.

**`%p` in printf:** prints a pointer's value as the same made-up address the Variables panel shows, e.g. `0x104`, so the console matches what is on screen. This is deliberate: it does not imitate any real compiler's `%p` output (glibc and MSVC print it differently, and real addresses look nothing like these anyway). The argument can be a pointer (`printf("%p", ptr)`), an address (`&x`) or `NULL`. A NULL pointer prints `NULL`, the same word its box shows (not glibc's `(nil)` or `0x0`, which could be read as a real address next to `0x100`, `0x104`, …). `%p` with anything that isn't an address (an int, a number, a "text") is a `CodeError` (`codeError.printfPointer`), and a pointer with no address yet is `codeError.pointerNoValue`. `&ptr` (the pointer's own address) would be a pointer to a pointer, so it stays unsupported.

**Pointer runtime errors** (`CodeError`, like an out-of-range index): following a `NULL` pointer (`codeError.derefNull`), a pointer that was never given an address (`codeError.derefUninit`), or a pointer whose variable no longer exists because the block that declared it has ended (`codeError.derefDangling`); `*x` on a non-pointer (`codeError.derefNotPointer`); using a pointer, `&x` or `NULL` where a number is expected, e.g. `printf("%d", p)` or `x = p` (`codeError.pointerAsNumber` / `addressAsNumber` / `nullAsNumber`); storing a non-address in a pointer, e.g. `int *p = 5;` (`codeError.notAddress`); copying or comparing a pointer that has no address yet (`codeError.pointerNoValue`); comparing a pointer with a number (`codeError.pointerCompare`); `&` not followed by a variable name (`codeError.addressOfValue`).

**Pointer visualization:** a pointer is drawn the way textbooks draw it: an arrow from the pointer's box to the box of the variable it points to, so the "points to" relationship is the main thing a student sees, not a number. Each box shows its fake address in its top-right corner, and the pointer's value is that same address, so students can match `p = 0x100` to `x`'s `0x100` label; a `→ x` line under the pointer's value says it in words (screen readers get "points to x"), and a `NULL` pointer says "points to nothing" and has no arrow. The arrows are an SVG overlay in `VariablesPanel`, measured from the real box positions after layout and again on resize: boxes in the same row are joined by a curve through the gap under them, each arrow in its own lane (8, 22, then 15px deep), so two arrows in one row stay apart even where they cross (in programs with pointers the rows get a larger gap for that), boxes in different rows by a curve from one box's edge to the other's. Arrows start with a dot and end with an arrowhead, in the accent color. When a pointer is given a new address the arrow draws itself in (250ms, skipped with `prefers-reduced-motion`), and writing through `*p` highlights the pointee's box (`changed` names the pointee, not the pointer). Explanations say what happened in words: "Create pointer p and point it at x: it holds x's address, 0x100.", "*p follows p to x, which holds 5.", "*p is x, the variable p points to, so this line changes x." A pointer whose target isn't shown in the current function (shadowed, or its block has ended) keeps its value but has no arrow.

**Pointer parameters (pass-by-reference):** a parameter declared `int *a` (also `float *` / `char *`) receives the address passed at the call, `swap(&x, &y)`, not a copy of a value, so `*a = ...` inside the function changes the caller's variable. The argument follows the same rules as `int *p = ...`: `&x`, another pointer, or `NULL`, of the pointer's own type; anything else is a `CodeError` (`codeError.expectsPointer`, or `codeError.pointerTypeMismatch`). The call's explanation says where each pointer points: "Call swap(&x, &y). Inside swap, a points to x (it holds its address, 0x100) and b points to y …". A pointer parameter gets a new fake address on every call, like any parameter. **Passing it on is supported:** a function can hand its pointer parameter to another function (`twice(p)` inside `show(int *p)`), and the inner function's pointer still points to the original variable, however many calls deep (all still non-recursive).

**Caller-variable boxes:** the Variables panel normally shows only the running function's variables, so while `swap()` runs, `main()`'s `x` and `y` wouldn't be on screen for `a`'s and `b`'s arrows to land on. So each step also shows every variable of another (calling) function that a pointer of the running function points to, as an extra box labelled `x · main()` (`Variable.scope = "main()"`), with a dashed border so it reads as "not this function's variable", after the function's own boxes. Writes through `*a` update that box live and highlight it (`Step.changed` names it `"x@main()"`, see `variableKey()` in `types.ts`, so it can't be confused with a local variable that has the same name). These boxes exist only in the steps of that call, up to and including its return / closing-brace step; the very next step is back in the caller, where they are gone and the caller's own boxes show the new values. The two views are never shown at once.

**Structs:** a struct type is defined at the top level, above the code that uses it, as in C: `struct Point { int x; int y; };` (also `int x, y;`). The definition itself is not a step — it only describes the type. **Fields** are `int`, `float` or `char`; a 1D array of one of those with a fixed whole-number size (`int marks[3];`, `char name[20];`, at most 100 elements, else `codeError.fieldArraySize` / `codeError.arrayTooBig`); or a struct defined above it (`struct Date born;` — a nested struct). Each field name once.

- **Variables:** inside a function, `struct Point p;` (plain fields `?`, array fields all 0 like any array), `struct Point p = {1, 2};` (positional, in field order; values are converted to each field's type, and fields left out of the `{ }` are 0, as in C), `struct Point q = p;`, and several in one line. The `{ }` nests: an array field takes its own `{90, 85}` or a `"text"` for a char array, a struct field its own `{ }` or a struct variable, e.g. `struct Student s = {"Ali", {90, 85, 77}, 3.5, {1, 2}};` (`Init` in `parser.ts`, filled by `fillStruct()`).
- **Fields** are reached by a path of `.field`, `->field` and `[i]` (`member` in `parser.ts`, followed by `placeOf()` in `interpreter.ts`), anywhere a plain variable or array element works: `p.x = 5;`, `p.x++`, `s.marks[i] += 2`, `a.born.day`, `students[i].marks[j]`, `printf("%d", p.x)`, `scanf("%d", &students[i].gpa)`. A char array field is text like any char array: `printf("%s", s.name)`, `puts(s.name)`, `scanf("%s", s.name)`, `strcpy(s.name, "Ali")`, `strlen(s.name)`.
- **Arrays of structs:** `struct Student group[3];`, `struct Point pts[] = {{1, 2}, {3, 4}};` (one `{ }` or struct variable per element; elements and fields left out are 0). `group[i]` is a whole struct (`group[i] = s;`, `struct Student t = group[0];`), `group[i].gpa` one field. Like any array, one is passed to a function by reference: `float average(struct Student list[], int n)` reads and changes the caller's elements. The C shortcut that leaves out the inner `{ }` (`struct Point pts[2] = {1, 2, 3, 4};`) is valid C but rejected with `codeError.structArrayInit`, which asks for one `{ }` per element: it is hard to read and almost always a mistake in beginner code.
- **Pointers to structs:** `struct Point *p = &a;` (also `NULL`, `p = &b;`, `p == q`, `%p`), with the same fake addresses, rules and runtime errors as pointers to plain variables. `p->x` (and the long form `(*p).x`) is the field `x` of the struct p points to; each line that uses one adds "p->x is the field x of a, the struct p points to." (`explain.arrow`). `*p = b;` copies b into the struct p points to. A function can take one, `void raise(struct Student *s) { s->gpa += 0.5; }`, called as `raise(&a)`: it changes the caller's struct, shown as the dashed `a · main()` box with only the written field highlighted (`Step.changed` names `"a@main().gpa"`).
- **Functions:** a struct parameter, `void show(struct Point p)`, gets a **copy** of every field (array fields and nested structs included), so changing it inside doesn't change the caller's struct; the call's explanation says so (`explain.paramStruct`, `explain.structByValue`). A function can return a struct, `struct Point make(int x, int y) { ... return p; }`, and the caller gets a copy: `struct Point a = make(1, 2);` / `a = make(3, 4);` (`explain.declareStructFromCall` / `explain.structFromCall`).
- **Copying:** `p2 = p1;` (and `struct Point q = p;`, `students[i] = s;`, `*p = s;`) copies every field, array fields and nested structs included, so the two stay separate afterwards — real C value semantics; the explanation says so ("q has its own fields, so changing q later doesn't change p"). Only two structs of the same type can be copied.
- **Errors** (all `CodeError`): an unknown field (`codeError.noField`, "struct Point has no field named z. Its fields are x and y."), a struct type that isn't defined above (`codeError.unknownStruct`, which also covers a struct that contains itself, as in C), a field read before it has a value (`codeError.noValue` naming `p.x`), a whole struct where one value is expected, e.g. `printf("%d", p)`, `p + 1`, `p++`, `*p`, `students[0]` (`codeError.isStruct`), a function's struct result used as a number (`codeError.callIsStruct`), `p = 5` (`codeError.structAssign`), copying a different struct type (`codeError.structTypeMismatch`), `.` on a non-struct (`codeError.notStruct`), `.` on a pointer to a struct (`codeError.dotOnPointer`, "use ->"), `->` on anything but a pointer to a struct (`codeError.arrowNotPointer`, "use a dot"), an index outside an array field or array of structs (`codeError.indexOutside` naming e.g. `s.marks`), passing a non-struct or a different struct type (`codeError.expectsStruct`, `codeError.expectsStructArray`), returning one (`codeError.returnStruct`), too many initializer values (`codeError.tooManyFieldValues`, `codeError.tooManyValues`), an array field given a single value (`codeError.arrayFieldInit`), and in the definition: a repeated field, a field with `= value`, an empty struct, the same struct defined twice.
- **Type impact:** `Variable` has three optional fields: `structType` ("Point"), `fields` (`FieldView[]` in declaration order; a struct field has its own `fields`) and `length` (for an array of structs); a struct's `value` is a one-line summary like `{x = 1, y = ?}` (the way a debugger prints a struct). `Step.array` can also be a `StructArrayView` (`kind: 'structs'`, see `isStructArrayView()` in `types.ts`); the hand-authored examples never produce one and needed no edits. Writing one field puts `"p.x"` in `Step.changed` (`fieldKey()` in `types.ts`), or `"p.born.day"` for a nested one; writing one element of an array field names the field (`"s.marks"`), and anything inside an array of structs names the array (`"students"`), the same way `arr[i] = 1;` names `arr`. Declaring or copying a whole struct puts `"p"` (or `"p.born"` for a whole struct field). A struct variable gets one fake address (the next 4 higher, like any variable); its fields have none of their own, and an array of structs has none, like any array.

**Struct visualization:** a struct variable is one box in the Variables panel, titled `p : struct Point` (the full C type name, so students see what they have to write), with its fields stacked inside it as labelled rows — field name on the left, value on the right, separated by thin lines. An array field's row shows its values (`[90, 85, 77]`) and a char array field its text (`"Ali"`); a struct field's row holds its own bordered rows, indented under its name, so nesting reads the way the code is written. This is deliberately unlike the array view, which is a horizontal row of same-typed cells numbered by index: a struct's parts are told apart by name, not position. When one field is written, the struct's box gets the accent border and only that field's row is tinted (`accentTint`) and its value pops in (for a nested field, only the inner row); when the whole struct changes (declared or copied), the whole box is tinted like any changed variable. A caller's struct shown while a function changes it through a pointer gets the dashed border, like any caller's variable. Field rows use `<dl>`/`<dt>`/`<dd>`, and only existing token pairs (`textMuted` on `panel`, `textMutedOnTint`/`text` on `accentTint`), so contrast is unchanged in both themes.

**Array field and array-of-structs visualization:** indexing an array field (`s.marks[2]`, `students[1].marks[0]`) shows that field in the array view as an ordinary 1D array named by its path (`Array s.marks`), with the element highlighted, because the field is the array being indexed. An array of structs gets its own array view (`StructArray` in `ArrayVisualizer.tsx`): a horizontal, wrapping row of elements numbered `[0]`, `[1]`, … underneath like a 1D array's cells, where each element is a small box of `field  value` rows, the same rows as a struct's box. That combines the two existing conventions: position is still read along the row, and each element's parts are still told apart by name. The element the line uses gets the accent border; if the line uses one of its fields (`students[i].gpa`), only that row is tinted, and if it uses the whole element (`students[i] = s;`), the whole element is tinted — the same rule as a struct's box. The loop check highlights the element and field its body uses first, as for number arrays. A nested struct field is shown in an element as a one-line summary (`{day = 1, month = 2}`). In the Variables panel an array of structs is one box titled `students : struct Student[3]` whose value only sums it up (`[{…}, {…}, {…}]`), since printing every field of every element there would push everything below it off screen; the array view shows the elements.

**`char` and text (strings):** a `char` is stored as its character code (a small whole number, `'A'` is 65) and shown in quotes (`'A'`). Char literals take one character in single quotes, or one of the escapes below; only ASCII characters fit (anything else is a `CodeError`). Arithmetic on a char gives an int, like C (`c + 1`), and assigning back stores a char again, so `c++` turns `'A'` into `'B'`. `%d` prints a char's code, `%c` its character. Text lives in `char` arrays: `char name[20];`, `char name[] = "hello";` (size 6), `char name[10] = "hi";`, or `{'h', 'i', '\0'}`. Double-quoted string literals are only allowed as printf/puts arguments, as arguments of the `<string.h>` functions and as a char array's initializer — not assigned with `=` later (`codeError.assignString`, which points to `strcpy`). Individual characters are read and written with `name[i]`. `%s`, `puts(name)` and `scanf("%s", name)` work on a 1D char array named on its own. In the Variables panel a char array shows as its text (`"hello"`); in the array view (`ArrayView.chars`) each cell shows one character, `\0` cells are dimmed, and the heading adds the text the cells spell out (`Array name = "hello"`).

**Escape sequences:** `\n` (10), `\t` (9), `\r` (13), `\\` (92), `\'` (39), `\"` (34) and `\0` (0) work the same in char and string literals (`readEscape()` in `lexer.ts`). Anything an eye can't read is always shown as its escape, never as blank space or a bare code, wherever a char or text is displayed: `charText()` for a `char`'s value, array cells and the array heading (`'\t'`), `quoteText()` for text in the Variables panel, explanations and errors (`"a\tb"`), and the `print` explanation. The Console alone gets the real character, so `\t` jumps to the next tab stop there; `\r` has no effect on what's shown, because the Console is a text panel, not a terminal, so it doesn't send the cursor back and overwrite the line. A `\0` inside a string ends the text, as in C: `printf("a\0b")` and `puts("a\0b")` print only `a`, and anything after the `\0`, placeholders included, is ignored (`upToTerminator()` in `parser.ts`), so `printf("a\0%d", x)` is `codeError.printfCount`. `char s[] = "a\0b"` keeps every byte (4 elements, the array view shows them all), and its text is `"a"`. Every other escape (`\a`, `\b`, `\f`, `\v`, `\x41`, and octal such as `\101`) is an `UnsupportedConstructError` (`unsupported.escape`). That includes `\0` followed by a digit from 0 to 7: `"\012"` is an octal new line in C, and reading it as `\0` and then `12` would be silently wrong.

**The `\0` terminator is modelled explicitly, as in real C** (a deliberate teaching choice): a string literal stores its characters *plus* a `\0`, so `char s[] = "hi"` has 3 elements and `char s[2] = "hi"` is a `CodeError` (`codeError.stringTooLong`) instead of silently dropping the terminator. An uninitialised char array starts as all `\0` (shown as such, the way int arrays show 0). `%s`/`puts` read up to the first `\0`; a char array with no `\0` at all is a `CodeError` (`codeError.noTerminator`) rather than C's undefined read past the end. `scanf("%s")` needs room for the word plus its `\0` (`codeError.scanfTooLong`). Explanations always mention the `\0` ("3 characters, then \0 to mark where the text ends").

**Not supported:** pointer arithmetic (`p + 1`, `p++`, `*p++`, `p += 1`, `<`/`>` on pointers), pointers to pointers (`int **p`), pointers to arrays or array elements (`&arr[i]`), arrays of pointers (`int *p[3]`), functions returning pointers, `char *s = "text"`, `malloc`/`free`, function pointers, `if (p)` / `!p` truthiness on a pointer (write `p != NULL`), these struct features (see "Structs" above) — pointers to fields (`&p.x`, `&p->x`), pointers to elements of an array of structs (`&students[i]`, like `&arr[i]`), arrays of structs inside a struct (`struct Date dates[3];`), 2D array fields and 2D arrays of structs, pointer fields (so no linked lists), a field straight from a call (`make().x`), functions returning a pointer to a struct, structs defined inside a function, global struct variables, designated initializers (`{.x = 1}`), `sizeof` on a struct, `typedef struct`, `union`, `enum` and bit-fields — 3D+ arrays, recursion, a `case` inside a nested block of its `switch` and a `switch` with no `{ }` (see `switch` above), `double`, casts, `?:`, bitwise operators, `#include`s other than `<stdio.h>`, `<stdlib.h>`, `<time.h>`, `<ctype.h>` and `<string.h>`, any library function besides `printf`/`puts`/`scanf`/`rand`/`srand`/`time(NULL)` and the `<ctype.h>` and `<string.h>` functions above (e.g. `malloc`, `atoi`, `sqrt`, `strncmp`, `strstr`, `sprintf`, `memset`, `difftime`, `isalnum`), using what `strcpy`/`strcat` give back, `sizeof` on pointers, structs, expressions or array parameters (see `sizeof` above), `scanf` placeholders other than `%d`/`%f`/`%s` (so no `%c` in scanf), `printf`/`puts`/`scanf` used inside an expression, 2D char arrays as lists of strings (they work cell by cell only), and printf precision placeholders like `%.2f`. These raise a specific `UnsupportedConstructError` naming the line and the construct.

**scanf input (upfront, not interactive):** the trace is computed in one shot, so `scanf` can't pause and wait for typing. Instead, whenever the editor's code contains `scanf`, the Playground shows an **Input** field under the editor (`input` in `playgroundStore`). The user types all values there, space-separated, in the order the program's `scanf` calls will *run* — run order, not line order (a `scanf` inside a loop takes one value per iteration; `scanf("%d %d", &a, &b)` takes two, left to right). In a call that reads several values, each read's error is wrapped in `codeError.scanfValue` ("Value 2 of 2 in this scanf call: …") so the user knows which one failed. `runUserCode(code, input)` splits it on whitespace and each `scanf` takes the next value (a `%s` takes one word, so a name with a space in it is two values). Too few values raises `CodeError` `codeError.scanfNoInput`, which says the program is waiting for input, that the Input field under the editor needs values, and gives the field's placeholder format as an example; `handleRun` then scrolls to and focuses the field, first restoring a maximized panel, which would hide either the field or the error box. Stacked, the field goes to the top of the screen rather than the middle, so the error box under it is on screen too. Check never reads the Input field (each test case brings its own values), so there the same error only means the program reads more values than the test gives: `CaseDetails` words it with `check.scanfNoInput` (found through `missingInputPhrase()` in `errors.ts`), which says the Input field can't change this, and Check doesn't scroll to the field. A value that isn't a valid int for `%d` / number for `%f`, or a `%d`/`%f` that doesn't match the variable's type, is also a `CodeError`. Extra values are ignored.

**Runtime mistakes** in otherwise-supported code (division by zero, out-of-range array index, following a NULL or unset pointer, a runaway loop) raise a separate `CodeError` with `{ line, message }` — these are bugs in the user's program, not missing language features, and are reported differently in the UI.

`runUserCode` never throws to its caller and always returns `{ steps }` or `{ error }`. Programs are capped at 1000 steps (`MAX_STEPS`) so an infinite loop can't freeze the page: every loop iteration emits at least its loop-check step, so even `while (1) {}` with an empty body reaches the cap and stops with `codeError.stepLimit`. Check goes through the same `runUserCode`, so it is capped too.

**Translation (UZ/EN/RU):** step explanations and error messages are translated like the rest of the UI. The engine and the example files never build finished sentences. They produce a `Phrase` (`src/engine/types.ts`): a translation key from `src/i18n/translations.ts` plus the values for its `{placeholders}`. This covers `explain.ts`, the `trace.step(...)` calls in `src/data/examples/`, and `CodeError`/`UnsupportedConstructError`. The UI puts a Phrase into words at render time with `phrase()` from `useTranslation()`, so switching language updates what is already on screen. Variable and array names, numbers and code fragments (`arr`, `i`, `4 + 8`) are passed in as values and stay untranslated. A new explanation or error template needs a key in all three languages. The example C code itself is not translated.

**Run button behavior:** if the editor still holds a built-in example's code unchanged, Run replays that example's hand-authored trace exactly as before (fast, guaranteed-correct). The moment the code is edited, Run calls `runUserCode` instead.

---

## Problems (Masalalar)

The Problems tab (`src/features/problems/ProblemsScreen.tsx`) lists each topic with its problems as cards (title, difficulty badge, kind badge, the statement's first paragraph). Each card is a link to `/problems/<slug>`, which opens it in the Playground (see "Routing"), the same way Examples work, so there is one workspace and one editor (see "Organizing the list" below for folding, progress, search and the random problem). With a problem open, `PlaygroundScreen` shows `ProblemPanel` above the two panels: an "All problems" button back to the list, the title, kind, difficulty and topic, the statement, and the **Check** (*Tekshirish*) button. Check is separate from Run: Run and the step controls trace the student's code as usual, so they can debug a failed Check.

**Check** (`checkSolution` in `src/features/problems/checkSolution.ts`) runs the editor's code with `runUserCode(code, input)` once per test case — the same call and the same input format Run uses for the Input field, so there is no separate input path — and compares the last step's Console output with `expectedOutput`. Spaces at the end of a line and trailing blank lines are ignored (a beginner can't see them in the Console). The result box itself is a plain bordered panel; **only its summary line is tinted** — green (`success` border, `successTint`, a check mark) on a pass, red (`error`, `errorTint`, a cross) on a fail — so several failing cases don't read as a wall of red. A failed case is one compact line: "Your output: `4`  Expected output: `15`" with each output as inline code (a multi-line output keeps its line breaks), then the first line that differs in muted text. No output at all is said in plain muted words ("Nothing was printed"), never in a bordered box that could look like a field to fill in. A program that stops with an error shows the error and its line instead. A failed Check ends with a muted hint to press Run and step through.

**One test case vs several:** with one test case the box shows that case's compact line directly. With several, the headline counts them ("2 of 3 tests passed." / "Correct! Your program passed all 3 tests.") and each case gets its own row, separated by thin `border` dividers on the plain panel: a check mark or cross, "Test 2: failed", and its input; a failed case's row adds its compact line underneath, indented past the icon, so the student sees which input broke their solution. Rows get no colored fill and no left-border accent (that is reserved for the current code line) — the icon and the words tell them apart. When every case stopped with the same error (e.g. a missing semicolon, which doesn't depend on the input), that error is shown once, like a single case.

**"Run with this input":** a failed case that has a non-empty `input` gets a small link-style action at the end of its compact line — a play icon and the word "Run" (`button.run`) in `accentText`, with the full "Run with this input" (`check.runWithInput`) as its accessible name and tooltip; its touch area is 44px tall but overlaps the lines around it, so the row doesn't grow. It puts that input in the Input field and presses Run — `setInput(input)` followed by `PlaygroundScreen`'s own `handleRun`, the exact path a student typing the values and pressing Run takes (same trace, same missing-input handling, same folding of the Input field into its summary). Side by side, it then scrolls the editor and Execution panels into view, since they sit below the result box; stacked, `handleRun` already scrolls to the Execution panel. It is never shown on a passed case, on a case without input, or when the same error is shown once for all cases. After an edit, the result stays but gets the dashed stale outline and a "press Check again" note, like a stale trace. The pass/fail meaning is carried by the icon and the words, never by color alone.

**No tracking:** problem attempts and results are never sent anywhere, and Check sends no analytics event. Feedback is instant and in the browser only. The one thing saved is the badges below and the ids of the problems passed, in this browser's localStorage, plus the editor's code (see State Management Rules), which is never sent anywhere — not the attempts.

**Telegram link:** under every problem's statement, `ProblemPanel` shows a muted "Have a question?" (`problem.question`) followed by an `accentText` link "Ask in the Telegram group" (`problem.askTelegram`) that opens the teaching group's chat in a new tab (with an sr-only `link.newTab` note). The URL is the single constant `TELEGRAM_GROUP_URL` in `src/constants/links.ts` — change it there and nowhere else. (Learn has no per-lesson blocks, so the link is only on problems.)

**Organizing the list:** everything here is local to this browser, and sends nothing anywhere.

- **Collapsible topics:** each topic's heading is a button (`aria-expanded`, a chevron, 44px tall) that folds its problem cards. All topics start open. The folded ones are `collapsedTopics` in `settingsStore`, saved as a JSON array in `livecode.collapsedTopics` with the same safe reads and writes as the other preferences; unknown or unreadable saved values are ignored. This is the one fold that survives a reload, because it is the student's own arrangement of a long list, not a state of the current program.
- **Progress:** the heading shows "2 / 4 solved" (`problems.progress`), counted from `passedProblems` in `badgesStore` (see "Badges" below): that topic's problems whose id is in the list. So it always counts the whole topic, even while a search shows only part of it. It goes up on the Check that fully passes and never down: editing the code later doesn't unsolve a problem. Passes from before `passedProblems` existed were never recorded per problem, so they can't be counted (a student can have `firstSolve` and "0 / 4 solved"); they count once that problem is passed again.
- **Search:** a text input above the topics filters by title in real time (component state, so it clears on leaving the section). It looks at the title as shown, in the active language, and never the statement. `normalizeForSearch()` in `src/features/problems/problemList.ts` applies one rule in every language: case is ignored, spaces around the text are ignored, the apostrophe forms used for Uzbek `oʻ`/`gʻ` (`' ʻ ʼ ‘ ’`) are equal, and `ё` equals `е`. A topic with no matches is hidden; with none at all, a `problems.noMatches` message shows. A search looks inside folded topics too: while it is active every shown topic is open and its heading button is disabled, and the saved folds come back unchanged when the search is cleared.
- **List order and "Next problem":** the list's order (topics in `problemTopics` order, easiest first within a topic) is `inListOrder()` in `problemList.ts`, the one place it is defined. After a Check that fully passes, and while the code is unchanged since, the result box ends with a primary "Next problem →" (*Keyingi masala →*, `problem.next`) button that goes to `nextProblem()`, the problem after this one in that order (across topics too). The last problem has none. It ignores the search, the folds and what is already passed.
- **Random problem:** the "Random problem" (*Tasodifiy masala*) button calls `loadRandomProblem()`, which uses `pickRandomProblem()` (`problemList.ts`): an even random pick among all problems not in `passedProblems`, ignoring the search and the folds. With every problem passed it picks among all of them and sets `allProblemsSolved`, and `ProblemPanel` says so (`problems.allSolved`) above the statement — there, not on the list, since loading a problem leaves the list.

**Badges (local only):** `src/store/badgesStore.ts` holds two badges and the list of passed problems, saved in localStorage with the same safe `try`/`catch` reads and writes as `settingsStore` (without localStorage they still work until a reload). There is no account and no backend: badges belong to this browser on this device, and both places that show them say so (`badges.deviceOnly`, "These badges are saved on this device only").

- `firstSolve` — "First correct solution" (*Birinchi to'g'ri yechim*): the first Check that passes every test case of any problem.
- `activeDays` — "7 days of practice" (*7 kunlik faollik*): fully passing Checks on `ACTIVE_DAYS_GOAL` (7) different calendar days, **not necessarily consecutive** (a deliberate choice: classes meet a few times a week, and a streak that resets on a missed day would punish exactly the students who most need encouragement).

The only input is "did this Check fully pass": `check()` in `playgroundStore` calls `recordPass(problem.id)` when `checkResult.passed`, and nothing else is tracked. Storage is three JSON string arrays: `livecode.badges` (unlocked badge ids), `livecode.passDays` (the student's *local* calendar dates, `"2026-10-24"`, each once — `localDate()`, not `toISOString()`, which would give the UTC date) and `livecode.passedProblems` (the ids of the problems passed, each once, which the Problems section's progress and random problem read). `recordPass()` returns the badges that pass newly unlocked; the store keeps them as `newBadges` (cleared when a problem or example loads), and the Check result box announces them below its rows ("New badge: …", same `BadgeIcon` and the device-only note), inside its existing `role="status"`, so a badge appears exactly once. The Problems section shows every badge in a `BadgeShelf` panel under its intro: unlocked badges get the passed-Check tokens (`success` border, `successTint`, `successText` icon and "Unlocked"), locked ones a dashed `borderStrong` outline with `textMuted` text, and a locked `activeDays` shows its progress ("3 of 7 days"). No leaderboard, no profile, nothing sent anywhere.

---

## UI Implementation Rules (VERY IMPORTANT)

A reference design already exists (the approved LiveCode mockup). Match it **exactly**:

- Background: white (`#FFFFFF`). Borders: `#E3E6EA` (default), `#CFD4DB` (strong).
- Accent: blue `#2E5BFF`, hover `#1E40D8`, tint `#EDF1FF`.
- Disabled buttons: a disabled primary `Button` drops its blue and looks exactly like a disabled secondary one (`panel` fill, `borderStrong` border, `text` color, `opacity-40`), so a blue button always means it can be pressed. Both states keep the same size (the primary has a transparent border). Set in `src/components/Button.tsx`.
- Text: `#15181D` (primary), `#667085` (muted), `#9AA1AC` (faint).
- Semantic: Error `#EF4444`, Warning `#F59E0B`, Success `#10B981`, Info `#8B5CF6` — from the LiveCode design system. Use **Error** for the `CodeError`/`UnsupportedConstructError` box (border and/or icon/text accent); don't reuse the neutral `borderStrong`/`text` tokens for errors now that a real error color exists in the palette.
- Fonts: **IBM Plex Sans** for UI text, **IBM Plex Mono** for code, variables and console output.
- Card / panel radius: `10px`.
- The currently executing line gets a 3px accent-blue left bar + light blue background tint (in the dark code editor, a lighter blue: see below), plus a debugger-style arrow in the gutter left of its line number (in the error color on the line a Run stopped on, and not shown at all while the highlight is stale). This is the *only* place a left-border accent is used on a light background — never add decorative left-border accents to ordinary cards.
- Layout: two panels (editor left, visualization right) in a flex row with `gap`, wrapping to a single column under roughly 1000px total width.

### Execution panel layout

Top to bottom: the header, then a **pinned part** (step buttons and speed, the stale note, the error box, the progress bar, the step explanation), then a **scrolling part** (Variables, loop tracker, array view, Console). This order replaces the earlier one, which had Variables above the explanation.

Why: a student has to see the current line, the explanation and Next on every step, so those can never scroll away. Variables, the array and the Console are secondary here and may take a small scroll inside the panel. With Variables on top, each new row of boxes pushed the explanation further down, and with one page-long panel, scrolling down to follow the code moved Next off screen, so a student scrolled down to read and back up to click. Measured on a 1093×520 window (a small laptop at about 125% zoom), that was 35 manual scrolls over a 53-step, 31-line program; with this layout it is 0.

- **Side by side (`min-[1000px]`):** the panel is `sticky top-4` with `max-h-[calc(100dvh-2.5rem)]`, which is the 1rem above it plus `main`'s 1.5rem of padding below it, so it stays stuck to the very end of the page. Only the page scrolls the code. It keeps stretching with the row (no `self-start`), so with a short program the two panels still end level.
- **The panels fill the screen (side by side):** the page in `App.tsx` is a column at least the screen's height with `main` taking what the header leaves (`flex-1`), and `PlaygroundScreen`'s panels row is `min-[1000px]:flex-1` inside it, so a one line program (or one that stopped with an error) still gets full height panels and the page's scrollbar doesn't come and go between Runs. Never hardcode the header's height for this: it wraps on narrower screens. Stacked, the panels keep their content height.
- **The scrolling part** is a keyboard-focusable `role="region"`, so it can be scrolled with the arrow keys. The pinned part has a `70dvh` limit and scrolls by itself only in the extreme case (a long error, the largest text and a short window), so the part below always keeps some room.
- **The explanation always reserves two lines** (`min-h-[calc(2lh+2rem+2px)]`, which follows the A− / A+ size), so Variables below it don't jump when a step's explanation changes between one and two lines. A longer explanation makes the box grow, and it then stays that tall for the rest of the trace (`useGrowOnlyHeight`, below), so the box costs one jump at most and never shrinks back and forth. It is deliberately not pre-sized to the trace's longest explanation: that kept a rare long one's height on every step, taking room from Variables in the common case.
- **Nothing below the explanation changes size between steps either.** A program with a loop keeps the Loop card on every step (with "No loop is running on this step" outside it, and its bar kept invisible so the card keeps its height), and the canvas and the scrolling part only grow, never shrink, while one trace is shown (`useGrowOnlyHeight`: a box that goes away, or a shorter Console on Previous, leaves room instead of pulling things up). A new trace, a new panel width or a new A− / A+ size starts again from the content's own height. Measured over all six examples plus a struct, a late-array and a long-explanation program (231 step transitions), this took the transitions that resize part of the panel from 25 to 6 (at 1280×720), none of them a shrink; the 6 left are a box growing for the first time (a new row of Variables, an array first appearing, a longer explanation). Stacked (900px and a 390px phone) the same holds, and stepping never moves the page or Next there, since everything that grows is below Next.
- **Following the code:** `useFollowCurrentLine` scrolls the page to bring the current line to mid-screen, only when a new step puts it off screen, never on a step whose line is already visible (the rule itself is `lineFollowTarget` in `followLine.ts`). It never scrolls above the panels' top, so once the panel has stuck, Next stays under the cursor. The wheel or a finger stops the animation. Run always starts Auto Play, so scrolling during Auto Play has to keep working: the page keeps up with a line that was on screen until now, and leaves alone one that wasn't, since then the student has scrolled away to read something. Nothing follows while the trace is stale, or while the editor is hidden by a maximized Execution panel.
- **Following the change, in the scrolling part only:** `useFollowChange` keeps a step's changed variable box, highlighted array cell or new Console output in view (each is marked `data-step-change`; for the Console that is the end of its text, so the newest output shows however long it gets). It only ever sets that area's own `scrollTop`, never `scrollIntoView`, which would move the page too, so it can't move Next, the explanation or the page. It moves only when the change is out of view, and as little as possible (`changeScrollTarget`). When a step's items don't all fit, it drops them from the front (`spanToShow`), so the Console wins, then the array's cells, over a Variables box above them. Stacked, the area has nothing to scroll, so it does nothing.
- **It doesn't fight a student reading the Console.** It remembers where it last left the area, and if the student has moved more than a nudge (`isNearFollowed`, 24px) from there, or at all to the very end of the area, it leaves them alone, also when they press Next, since watching output build up is one reason to be down there. It compares positions on purpose: "can the last change still be seen?" fails, because from the Console at the bottom the array above it often still can be. Scrolled-away is remembered between steps and is checked on every step, because content can shrink under the student (a loop's tracker disappearing, a call swapping the Variables) and the browser then moves `scrollTop` by itself, which isn't them coming back. For a student who hasn't scrolled away, the same shrink lowers the remembered spot, so the content growing back isn't taken for them leaving. It ends when they scroll back near that spot (only their own scrolling counts: sitting still while the Console grows doesn't), or at a new Run or Reset. This is deliberately stricter than the line following, where Next always follows: the Console is below the changes it would be scrolled away from, while the code is the thing a step is about.
- **Do not** scroll the explanation into view on each step (it makes the page jump and doesn't help with Next), and don't make Variables collapsible (it adds clicks and hides what students are there to watch). Both were considered and rejected.
- **Stacked layout (under 1000px) and phones are intentionally deferred.** Nothing is sticky there, there is no inner scrolling and the page doesn't follow the line, because Next sits under the editor and following would move it away. The new order does apply there, since it is the same markup. This still needs its own solution, such as a fixed bottom bar with Next and the explanation: on a 390×750 phone, the line and the explanation fit on screen together on only 13 of 59 Bubble Sort steps.

### Code editor panel — dark, VS Code–style

The code editor panel is the one exception to the white-background rule: it is a **dark terminal-style panel**, not a light card.

- Editor background: dark (near-black, e.g. a VS Code–Dark-like `#1E1E1E`–`#1E1E2E` range) — pick one value and use it consistently via a `codeMirrorTheme.ts` CodeMirror `Extension`, not Tailwind classNames (per the Style Exception Rules below).
- Code is syntax-highlighted like a real editor: keywords, types, strings, numbers, comments and function names each get a distinct color (a VS Code Dark+–like palette), not a single flat text color.
- The current executing line's highlight adapts to the dark background (a lighter/translucent overlay row, not the light-mode accent tint) but keeps the same 3px blue left bar so the "current line" affordance stays consistent with the rest of the app. The bar and the gutter arrow use a lighter blue than the accent (`execMarker`, `#6886FF`, 4.18:1 on the line), because the accent itself is only 2.63:1 there, under the 3:1 a graphic needs.
- Line numbers are dimmed against the dark background, same role as in light mode.
- Everything else in that panel's header (title, scope badge, language selector, Reset/Run buttons) stays on the existing white/light styling — only the code surface itself goes dark.
- Everything outside the editor panel (nav, visualization panel, Examples, Learn) stays on the light palette above — this is scoped to the editor only.

Do not approximate spacing, colors, or type scale — use the exact values above. If a new screen has no reference yet, ask before inventing a look for it rather than guessing.

---

## Styling Rules

Use Tailwind utility classes strictly. This project is on Tailwind v4, which keeps its color tokens in CSS rather than a JS config — the palette above lives in `src/theme/colors.css` as named tokens (`accent`, `accentDark`, `accentTint`, `border`, `borderStrong`, `text`, `textMuted`, `textFaint`, `textMutedOnTint` (captions on an `accentTint` background, where `textMuted` falls below 4.5:1), `error`, `errorTint`, `success`, `successTint`, `successText` (text and icons on `successTint`: the success green itself is only 2.34:1 there, so it is used for the border only), `scrim` (the dimmed page behind the onboarding tour's card); add `warning`, `info` and their tints there the same way when something first needs them) and are reference by name everywhere — never repeat a raw hex value in a component.

### Style Exception Rules

| Component / Scenario | Why | Use instead |
| --- | --- | --- |
| CodeMirror editor theme (including the dark syntax-highlighting palette) | Theming is done via `EditorView.theme()` / `HighlightStyle`, not `className` | A `codeMirrorTheme.ts` file building a CodeMirror `Extension` from the same color tokens |
| Framer Motion `animate`/`transition` values | These are JS values, not classNames | Pass values pulled from the same tokens into the Framer Motion props |
| Progress bar width, dynamic highlight position | Computed at runtime | Inline `style` for that one computed value only — Tailwind for everything static around it |

Otherwise, always stick to Tailwind utilities.

---

## State Management Rules

Use Zustand for the playground state described above. Use local state for temporary, non-shared UI state. Playground state is not persisted, except the editor's code: `playgroundStore` saves it under `livecode.code` 500 ms after the last edit (and right away on `pagehide`), with the open problem's id (`livecode.problemId`) or the loaded example's id (`livecode.exampleId`), saved right away when either changes. A reload reopens that problem (its statement, Check and "press Run" step) or example with the saved code, on its first step; an id that no longer exists is ignored. Code that differs from the loaded example is titled "My code" (`example.user.title`) instead of the example's name, both in the editor's heading and in the browser tab's title on an example URL (`useIsOwnCode()`, read by `EditorPanel` and `useDocumentTitle`). Every localStorage key uses the `livecode.` prefix; `src/lib/migrateStorage.ts` (imported first in `main.tsx`) moves values saved under the old `codevision.` prefix to their new names once, without overwriting a `livecode.` value. The other things saved to localStorage are user preferences in `settingsStore`: theme, language, the Code/Execution split ratio, the step explanation's text size (the A− / A+ buttons in the Execution panel's header — there, not in the navbar, because they only change that panel's explanation), the Auto Play speed (0.5× / 1× / 1.5× / 2× next to the step controls), and the folded topics on the Problems screen — plus the unlocked badges, the dates of fully passing Checks and the passed problems' ids in `badgesStore` (see "Organizing the list" and "Badges (local only)" under Problems).

---

## TypeScript Rules

Use TypeScript strictly. Avoid `any`. The `Step` type in `src/engine/types.ts` is the contract between every file in `src/data/examples/`, the interpreter in `src/engine/interpreter.ts`, and every visualization component — changing its shape means updating all example files and the interpreter in the same change.

---

## Feature Implementation Rules

When the user asks to build a feature:

1. Read this file first.
2. Identify files to change.
3. Keep changes focused.
4. Do not rewrite unrelated code.
5. Follow existing patterns.
6. Ensure the feature works end-to-end (editor highlight, variables, console, controls all stay in sync).
7. Fix errors before finishing.

---

## Animation Rules

Use Framer Motion for:

- a variable value fading/scaling briefly when it changes
- an array cell's background transitioning when it becomes the active index
- a short fade on step change

Keep animations short (150–250ms) and skip them when the user's system has `prefers-reduced-motion` set.

That rule covers **UI transitions and feedback** (state changes, hover, step transitions). **Decorative, attention-drawing micro-animations** are a separate, deliberate exception, for an optional or playful element only: today the animated logo (`LogoMark`) and the game-hub link's icon wiggle (`GameLink`, about 0.6s every ~8s). These may run longer and repeat on an interval of seconds, but they must:

- be turned off entirely under `prefers-reduced-motion` (`useReducedMotion()` → no `animate`), not just shortened, leaving the static look;
- never shift layout: only `transform` (rotate, scale, translate) on an element inside its own box, so nothing around it reflows.

---

## Accessibility Rules

- Text contrast must be at least 4.5:1 against its actual background (3:1 for text 24px and larger) — check this with a real WCAG contrast calculation from the rendered colors, not by eye, in both light and dark mode. If a token fails, fix the token (or add a dedicated one, as `accentHover`/`accentText` were added for this reason) rather than leaving it.
- Colors that must be told apart also differ in lightness, not hue alone.
- Use real interactive elements (`<button>`, `<a href>`, `<input>` with a `<label>`) — never a `div`/`span` with `role`/`onClick`.
- Icon-only controls get an `aria-label`.
- Touch targets are at least 44px.
- When a feature changes color tokens or adds new UI, check contrast as part of that feature's own verification step — don't treat it as a separate pass someone else does later.

---

## Code Simplicity Rules

Avoid overengineering. Refactor only when repetition or real complexity appears. This project teaches programming concepts — its own source should be approachable to someone learning React.

---

## Component Creation Rule

Only create reusable components when necessary. Ask if unsure.

---

## Linting and Validation

Run:

```bash
npm run lint
npm run typecheck
npm test
```

Fix errors before calling a feature done. `npm test` (Vitest) covers the interpreter: a simple assignment program, a for-loop with an array, an if/else branch, a function call, and at least one deliberately unsupported construct.

On Windows, run the tests from `D:\codevision` with a capital drive letter: started from `d:\codevision`, every test file fails with "Cannot read properties of undefined (reading 'config')" (Vitest loads two copies of itself).

---

## Communication Style

Be concise. Explain what changed and how to test it.

---

## Important Constraints

- No backend and no database in this version. Example programs are static TypeScript data in `src/data/examples/`; user-typed code runs entirely client-side through the interpreter in `src/engine/`.
- C execution is a real in-browser interpreter for the documented subset (see "The Interpreter" above) — not a real C compiler, and not server-side execution. Do not add a WASM compiler, a backend sandbox, or a third-party code-execution API without asking first.
- Do not add any new npm package (editor, animation, state, parsing, or otherwise) without asking first and explaining why.

---

## Agent skills

Declined: react-router

---

## Final Reminder

Before every feature implementation:

- Read this file
- Match the reference design exactly when one exists
- Build clean, simple, teachable code
- Run lint + typecheck + test before calling the feature done