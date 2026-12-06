# Changelog

Newest first. The page shows its version at the foot of every tab and in the change log (`appVersion` in
`data/text.json`; bump it on every release). The old v3.5 page is kept, marked archived, at `/v3/`.

## 2026-12-06 — Version 5.11.4: no repeat on the first tour after a refresh
- Stuart's video: the opening line was still said twice, but only on the first tour after a page refresh; a second
  run was fine. So the first time a page speaks, the tour now waits for the voices to load (at most 2 s) and says a
  silent "." with the chosen voice before the first real sentence. If Edge replays its first sentence while the
  online voice starts up, it replays the silent one.
- Rig: voices that arrive late (first tour after a refresh): one silent warm-up with Sonia, opening line said once.

## 2026-12-06 — Version 5.11.3: tour says each sentence once
- Stuart still heard "This is the Q-Day Observatory" twice in Edge. Not reproducible here, so every route to a repeat
  is closed: an error after a sentence has started (Edge's online voices can report one at the end) now carries on
  from the next sentence with the same voice instead of handing over and saying it again; a sentence the browser
  starts a second time is skipped; the same step asked for twice within 1.5 seconds is ignored. `?tourdebug` on the
  address shows on the tour bar what the voice did (start, end, error per sentence), for the next report.
- Your exposure step reworded (Stuart): "There are role-specific questions to show your readiness, and the result
  builds as you answer, giving your deadline and five things to prioritise. Your answers stay on your device."
- Rig: late error, double start of a sentence, tour started twice.

## 2026-12-06 — Weekly run: the cap goes back to £10 in January by itself
- `agents/models.json`: standing `capGBP` is £10 again; `capByMonth` keeps £60 for December 2026 only. Every script
  reads the cap for the current month (`withMonthCap` in scripts/ai.mjs). Page unchanged (no version bump).
- Test: a month's raise ends with the month.

## 2026-12-06 — Version 5.11.2: author pane, tour voice
- **Feedback & more from the author** (⋮ menu): keeps "Feedback welcome — connect on LinkedIn"; the three LinkedIn
  articles are replaced by one **HorizonQ Observatories** card with a picture of the hub (`img/horizonq-hub.jpg`),
  linking to horizonqltd.com; the standard personal-capacity wording at the foot. On phones the heading no longer
  runs under the Close button.
- **Tour voice**: a voice that fails partway through a step hands over from that sentence, so the opening line is not
  heard twice; sentences are split only at a full stop and a space, so "1.9 years" is said whole (the words before a
  decimal point were being dropped); "AIs" is said "AI models" (caption reworded, and a pronunciation list,
  `sayFix` in `data/demo.json`, changes only what is spoken).
- Rig: author pane on laptop and phone; tour handover from the failed sentence; decimals; no "AIs" spoken.

## 2026-12-06 — Version 5.11.1: the site's address is horizonqltd.com
- The weekly share image and link previews (og:url, og:image, twitter:image) now give
  horizonqltd.com/Qday-Research, not the GitHub address (`shareUrl` in `data/text.json`; share image rebuilt).

## 2026-12-05 — Version 5.11.0: persona questions rewritten
- **Shorter, sharper questions, based on what PQC specialists ask** (NCSC timelines, the CISA/NSA/NIST
  quantum-readiness factsheet, the Dutch PQC Migration Handbook, the MITRE PQC Coalition roadmap, the QRAMM board brief):
  - **Executive, 4**: who owns it; could you tell the board within a week where RSA and ECC protect your key services;
    how many of your five main suppliers have given a PQC date in writing; how fast you could replace everything after a flaw.
  - **Technical, 8 (was 10)**: discovery including cloud, third parties, embedded/OT and code; criticality;
    hard-coded crypto; one rotation question (the two overlapped); key management; signing roots in devices in the
    field; a hybrid ML-KEM trial; PQC clauses in contracts. Dropped: deprecated algorithms, governance (now Executive),
    hybrid-capable kit (folded into the trial).
  - **Auditor, 6 (was 6 plus data)**, now "Could you show…": a dated, owned inventory; a board-signed plan with dated
    milestones; the last root CA replacement and its runbook; supplier clauses; a register of systems that cannot
    migrate in time; a tested change with a rollback.
- **"Don't know"** is the first answer to every question and scores as the lowest.
- **"Why we ask"** under each question: one line on why it matters, with its source.
- Three new actions: list the systems that cannot migrate (Executive), test replacing a signing root (Technical),
  check the exceptions register (Auditor).
- Answers saved under a new key (`qday_assess2`), so old answers don't land on the new questions.
- Rig: question counts per persona, "Don't know" and "Why we ask" on every question, all "Don't know" scores Level 1.

## 2026-12-05 — Version 5.10.0: Your exposure, one live result
- **One result beside the questions**, which stays in view as you scroll and builds as you answer: the verdict
  ("Exposed by 3.0 years" or "On track"), a timeline of your migration (Y) then your data's secret life (X) against
  the Q-Day range, the most likely date and your plan's deadline, with the part readable after Q-Day in red and your
  deadline marked; three tiles (finish by, with a ring of years left; readiness level; exposure); five things to do
  first; Print, Copy, Clear; details and method.
- **Animated**: the bars grow from today when you open the tab, then the verdict appears; every answer moves them.
- **The quick Mosca test is the timeline**: drag the end of either bar, or use the sliders, to try your own X and Y.
  Answers set X and Y; whichever you changed last wins, and "Use my answers" puts the answers back.
- **Asked once**: how long your data must stay secret is Your data question 3 (each role's own copy is hidden), so
  the roles now have 3, 9 and 6 questions. Weights are behind "⚙ ×1.4" on each question, still adjustable.
- **No more two results that disagree** (the quick check and the fuller check used different X and Y).
- **Phones and tablets**: the result is a strip at the top (Details opens it); questions one at a time, moving on
  when answered, or "Show all questions".
- Clocks unchanged. Five new rig checks.

## 2026-12-05 — Version 5.9.5: the tour speaks like the energy app
- **The automatic voice is Sonia (or Libby, Maisie), not Edge's "Ada Multilingual"**, which would not speak for the
  page on Stuart's laptop. Voices are ranked as in the energy app, whose narration works in the same Edge.
- **Speech as the energy app does it**: cancel, then every sentence of the step queued at once (no pause, no resume).
- **A voice that fails hands over** to the next best voice for the rest of the visit, and the bar names both.
- `voicetest.html` (not linked from the page): tries a chosen voice eight ways and shows which play, with the error.

## 2026-12-05 — Version 5.9.4: choose the tour's voice
- **The tour keeps the natural voice.** Edge's online natural voices often fail on the first sentence while they
  connect, and 5.9.2 then switched to the plain default voice for the rest of the visit. Now a failed sentence is tried
  again with the same voice, then with the default voice for that step only, and the next step starts with the natural
  voice again. The bar says when a step fell back.
- **Voice list on the tour bar**: pick any English voice the browser offers (natural voices first), remembered on the
  device; "Automatic" picks a British natural voice. Fits the phone screen.
- Five new rig checks (retry and keep, fall back for one step, next step tries again, the list sets and remembers the
  voice, the bar fits a phone).

## 2026-12-05 — Version 5.9.3: Your exposure tidy-up
- **Question cards fit their box** on wide screens (Stuart's 1899-wide window): the weight row wraps instead of
  pushing the card out, and the grid fits as many columns as there is room for. Each question is numbered once (the
  number was shown twice).
- **Mosca Y starts at the NCSC deadline**: with no values of your own, Y is the years left to the NCSC deadline, the
  same assumption as the headroom on the Clocks tab, and a line under the scale says so (or that Y is your own).
- **Wording**: "the quick check (the Mosca test)" instead of "the Mosca test below"; persona buttons say "4 questions"
  etc.; the small grey text is a little larger. Two new rig checks (cards inside the box and numbered once; Y default).

## 2026-12-05 — Version 5.9.2: the tour's voice
- **The guided tour speaks again** (Stuart heard nothing). It uses the browser's own voice, and Chrome and Edge were
  dropping it: speech started straight after cancelling the last step is often ignored, long sentences can stop
  partway, and an online "Natural" voice could fail with no sign. Now: a short pause after cancelling, one sentence at
  a time, a retry with the browser's default voice, and a line on the tour bar naming the voice, or saying the
  browser did not play it (with the reason), or that sound is off. Two new rig checks with a pretend speech engine.

## 2026-12-04 — Version 5.9.1: clocks on tablets
- **Clock cards no longer squeezed** on screens 661–1199 px wide (tablets, an iPad held sideways, small laptop
  windows): the two clocks sit side by side and the headroom box goes full width below them. Before, three columns
  squeezed the clock cards to a word a line. New rig check: "clock cards are not squeezed" on every device.
- **Header fits from 661 to 860 px**: the page was up to 95 px wider than the screen there, pushing the ⋮ menu off
  the edge; the header chip is now shortened below 861 px and the name never wraps. New rig check across eight window
  widths (661 to 1199 px).

## 2026-12-04 — Version 5.9.0: claims reworded to say no more than their sources
- Claims whose sources support only part of them can be **rewritten sentence by sentence**, each sentence with its
  own checked quote (`scripts/reword.mjs`, weekly-run mode `reword`, by hand). The script checks every quote, figure
  and versioned name word for word; OpenAI checks each sentence and whether the result misleads; a claim either
  passes or is left as it was. Log in `data/reword.json` (before, after, what was left out).
- The source panel shows the quote for each sentence ("Reworded on … to say no more than its sources").
- The weekly source check re-checks every sentence's quote.
- First run (4 Dec): 73 claims reworded, 19 left as they were, £5.87; stopped at the monthly cap. Its page tests then
  failed (they expected the old wording), so a no-cost **restore** mode was added to publish a failed run's kept data
  after the tests pass; it keeps any data file a person changed since that run.
- Second run (5 Dec, cap raised to £60 for December): 102 more reworded, 72 left as they were, £7.89. In all:
  confirmed claims 140 → 314, partly checked 262 → 88.

## 2026-12-04 — Version 5.8.0: after the expert review (a calmer clock, two Threats stories, Mosca headroom, a Readiness gate)
- **A calmer clock.** Q-Day dates are shown to the quarter (Q4 2037), not the month, everywhere on the page, the
  header chip, the demo, Your exposure and the weekly share image. The weekly run now reconsiders the clock **once a
  month** (`minDaysBetweenReviews` 28 in `data/clock.json`) using everything found since the last review; when the
  only new evidence is preprints, policy or news, a move is capped at **3 months** (`weakEvidenceMonths`), against 12
  for a hardware demonstration or a peer-reviewed or official estimate. The clock prompt says so. The page says
  "Reviewed once a month … next review on or after …".
- **Q-Day defined beside the clock**, with the method in three lines (two AIs, range covering both, monthly, capped
  moves, demonstrations above preprints, shown to the quarter).
- **Headroom by data lifetime (Mosca).** The headroom box keeps the deadline-to-Q-Day gap but calls it what it is,
  headroom for short-lived data, and lists data that must stay secret 5 and 10 years: today 3.1 and 8.1 years late.
  The header chip, timeline and share image say "short-lived data"; the share image adds the ten-year line.
- **Threats: two stories.** A Story switch above the landscape: *Cryptographic breaks* (keys stolen or forged,
  certificates, weak algorithms, backdoors), *Why migration is hard* (Log4Shell, Citrix Bleed, regreSSHion,
  SpookySSL, the OpenSSL CMS overflow, the FortiCloud and SimpleHelp bypasses and all ransomware, with the ransomware
  haze) or *Both* (the default). The sentence at the top is rewritten for each and no longer claims every item was
  fixed by replacing cryptography. Data: `"story": "hard"` in `vulns.json` and `attacks.json`.
- **Readiness gate.** The vendor and organisation scores are hidden until the reader accepts that they are
  AI-managed, may be wrong and are not checked by a person (remembered for the visit). A **right of reply** link
  opens a GitHub issue titled "Vendor right of reply: …", on the gate and in every vendor's panel, which now opens with
  an AI-score label.
- **What each tab rests on.** A line at the foot of each tab counts its claims: checked word for word, partly
  checked, our own judgement, not yet checked, withdrawn.
- **Small fixes.** The US row is "NSA CNSA 2.0 (national security systems) / NSM-10" (chart label "CNSA 2.0 (NSS)");
  the ransomware key says leak-site trackers count differently and this one is at the high end; the share image
  carries the full personal-capacity disclaimer.
- **Confirmed claims: the quote finder did not help, and a bug was found.** The quote finder (mode `quotes`, £0.87)
  asked about 131 partly checked or unquoted claims and found no new word-for-word support: those claims say more
  than their sources do, so they need rewording or better sources, not more searching. The same run showed that a
  temporary error (NVD rate-limiting, a 504 from the EU site) turned nine checked claims into withdrawn ones.
  Fixed: a rate limit, server error or timeout now keeps the last good result for up to 28 days, marked with the
  failure (`failedCheck` in `scripts/sources-check.mjs`); the nine were restored (140 confirmed, 262 partly).

## 2026-12-04 — Version 5.7.0: one Plan chart, full screen for every chart, ransomware volume back
- **Plan:** "Deadlines by country" and "All milestones vs Q-Day" are one chart, *Deadlines vs Q-Day, by country*, in
  the country card: a row per country with its migration bar (faint before today), milestones (hover for the
  milestone and its checked source, tap for the detail with quote), passed milestones hollow, the finish year, Today
  and the Q-Day window; the country chips pick the row and the sentence beside it. Milestone names are written under
  their marks on wide screens; rows the weekly run added say "found by AI". The old section heading is gone.
- **Full screen:** every chart has a ⤢ button in its corner. The real chart fills the window (taps, hover, filters,
  key and the side panel all still work) and is redrawn at that size. Close with ✕, Esc (the side panel closes
  first) or the back button. A phone held upright is told to turn sideways.
- **Trends:** "What the evidence is about" has an **All** row; it, the centre number or the chosen slice again
  clears the choice.
- **Threats: ransomware volume is back, as two shades.** Solid: ransomware complaints to the FBI each year (IC3
  annual reports; official, US only). Faint: victims named on ransomware leak sites worldwide (one tracker,
  RansomLook.io, as published by Emsisoft). The numbers sit at the foot of each year; hover or tap gives both with
  their sources; the key says what each shade is and that both are reported attacks only. It is on when the tab
  opens and can be switched off. The figures come through the weekly run's research (tasks `ransom-fbi` and
  `ransom-leak`), every one checked word for word on its page; each series shows once it has three years.

## 2026-12-04 — Version 5.6.0: the Threats tab reviewed
- **Key next to the chart.** The category chips (now small: a dimmed, dashed chip with "+" is hidden), the New
  this month and year filters, and the hint sit in one row right above the landscape, so they are seen with it.
- **Order and layout.** A plain sentence on why this matters for Q-Day, then the tiles, then the landscape with its
  flaws strip; the "Latest cryptographic threats" feed now sits beside the monthly chart (no empty column).
- **One list instead of card grids.** "Every flaw and attack, as a list (n)" is closed at first; sort by newest,
  highest score or name. A row (or a point on the chart) opens the side panel with the description, what it
  affects, the fix, the source and, for attacks, the target, attribution and how to prevent it. "Show in the list"
  opens the list at that row. Records held back say so instead of showing "Removed…".
- **Phones:** a taller chart with larger text; the famous flaws and attacks are labelled again, and labels move
  round markers instead of hiding. One tap opens a point (the double-tap instruction is gone).
- **Names, not numbers.** New records that name no product in their configuration get a name from their own first
  sentence ("Certifi certificate flaw", "Canonical pylxd certificate flaw"); the weekly run renames old ones too.
- **Ransomware volume.** Only two years (2022, 2023) have a checked source, so the layer's chip is hidden until three
  do. A new research task (`ransom-volume`, Unit 42's own pages) looks for the missing years with the usual checks;
  the workflow's research mode takes an `only` input to run one task.

## 2026-12-04 — Version 5.5.0: research through the weekly run (Stage 4)
- **New `scripts/research.mjs`** (tasks and lead pages in `agents/research.json`, prompts `research*.md`): reads
  official and company pages, Claude finds the items with a quote, the script checks every quote word for word and
  every year and figure against the quote, OpenAI gives a second opinion; only items both accept are kept. If the
  lead pages give nothing, a web search on the task's own sites only. Each task monthly in the weekly run (up to
  £0.60 a week); mode `research` runs them all by hand. Results in `data/research.json`, held items with reasons.
- **Plan:** Canada, Germany, France, Japan, Singapore and India are added to the race as their official milestones
  are found (rows marked "auto" in `data/gantt.json`; the hand-made UK, US, EU, Australia and NIST rows are never
  changed). Their text is stripped of markup; the detail shows the quote and that it was found by AI.
- **Trends:** "Promised vs delivered" (IBM, Google, Quantinuum: ring = promised, dot = delivered) and "Web traffic
  protected by post-quantum key agreement" (Cloudflare's figures). Each appears once it has checked data; a tap
  lists the quotes.
- **Fixed:** the Plan timeline's long body names ran off the left edge.

## 2026-12-04 — Version 5.4.0: the weekly run keeps more, finds attacks, re-scores vendors, makes a share image
- **Serious flaws stay.** New NVD and CISA records with a CVSS score of 9 or more, or on CISA's exploited list
  (KEV), are kept for good (`keepForever`, `foreverScore` in `agents/vulns.json`); others still drop after their
  time. On the landscape every kept record is a point; a dashed ring marks the ones from the last 30 days. The "+N"
  bubble is gone.
- **Threats filters.** Under the category chips: *New this month*, and *All years / Last 10 years / Last 5 years*.
  They apply to the landscape, the flaws strip and the cards below.
- **Real attacks from the weekly reading.** A threat item about an attack actually carried out (classical breaks,
  harvest-now), from an official, paper or company source with a checked quote, becomes a diamond on the landscape
  and a card ("Reported attack"), with its quote, source and an impact out of 10 labelled AI opinion.
- **Tap a point:** opens the side panel with the item; "Show its card below" goes to the card.
- **Score age.** Each vendor says when it was scored ("scored Jul 2026 · from the original July review", or
  "· re-scored by Claude and OpenAI"), in its panel and in the grid. New `scripts/rescore.mjs`: both AIs score the
  five parts from the vendor's checked sentences; where they agree (within a fifth of the part) the average is
  used, otherwise the old part is kept and named. Weekly: five vendors, about £0.50 at most. By hand: mode
  `rescore` (Readiness first, then all vendors with checked sentences).
- **This week's image** (`data/share.png`, 1200×627, made each week without AI by `scripts/share-image.mjs`): the
  Q-Day estimate, the NCSC deadline and the headroom. In the ⋮ menu ("This week's image (for LinkedIn)") and used
  as the link preview on LinkedIn and elsewhere.

## 2026-12-04 — Version 5.3.0: a guided demo inside the page
- **Guided demo** (Watch the demo on the welcome card, or "Take the tour" in the ⋮ menu) replaces the demo video:
  thirteen steps in the order of the old video (Clocks, the chance chart, Trends, Stack, Plan, Threats, Readiness,
  Your Exposure). It opens each tab, rings the part it is talking about and says a sentence in the browser's own
  voice (British where available), with captions. Back, Pause/Play, Next, Mute, Speed (0.75× to 1.5×), step dots to
  jump; arrow keys, space and Esc. The numbers it says are read from the page at the time. Words in
  `data/demo.json`; player in `demo.js`. The conference intro ("Play intro") is unchanged.
- **Fixed:** a returning visitor (no welcome card) got an empty timeline and no clock animation; both now play on load.
- Hub card: its demo video and preview are a silent recording of the guided demo.

## 2026-12-04 — Version 5.2.0: tidier Clocks, fuller check by persona, a side panel you can move
- **Welcome.** A slim card (title, one line, Start and Watch the demo), shown on the first visit only (still in the
  ⋮ menu); the clock animation now plays when it closes, so it is no longer missed.
- **Clocks.** The four number tiles are gone; one line under the timeline says how the estimate has moved and how
  many checked items came in this month. The scenario buttons sit inside the Q-Day clock. Days are big, hours,
  minutes and seconds smaller. The Q-Day date is a month ("Dec 2037"), counting to the start of that month. A slimmer
  "Is your data at risk?" line. The title is one line on phones. New chart: **chance of Q-Day by each year** (the
  Global Risk Institute's 2024 expert survey), with our estimate and the NCSC deadline marked and a readout of the
  chance by each; between survey years the line is drawn straight and says so. "Evidence by month" and the donut
  moved to Trends.
- **Your Exposure** (renamed). The fuller check is by persona again: step 1, choose Executive (4 questions),
  Technical (10) or Auditor (7), the existing wording; step 2, four shared questions (sector, plan, data
  shelf-life, harvest-now). The result gives the readiness level, exposure, deadline, sector, suppliers and five
  actions for that persona. The scoring is labelled as our own judgement, based on NCSC guidance and the Mosca test.
- **Side panel** (opened from a chart): drag the ⠿ grip to move it, the corner to resize, A−/A+ for text size, and
  "Keep open" so it stays and updates as you tap other bars; remembered in this browser; double-click the grip to
  put it back. On phones it is a bottom sheet you drag taller or shorter.
- **Threats.** The threat landscape is at the top, with "Serious flaws by year" as a thin strip under it on the
  same years and following the same category chips; tap a year for its flaws. The reports chart is renamed
  "Quantum threat reports (papers, news, warnings)" with a note that it is a different kind of threat.
- **Readiness.** Sectors that rest on a single organisation (healthcare, energy) are grey, marked "one view only"
  and kept out of the ranking; Your Exposure says so too.
- **Text size** for the whole page (A−, A, A+ in the ⋮ menu), remembered.
- Tests: 884 checks pass (new: persona flow, landscape order, strip filter, side panel memory, page text size,
  tab name, month dates, probability chart, weak sectors).

## 2026-12-04 — Version 5.1.0: clocks first, charts you can open, Your exposure
- **Clocks.** The two clocks come first and larger, each with a ring showing how much of the time since the first
  post-quantum standards (13 Aug 2024) has gone and the years left; a headroom gauge sits between them (teal when
  defence is ahead, red if Q-Day would come first). On every visit the clocks rise in, the digits and rings count
  up, the gauge grows and the timeline plays; a scenario change replays it briefly. Still for reduced motion.
  Order: clocks, scenario buttons, timeline, then the key numbers and charts.
- **Charts.** Every bar chart: hover or tap a column for its breakdown; tap it (or Enter) for the items behind it,
  with sources, in a side panel (a sheet on phones), filtered by series. Legend entries switch series on and off;
  6 or 12 months (threats and evidence), all years or the last 10 (flaws). Bars grow in when first seen. The donut
  filters "Evidence by month" and highlights matching ticker items. The vendor grid sorts by any column; a sector
  bar opens its example organisations. Fixed: tooltips on the dashboard charts never appeared.
- **Your exposure** (new tab): the quick check (the Mosca test and the persona questionnaire, moved from Clocks)
  and a fuller check of eight questions with a result: exposure level, the Mosca sum against Q-Day, your own
  deadline (your plan's, or earlier if your data's shelf-life demands it), your sector's score, your suppliers'
  scores, and five actions. Answers stay in the browser; print or PDF, copy, apply X and Y, clear. Wording,
  questions and scoring in `data/exposure.json`. On phones Learn moves into the ⋮ menu.
- Tests: the comparison with the archived page now checks that nothing from it is lost (blocks may move tabs).

## 2026-12-04 — Version 5.0.0: the rebuild is the main page
- **Switchover.** The rebuilt page (was `/next/`) is now the main page; `/next/` forwards to it, keeping the tab.
  The old v3.5 page moved to `/v3/` with an "Archived" banner. Restore point before this change: f4df2a6.
- **"This week" ticker** under the header on every tab: the week's AI summary sentences (with their sources) and the
  newest checked evidence, each with a kind badge (Threat, Estimate, Deadline, Hardware, Survey, Research), NEW for
  the last 7 days, source and date. It follows the tab, with an "All tabs" switch; tap opens the source (or the
  tab); pauses on hover or focus and has a Pause button; still for reduced motion; a swipe strip on phones.
  Labelled "AI summary of checked sources"; "Read all" opens the full This week text.
- **Header chip** on every tab: "AI estimate · Q-Day Dec 2037 · +1.9 yrs headroom" ("Q-Day Dec 2037" on phones);
  its ⓘ panel has the full answer, how it has moved, "Estimates, not predictions" and "How it works". On laptops
  and larger the header also carries "Defences ready before Quantum breaks crypto" and Clocks starts with the timeline.
- **Plan follows the country.** The sentence, track, three key numbers and the Explain/Tech layers change with the
  country chip; "All" compares the plans (most finish by 2035; Australia earliest, 2030). The country card is merged
  into the sentence card. Who must act, per country, is in `data/text.json` (`rgWho_*`).
- **Readiness: Sectors, not named organisations.** Each sector gets a bar (the middle of its organisations' public
  signal scores) with the range; organisations appear only as examples, with their public statements and links, no
  score. The vendor ranking title adds "based on public documentation". Sector trends will show once the weekly
  run re-scores them.

## 2026-12-04 — Version 4.2.0 (`/next/`): pictures first
- Layouts per screen: phones and tablets keep one column with the tab bar below; from laptop width (1200px) the
  tabs become a rail on the left and the page widens (to about 1,580px on large monitors). Threats puts the landscape
  chart and the feed side by side; Readiness puts its two rankings side by side. Old fixed-size charts no longer
  blow up on big screens.
- "This week" on every tab: one sentence, then "Read all" for the full checked text.
- Clocks: four key numbers (Q-Day, headroom, how far the estimate has moved, evidence this month) and three charts:
  how the estimate has moved, evidence by month (closer / no change / disputed), and what the evidence is about.
  The two AIs' reasoning sits behind "Why the AIs placed it here".
- Trends: four key numbers (qubits needed, largest machine, the gap, when the lines meet). "What's changed" shows one
  line per item; a tap opens it.
- Stack: one sentence (weakest and strongest layer) and a bar per layer, with each AI's view marked.
- Plan: three key numbers; the deadline race is the main picture with the plain sentence beside it.
- Threats: four key numbers, threat reports by month, serious flaws by year; the landscape chart shows the new NVD
  and CISA records as one "+N" bubble beside Today and hides labels that would overlap; the feed is one line per
  report, tap to open.
- Readiness: four key numbers and a heat grid of every vendor's five scores (orange low, teal full marks).
- Code: `next/dash.js` and `next/dash.css`, loaded after the page; every word in `data/text.json`.

## 2026-12-04 — Version 4.1.0 (`/next/`)
- Plan opens with the answer: four key numbers (NCSC deadline with days left, plan and priority dates, most likely
  Q-Day), one plain sentence with a track from today to Q-Day, then two layers, "Explain it" and "Tech details".
  Nothing was removed: the full milestones, regulations, NCSC plan and sizes are still below.
- Deadlines by country: chips (All, UK, US, EU, Australia, NIST) and a race chart, one row per country from today to
  its finish, milestones (passed ones grey), and the Q-Day range from the live clock. A country card gives its steps
  in one line, with its own Explain it and Tech details. Countries come from `data/gantt.json`.
- Charts follow today's date and the live clock: Threats, Plan, Trends and outlook charts run to at least the
  current year with a "Today · Dec 2026" line; the Q-Day bands are the clock's earliest to latest, not fixed years.
- Clocks ends with "In short": one line each for Q-Day, the qubit trend, the deadlines and threats, with a button to
  each tab.
- Full weekly run, 4 Dec: 9 new signals (14 held), 11 new NVD and CISA records on Threats, takeaways written,
  clock unchanged (most likely Dec 2037). The first attempt failed its compare-with-live test on those new records
  and published nothing; new records are now marked so the test skips them.
- Folded Fold: the "What you migrate to" rows no longer push the page wider than the screen.

## 2026-12-04 — Version 4.0.2 (`/next/`)
- Pages with no date of their own (PDFs) are dated from their web address (/2026-08/ gives Aug 2026, shown as a month).
- Trends points may be written in words ("one million").
- Cat-qubit and logical-qubit points are drawn dashed, with a note that they are not the physical qubits on the lines.

## 2026-12-04 — Version 4.0.1 (`/next/`)
- Dates everywhere read "8 Jan 2034" or "Jan 2034" (`next/dates.js`), including text written by the AIs and by
  sources; quotes checked word for word and source titles stay exactly as published. Every AI prompt now asks for
  that format (RULES.md rule 11). A page test checks every tab.
- Deep search: 10 searches per topic (was 5), twelve narrower topics, and a page is dated by what the page itself
  states (meta tags, structured data, arXiv and ePrint text) rather than Claude having to be sure of the day.
- Stack: an AI writing an evidence id in square brackets no longer gets its view held back.
- The page loads its code afresh whenever the version changes.

## 2026-12-04 — Version 4.0.0 of the rebuild (`/next/`; live page unchanged, still 3.5)
- Clocks: a timeline answers the question first ("Most likely Q-Day: Jan 2038, 2.0 years after the NCSC deadline"):
  axis from today, Today and NCSC lines, the estimate range, the Q-Day marker (slides from the original date if the
  clock has moved), the headroom bar, and your Mosca answer drawn as a bar from today (red past Q-Day). It plays a
  three-second animation on a first visit or when the clock has moved since your last visit, a short one on an
  ordinary refresh, none if you ask your device for less motion; "Replay" plays it again.
- Mosca's test: a button under the timeline ("Is your data already at risk?"), glowing once on a first visit, and a
  tour step.
- Version and footer: "Version 4.0.0 · updated weekly, last run <date> · written in a personal capacity …" on every
  tab; the change log opens with the version. "How this works" is in the ⋮ menu.
- Trends: new qubit data points from the weekly run (number in the checked quote, second AI agrees) drawn as
  diamonds on the chart; "What's changed" lists the weekly run's new evidence first, newest first.
- Plan: "Deadline changes since 16 Jul 2026", from the weekly run's deadline evidence.
- Deep search (mode `deep`, by hand): one web search per topic in `agents/deep.json` since a date, read with the same
  checks, then Stack, the clock and the takeaways redone; capped by its budget and the month's cap.
- Tests: tablet (820×1180), Fold folded (344×882) and Fold open (884×1104) added to every page check; the clock's
  labels must sit inside the timeline on every device and scenario, with and without reduced motion.

## 2026-12-03 — rebuild: sources on every tab, Readiness, threats, takeaways (live page unchanged, still 3.5)
- Checked-source badges and links on Plan, sizes, Trends, Threats and Learn, and a row of checked sources under
  each chart. Second source search (pages stating part of a claim count as "partly"): 18 more claims found sources.
- Readiness: vendors' and organisations' products and post-quantum progress rewritten by AI from their own and
  official pages, every quote and figure checked by a script, a stage both AIs agree on; the original text kept.
- Threats: a weekly AI web search for new threats, read and checked like the rest; new vulnerabilities in
  cryptography, certificates and keys from NVD and CISA KEV (no AI), marked "New".
- Each tab gets "This week": a short AI-written takeaway from checked sources, every figure checked, reviewed by a
  second AI. "How this works" heads the methodology pane.

## 2026-12-03 — rebuild: source search and removal; step 5 (live page unchanged, still 3.5)
- Claims without a checked source are searched for on the web (official material first, press last); the script
  checks every page itself; claims still without one are removed from the page (listed under Sources) and come back
  if a source is found later.
- Threats: a "Latest cryptographic threats" timeline from the weekly run, each with an AI "what this means" line.
- Vendors and organisations: weekly AI verdict (moved forward / announced only / no change / went backwards /
  can't tell) from their own or official pages, two AIs must agree on a change, history, "Report an error".
- Stack: both AIs' gauge per component, with reasons and history.
- Fixed: the weekly run's monthly spend sum; every AI job stops at the £10 monthly cap.

## 2026-12-03 — rebuild, step 2: claims and source checks (live page unchanged, still 3.5)
- `data/claims.json`: every factual claim in the data in one shape, with sources, quotes, dates and status.
- Source checker (no AI) and quote finder (AI, every quote checked word for word); first run: 24 confirmed,
  190 partly, 88 not found, 27 sites refuse automated checks, 2 broken links, 94 claims with no source.
- Badges with the checked quote on vendor, organisation, attack, vulnerability and stack details; the Sources pane
  explains the checks. The weekly AIs see evidence marked confirmed or unconfirmed.
- No figures left in the page code: sentences with figures moved to `data/text.json`.
- Fixed: NIST CMVP link (moved).

## 2026-12-03 — rebuild, step 4: the weekly run (live page unchanged, still 3.5)
- `.github/workflows/weekly.yml` (Mondays 05:17 UTC, kill switch, `automation.json`): reads feeds and official
  pages, Claude extracts evidence with quotes, a script checks quotes and figures word for word, OpenAI gives a
  second opinion, both give a view of the clock; writes only `data/`; cost capped at £10 a month.
- `agents/` (rules, prompts, models and prices, sources); `scripts/` (`weekly`, `ai`, `verify`, `text`) with tests.
- Smoke test: the comparison with the live page uses the original clock; a new pass checks the real data.

## 2026-12-03 — rebuild, steps 2–3 (part)
- The Quantum Observatory's Q-Day evidence (38 items, 70 news, 19 deadlines) in `data/`.
- The clock reads `data/clock.json` (the original first, history never edited) and shows motion; Mosca's test says
  when Q-Day moving changed your answer; `scripts/clock.mjs` combines two AI opinions (tests in `tests/`).

## 2026-12-03 — rebuild, step 1 (live page unchanged, still 3.5)
- Preview at `/next/`: the same page with its data moved into `data/*.json` and its behaviour in `next/app.js`.
- Tests: `tests/smoke.js` (both versions, laptop and phone; the preview reads word for word like the live page)
  and `tests/figures.js` ("no figures in code" ratchet: 176 still to move). CI on every push.
- Docs: `docs/KNOWLEDGE.md`, `docs/LESSONS.md`, `docs/ROADMAP.md`, `docs/PLAN-REBUILD.md`.
