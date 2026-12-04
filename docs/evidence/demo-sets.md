# Demo set 1 · Name a programming language.

**Jason’s review draft, December 2, 2026.** The bank has 170 distinct scoring answers. Jump to [Base camp · 10](#base-camp), [Ridge · 30](#ridge), [Summit · 60](#summit) or [First ascent · 85](#first-ascent). To give feedback in chat, name the language and the change, for example `Scratch → 10` or `add an alias for R`. The JSON can already run one round through the existing server. [Playable pack](../../content/packs/professor-demo.json)

### Three calls for the first playtest

- **What counts?** SQL, shell scripting, assembly, block-based languages, hardware description languages and esolangs count. HTML, CSS, JSON, React, Node.js and bare database product names miss. TeX and XSLT count because they can express programs. A generic family answer can lock in, so a student can say “Assembly” without naming an instruction set.
- **What deserves more points?** Try thinking of three answers before scrolling. Python earns 10, Scratch 30, Brainfuck 60 and APL 85. Would someone in this class volunteer Brainfuck before MATLAB? Would a professor who teaches Scheme expect it to be worth 60? The target is what comes to mind under the timer.
- **Which distinctions matter?** Python versions and MicroPython share credit. Classic VB and VB.NET share credit. VBA is distinct. Lua and Luau are separate languages. These are proposed scoring choices. Flag a missing answer, an unfairly rewarded spelling or a near-synonym with a different score.

### What the Krillion archive shows

| Archived round | Size | Examples and takeaway |
| --- | ---: | --- |
| Programming languages, July 25 | 78 | Java scored 10, C++ 30, Brainfuck 15 and APL 100. Only three entries earned 10, while 34 earned 85. A joke language could be well known enough to receive a special low score. We use our game’s four tiers. [Dive 10, round 5](https://krilliongame.com/krillion-answers/2026-07-25/) |
| Pizza toppings, July 25 | 58 | Cheese scored 10, anchovies 30 and nduja 100. Ordinary and specialist answers can fit the same prompt equally well. [Dive 10, round 3](https://krilliongame.com/krillion-answers/2026-07-25/) |
| Countries ending in “ia”, November 30 | 40 | Australia scored 10, Czechia 85 and Saint Lucia 100. A checkable membership rule can still yield a wide range of rarity. [Dive 138, round 1](https://krilliongame.com/krillion-answers/2026-11-30/) |

The independent archive records historical answer keys. It supplies comparison examples without measuring classroom recall. The game runs from our checked-in pack. [Archive description](https://krilliongame.com/krillion-answers/)

### How to repeat the curation

1. **Build the core from lists you can reconcile.** This bank covers all 100 entries in TIOBE’s November 2026 ranking and 49 eligible rows from the 51-option Stack Overflow survey. HTML/CSS and “Other” fall outside our scope. Several source labels fold into one scored answer. We added named languages from teaching, historical, creative and specialist contexts. The draft covers all 78 spellings in the archived round, plus 92 other canonical answers. There are further real languages outside this finite bank. [TIOBE index](https://www.tiobe.com/tiobe-index/) · [TIOBE catalog](https://www.tiobe.com/tiobe-index/programminglanguages_definition/) · [GitHub Linguist snapshot](https://github.com/github-linguist/linguist/blob/8fdc47f9f55b17350dfbdebf69001acdd87d2b53/lib/linguist/languages.yml)
2. **Use a familiarity measure, then review the mismatches.** The percentages below mean reported use among 14,099 respondents. The starting tiers were 10 points at 20% or above, 30 at 5% to under 20%, 60 at 1% to under 5%, and 85 below 1%. For grouped variants use the broad language’s rate, without adding shares. With no survey rate, TIOBE ranks 1–20 start at 30, ranks 21–50 at 60 and the remaining entries start at 85. A missing survey row means we lack that signal. The review notes identify classroom judgments, including the adjustments for R, MATLAB, Bash and PowerShell. [Stack Overflow 2026, languages used](https://survey.stackoverflow.co/2026/technology/data/languages)
3. **Challenge the result before reusing the recipe.** Ask a few people to give their first guess and one guess they think is clever before showing them the list. Record misses separately from “that should score less.” Verify valid misses against a language source. Group true aliases under a single ID, then send the guesses through the actual server grader. Decide disputed tiers with Jason before using the bank as a template for the next prompt.

### Review bank

The source column gives survey use, TIOBE rank, or the membership reference for an addition. Rank 51–100 is an alphabetical group. Each spelling in an alias cell locks the same answer and score.

#### Base camp

10 points · 8 answers

| Language | Accepted aliases | Source or signal | Review note |
| --- | --- | --- | --- |
| C | ANSI C, C99, C11, C17, C23 | 21.8% · #2 |  |
| C# | C sharp, C-sharp, CSharp, C♯ | 27.1% · #5 |  |
| C++ | CPP, C plus plus, C plusplus, C Plus-Plus, C + +, C++17, C++20, Arduino C++, CUDA C++ | 24.3% · #4 |  |
| Java | — | 27.6% · #3 |  |
| JavaScript | JS, ECMAScript, ECMA Script, ES6, Java Script | 62.0% · #6 |  |
| Python | Python 3, Python3, Python 2, Python2, MicroPython | 58.0% · MicroPython 2.7% · #1 |  |
| SQL | Structured Query Language | 58.4% · #8 |  |
| TypeScript | TS, Type Script | 43.8% · #41 |  |

#### Ridge

30 points · 14 answers

| Language | Accepted aliases | Source or signal | Review note |
| --- | --- | --- | --- |
| Assembly | ASM, Assembly language, Assembler language, x86 assembly, ARM assembly, MIPS assembly, RISC-V assembly, 6502 assembly | 7.2% · Assembly language #17 | A likely answer from a systems or architecture course. |
| Bash | Bourne Again Shell, Bourne-Again Shell, Bash script | #51–100 | Common in a CS terminal. The survey bundles all shells together. |
| Go | Golang | 16.5% · #10 |  |
| Kotlin | — | 10.8% · #33 |  |
| Lua | Lua 5 | 9.4% · #32 |  |
| MATLAB | — | 3.6% · #16 | Likely to come to mind in engineering or numerical coursework. |
| PHP | PHP Hypertext Preprocessor | 17.7% · #12 |  |
| PowerShell | Power Shell, pwsh, Windows PowerShell | 24.6% · #51–100 | Widely used, but a less obvious first guess in a mixed CS class. |
| R | R language, R programming language | 4.5% · #7 | A familiar data-analysis answer. |
| Ruby | — | 5.8% · #30 | Recognizable mainstream language. |
| Rust | Rustlang | 18.0% · #11 |  |
| Scratch | Scratch 3, Scratch 3.0, MIT Scratch | #14 | A likely answer from a first programming class. |
| Shell script | Shell, Shell scripting, Unix shell, Shell language | Bash/Shell (all shells) 51.3% | A shell family was surveyed together. A generic shell guess earns the same as Bash. |
| Swift | — | 5.9% · #18 |  |

#### Summit

60 points · 53 answers

| Language | Accepted aliases | Source or signal | Review note |
| --- | --- | --- | --- |
| ABAP | Advanced Business Application Programming | #25 |  |
| Ada | — | 1.2% · #28 |  |
| BASIC | Beginner's All-purpose Symbolic Instruction Code | TIOBE catalog | Widely taught historically. A reachable older answer. |
| Bourne shell | sh, Bourne sh | #51–100 | Commonly encountered as sh. |
| Brainfuck | Brainf**k, Brainf*ck, Brainfck | TIOBE catalog | A famous esolang. Its notoriety makes the maximum feel too generous. |
| Caml | Caml Light | #40 |  |
| Clojure | — | 1.3% · #50 |  |
| COBOL | Common Business-Oriented Language | 1.1% · #24 | A recognizable historical language. |
| Common Lisp | — | #51–100 | A named Lisp dialect should be reachable for this audience. |
| D | Dlang | #35 |  |
| Dart | — | 4.9% · #20 |  |
| Elixir | — | 2.6% · #51–100 |  |
| Erlang | — | 1.5% · #51–100 |  |
| F# | F sharp, F-sharp, FSharp, F♯ | 1.2% · #51–100 |  |
| Fortran | FORTRAN 77, Fortran 90, F77, F90 | 1.7% · #13 |  |
| G (LabVIEW) | LabVIEW, LabVIEW G, G | LabVIEW #48 |  |
| GameMaker Language | GML, Game Maker Language | GML #42 |  |
| GDScript | Godot Script, GD Script | 4.0% |  |
| Gleam | — | 1.2% |  |
| GLSL | OpenGL Shading Language | TIOBE catalog | A reachable graphics-course answer. |
| Groovy | Apache Groovy | 3.9% · #51–100 |  |
| Haskell | — | 2.3% · #39 |  |
| Julia | — | 1.5% · #23 |  |
| Ladder Logic | Ladder Diagram | #37 |  |
| Lisp | — | 2.6% · #36 |  |
| Logo | — | #51–100 | An early teaching language with a memorable turtle. |
| Luau | Roblox Lua | Linguist | Roblox creators may know it by name. |
| ML | — | #43 |  |
| Nix | — | 4.4% |  |
| Object Pascal | Delphi | Delphi 1.9% · Delphi/Object Pascal #19 |  |
| Objective-C | Objective C, ObjectiveC, ObjC, Obj-C | 2.5% · #29 |  |
| OCaml | Objective Caml | 1.2% · #34 |  |
| Pascal | Turbo Pascal | TIOBE catalog | Often recognized as a teaching language. |
| Perl | Perl 5, Perl5 | 3.8% · #15 |  |
| PL/SQL | PLSQL, PL SQL | #27 |  |
| Racket | — | TIOBE catalog | A reachable guess for students who studied interpreters. |
| SAS | — | #26 |  |
| Scala | — | 2.2% · #38 |  |
| Scheme | — | TIOBE catalog | A plausible functional-programming course answer. |
| Smalltalk | — | TIOBE catalog | A likely answer from a history of object-oriented programming. |
| SystemVerilog | — | #51–100 | Hardware-course counterpart to Verilog. |
| Transact-SQL | T-SQL, TSQL, Transact SQL | #47 |  |
| VBA | Visual Basic for Applications, Excel VBA | 3.9% | Distinct from the umbrella Visual Basic answer. |
| VBScript | Visual Basic Script, Visual Basic Scripting Edition, VBS | #21 |  |
| Verilog | — | Linguist | A reachable hardware-course answer. |
| VHDL | — | #51–100 | A plausible digital-design course answer. |
| Visual Basic | VB, VB.NET, VB Net, Visual Basic .NET, Visual Basic.NET, Visual Basic 6, VB6, Classic Visual Basic | Visual Basic (.Net) 4.0% · #9 · Classic Visual Basic #22 |  |
| Visual FoxPro | FoxPro, Fox Pro, VFP | (Visual) FoxPro #45 |  |
| WebAssembly | WASM, Web Assembly | #51–100 | Recognizable from web or systems courses. |
| Xojo | REALbasic | #44 |  |
| XSLT | Extensible Stylesheet Language Transformations | #46 |  |
| Z shell | zsh, Z-shell | #51–100 | Recognizable by its terminal name, zsh. |
| Zig | Ziglang | 2.8% · #51–100 |  |

#### First ascent

85 points · 95 answers

| Language | Accepted aliases | Source or signal | Review note |
| --- | --- | --- | --- |
| ActionScript | — | #51–100 |  |
| Agda | — | Linguist |  |
| ALGOL | ALGOL 60, ALGOL 68 | TIOBE catalog |  |
| Apex | — | #51–100 |  |
| APL | A Programming Language | TIOBE catalog | Specialist array language. The reference awarded its highest score here. |
| AppleScript | Apple Script | Applescript #51–100 |  |
| AutoHotkey | AHK | TIOBE catalog |  |
| AutoLISP | — | TIOBE catalog |  |
| AWK | gawk, mawk, nawk | Awk #51–100 |  |
| Batch | Batch file, Batch script, Windows batch, MS-DOS batch, DOS batch | MS-DOS batch #51–100 |  |
| BBC BASIC | — | TIOBE catalog |  |
| BCPL | — | #51–100 |  |
| Befunge | Befunge-93, Befunge-98 | Linguist |  |
| BlitzMax | — | #51–100 |  |
| BQN | — | Linguist |  |
| C shell | csh, C-shell | #51–100 |  |
| C++/CLI | C++ CLI, CppCLI | #51–100 |  |
| CFML | ColdFusion, ColdFusion Markup Language | #51–100 |  |
| Chef | — | [Language documentation](https://www.dangermouse.net/esoteric/) |  |
| ClojureScript | CLJS | [Language documentation](https://clojurescript.org/) |  |
| CoffeeScript | — | TIOBE catalog |  |
| Crystal | — | #51–100 |  |
| cT | — | #51–100 |  |
| Datalog | — | [Language documentation](https://souffle-lang.github.io/tutorial) |  |
| Eiffel | — | TIOBE catalog |  |
| Elm | — | 0.1% |  |
| Emacs Lisp | Elisp | TIOBE catalog |  |
| Emojicode | — | [Language documentation](https://www.emojicode.org/) |  |
| Factor | — | TIOBE catalog |  |
| Fish | Friendly Interactive Shell | Linguist |  |
| Forth | ANS Forth | TIOBE catalog |  |
| FreeBASIC | — | #51–100 |  |
| Gallina | Gallina language | [Language documentation](https://rocq-prover.org/doc/v9.0/refman/language/core/basic.html) |  |
| GNU Octave | Octave | TIOBE catalog |  |
| Hack | — | #51–100 |  |
| Haxe | — | TIOBE catalog |  |
| HLSL | High-Level Shading Language | Linguist | Specialist shader language. |
| HolyC | Holy C | Linguist |  |
| Icon | — | #51–100 |  |
| Idris | — | TIOBE catalog |  |
| Inform | — | #51–100 |  |
| INTERCAL | — | TIOBE catalog |  |
| Io | — | #51–100 |  |
| J | J language | TIOBE catalog |  |
| jq | — | [Language documentation](https://jqlang.org/manual/) |  |
| JScript | — | TIOBE catalog |  |
| JScript.NET | JScript .NET | #51–100 |  |
| Korn shell | ksh, KornShell | TIOBE catalog |  |
| Lean | Lean 4, Lean4 | TIOBE catalog |  |
| Lingo | — | #51–100 |  |
| LOLCODE | — | Linguist |  |
| Malbolge | — | TIOBE catalog |  |
| MDX | Multidimensional Expressions | #51–100 |  |
| Modula-2 | Modula 2 | #51–100 |  |
| Mojo | — | 0.6% |  |
| MQL5 | — | #51–100 |  |
| NetLogo | — | TIOBE catalog |  |
| Nim | — | TIOBE catalog |  |
| Objective-C++ | Objective C++, ObjC++ | Linguist |  |
| Odin | — | 0.2% |  |
| Ook! | Ook | [Language documentation](https://www.dangermouse.net/esoteric/) |  |
| OpenCL C | OpenCL | OpenCL #51–100 |  |
| OpenEdge ABL | Progress 4GL, ABL, Advanced Business Language | #51–100 |  |
| OpenSCAD | — | Linguist |  |
| Piet | — | [Language documentation](https://www.dangermouse.net/esoteric/) |  |
| PL/I | PL/1, PL1, PLI | #51–100 |  |
| PL/pgSQL | PLpgSQL | [Language documentation](https://www.postgresql.org/docs/current/plpgsql.html) |  |
| PostScript | — | TIOBE catalog |  |
| Processing | — | TIOBE catalog |  |
| Programming Without Coding Technology | PWCT | #51–100 |  |
| Prolog | — | 0.9% · #31 |  |
| PureScript | — | Linguist |  |
| q | q language, kdb+ q | Q #51–100 |  |
| Raku | Perl 6, Perl6 | TIOBE catalog |  |
| Rockstar | — | [Language documentation](https://codewithrockstar.com/) |  |
| RPG | RPG IV, RPGLE | #51–100 |  |
| S | S language | #51–100 |  |
| Shakespeare | Shakespeare Programming Language | [Language documentation](https://krayon.github.io/shakespearelang/docs/shakespeare.html) |  |
| Simula | — | TIOBE catalog |  |
| Small Basic | Microsoft Small Basic | #51–100 |  |
| Solidity | — | 0.8% · #49 |  |
| SQR | — | #51–100 |  |
| Standard ML | SML | TIOBE catalog |  |
| Structured Text | IEC 61131-3 Structured Text | #51–100 |  |
| Tcl | Tool Command Language | #51–100 |  |
| TeX | — | TIOBE catalog |  |
| Turing | — | Linguist |  |
| Unlambda | — | [Language documentation](https://www.madore.org/~david/programs/unlambda/) |  |
| Vala | — | Linguist |  |
| Velato | — | [Language documentation](https://velato.net/) |  |
| Vim Script | Vimscript, VimL | Linguist |  |
| Whitespace | — | TIOBE catalog | A recognizable joke once revealed, harder to recall unaided. |
| Wolfram Language | Wolfram, Mathematica | Wolfram #51–100 |  |
| X++ | — | #51–100 |  |
| xBase | — | #51–100 |  |

### Verification and next action

December 2 check on `demo-programming-languages`: the existing pack loader and room index accepted all 170 canonical answers and all 359 names and aliases, including every archived language name. The exact grader distinguished C, C# and C++, gave MIT Scratch 30, and rejected HTML, CSS, JSON, React, Node.js and C+. All 63 repository unit tests passed. The local review page served all 170 rows. Its feedback handlers passed checks for alias search, tier filtering, restoring notes and copying feedback. Classroom recall and the host/player rehearsal still need a playtest.

Run `node server/index.js --demo-pack content/packs/professor-demo.json` to serve the current draft. The five-round classroom rehearsal remains open.

## Demo set 5 · Name a Git command.

**December 2, 2026.** The bank covers 154 Git 2.52.0 subcommands. The command list includes high-level commands, low-level plumbing and documented helpers. Standalone programs such as `gitk` and `scalar`, GitHub CLI commands, flags, personal aliases and forms with arguments fall outside the scope. Each answer accepts the bare name and its `git `-prefixed form. Git’s built-in synonym `stage` maps to `add`. [Git manual](https://git-scm.com/docs/git/2.52.0.html#_git_commands) · [Tagged command index](https://github.com/git/git/blob/v2.52.0/command-list.txt) · [Stage manual](https://git-scm.com/docs/git-stage/2.35.0.html)

The tiers estimate classroom recall under the 25-second clock. The draft has 12 answers worth 10 points, 17 worth 30, 23 worth 60 and 102 worth 85. Example guesses are `commit` (10), `stash` (30), `bisect` (60) and `cat-file` (85).

The names reconcile with Git 2.52.0’s installed command help and the tagged index’s sync helpers. The game loader and grader accepted every stored spelling across both rounds. Independent probes included `git stage` → `add`, `git bisect` → 60 and rejection of `--force`, `git commit -m` and `git co`. Await Jason’s review of the native pack JSON before starting another round. [Playable pack](../../content/packs/professor-demo.json)

## Demo set 4 · Name a Turing Award winner.

**December 2, 2026.** The playable roster has 81 laureates from award years 1966–2025. ACM’s 2024 booklet lists 76 recipients through 2022. The next three award years add five people, with one answer per co-winner. The booklet’s 2014 entry spells Michael Stonebraker’s surname incorrectly. The bank uses the spelling in ACM’s fact sheet. [Historical roster](https://awards.acm.org/binaries/content/assets/awards/awards-booklet-2024.pdf#page=35) · [2023 award](https://awards.acm.org/binaries/content/assets/awards/awards-booklet-2024.pdf#page=6) · [2024 award](https://awards.acm.org/binaries/content/assets/press-releases/2025/march/turing-award-2024.pdf#page=1) · [2025 award](https://prod-awards.acm.bloomreach.cloud/binaries/content/assets/press-releases/2026/march/turing-award-2025.pdf#page=1) · [ACM fact sheet](https://www.acm.org/binaries/content/assets/awards/about-the-acm-a.m.-turing-award-fact-sheet.pdf#page=1)

Unique surnames count, along with common name forms and accented and unaccented variants where applicable. The tiers estimate classroom recall. Seven answers are worth 10 points, 13 are worth 30, 30 are worth 60, and 31 are worth 85. Dijkstra earns 10, Hoare 30, Stonebraker 60 and Perlis 85.

The roster reconciled against the ACM sources. The game loader and grader accepted every stored spelling. Independent probes covered Dijkstra, C.A.R. Hoare, Corbato, both 2025 co-winners separately, and rejection of Alan Turing. All 63 repository tests passed. [Playable pack](../../content/packs/professor-demo.json)

## Demo set 2 · Name a building on UT Austin’s main campus.

**December 2, 2026.** The prompt assumes UT means The University of Texas at Austin. The bank starts with all 204 UT Direct Main Campus rows and retains 180 entries. On-campus residence halls, garages and stadium structures count. University property outside the main campus falls outside the prompt. The 24 excluded directory codes are `CPC DEV DPI G17 GHA GHB GHC GHD GHE GHF GSM GUG ICB IMA IMB LAC N24 NUG PRH TLB TSB UTA WGB Z18`. They cover satellite facilities, separately located housing, a traffic kiosk and a row at 1504 E. MLK Jr. Blvd. with no occupied date. [UT Direct](https://utdirect.utexas.edu/apps/campus/buildings/information/nlogon/maps/UTM/) · [UT mapping data](https://services9.arcgis.com/w9x0fkENXvuWZY26/ArcGIS/rest/services/Austin_Active_Bldgs_WGS/FeatureServer) · [Main-campus map](https://landmarks.utexas.edu/sites/default/files/2025-09/CampusMap_2025_Web.pdf#page=1) · [UT housing catalog](https://catalog.utexas.edu/general-information/student-services/university-housing-and-dining/) · [Satellite locations](https://parking.utexas.edu/transportation/capmetro)

Official building codes and familiar names count. UT Housing lists both Jester East and Jester West under JCD, so either locks Jester Residence Hall. JES remains Jester Center. “Moody” is too ambiguous, while “Moody Center” counts. The 10, 30, 60 and 85-point tiers have 11, 37, 80 and 52 answers. Familiar landmarks and frequently visited buildings score lower than support facilities. The grader checked the Tower, GDC, both Jester halls, Battle Hall and equipment storehouse E23. Littlefield Fountain, Moody, Lake Austin Centre, 2400 Nueces and Pickle Research Campus missed. [UT buildings and grounds](https://catalog.utexas.edu/general-information/the-university/buildings-and-grounds/) · [Jester East](https://housing.utexas.edu/housing/residence-halls/residence-hall-locations/jester-east-hall) · [Jester West](https://housing.utexas.edu/housing/residence-halls/residence-hall-locations/jester-west-hall)

## Demo set 3 · Name a tech company.

**December 2, 2026.** This is an open-ended prompt with 307 curated answers. The bank includes all 46 distinct issuers in the November Nasdaq-100 Technology Sector Index, plus companies from the Nasdaq-100, Bessemer’s AI and cloud lists, the Entertainment Software Association’s roster, and additional recognizable firms. Software, chips, hardware, internet platforms, games and technology-led businesses such as Tesla count. The bank favors recognizable company names. Product guesses such as iPhone, Windows, Steam and ChatGPT miss. [Nasdaq technology index](https://www.nasdaq.com/docs/global-indexes/NDXT#page=1) · [Nasdaq-100](https://www.nasdaq.com/articles/global-indexes/nasdaq-100-index) · [Bessemer AI 100](https://www.bvp.com/atlas/the-ai-100-benchmarks-for-the-third-supercycle) · [Bessemer Cloud 100](https://www.bvp.com/atlas/the-cloud-100-benchmarks-report) · [ESA roster](https://www.theesa.com/wp-content/uploads/2026/06/2026-Essential-Facts-Booklet-05-27-26.pdf#page=22) · [Valve](https://www.valvesoftware.com/en/about/) · [Docker](https://www.docker.com/company/) · [Tesla annual report](https://www.sec.gov/Archives/edgar/data/1318605/000162828026003952/tsla-20251231.htm)

Grouping reflects how players are likely to name a business. Alphabet and Google share a score, as do AWS and Amazon, and Facebook and Meta. Distinct operating companies such as GitHub and Microsoft or HP and Hewlett Packard Enterprise have separate entries. The 10, 30, 60 and 85-point tiers have 16, 46, 114 and 131 answers, based on campus and developer familiarity. Grader probes confirmed Alphabet, AWS, Nintendo, Valve Corporation, Docker Inc., GitHub, HPE, HuggingFace and Cerebras. [Alphabet company history](https://abc.xyz/investor/news/news-details/2019/Alphabet-management-change-12-03-2019/default.aspx)

## Five-round room rehearsal

The pack loader and exact grader checked 892 answers across 2,087 names and aliases. A fresh build served the host/player assets. The real server launched with `node server/index.js --demo-pack content/packs/professor-demo.json`. One host selected **Professor demo**, five rounds, pack order, and manual advance. Two WebSocket players submitted aliases through all five rounds. Prompts, reveal names and scores matched, and host and player results agreed. Bo earned 2,900 m and Ada earned 500 m. The separate 30-player classroom regression passed all seven fixture rounds. All 63 unit tests and nine browser multiplayer tests passed. Classroom familiarity remains an estimate.

For release, the lobby label changed to **Demo**. The Render blueprint now runs `npm run start:demo`. A local run of that exact command served the built app and created a lobby that defaulted to **Demo** with all five rounds.

## December 4 · Reusable curation skill

The [answer-bank curation skill](../../.agents/skills/curate-answer-bank/SKILL.md) captures the methods used across the five rounds, including source reconciliation, alias decisions and testing the real grader. The skill validator passed. Its grading example checked all 892 Demo answers and six independent guesses, plus all 296 answers in the generated Geography pack.
