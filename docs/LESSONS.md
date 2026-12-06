# Lessons

1. **GitHub Pages addresses are case-sensitive** (3 Dec 2026). The hub linked to `/qday-research/`; the repo is
   `Qday-Research`, so Open gave a 404. Always link with the exact repo name.
2. **Split data from code with a parser, not by hand** (3 Dec 2026). 30 constants moved to JSON in one pass with
   the TypeScript parser and a "plain literal only" rule; the smoke test then compared every tab and pane of the new
   page with the old, word for word. A `let` (state) and a `const` object used as state (`aAns`, `aW`) look like
   data to a naive rule; exclude them.
3. **"No figures in code" needs a ratchet while the work is in progress** (3 Dec 2026). Figures written into
   sentences can't all move in one step, so the test fails only on new ones and the baseline may only shrink.
4. **A comparison test must hold the moving data still** (3 Dec 2026). The "/next/ reads like /" check would fail
   the first time the clock moved. It now feeds /next/ the original clock for the comparison, and a separate pass
   (`/next/?live`) tests the real data. Test fixtures must use the real original position, not a made-up one.
5. **arXiv's query API refuses GitHub's servers (HTTP 429)** (3 Dec 2026), even with a wait and a retry. Its RSS
   listing (`rss.arxiv.org/rss/quant-ph+cs.CR`) works; give it its own strict scope, because nearly every item says
   "quantum".
6. **Scope words need edges** (3 Dec 2026). `RSA` matched "univeRSAl"; `qubits` and `quantum` matched every funding
   story on a quantum-news site. Use `\bRSA\b` and give busy feeds their own scope.
7. **Take items from each feed in turn** (3 Dec 2026). Sorting everything by date and keeping 30 let 52 arXiv
   papers from one day push out the NCSC and NSA news. Unread items are not marked seen, so they come in next run.
8. **The first real run cost £0.35** (3 Dec 2026): five Claude reading passes (about £0.05 each), two OpenAI second
   opinions, two clock opinions. One item was held (quote not word for word), which is the check working.
9. **This session could not push git tags** (3 Dec 2026): the backup tag push was refused by the session's access
   policy. The restore point is a commit named in the commit message (c967617 before the weekly run).
10. **Don't get round a site's refusal** (3 Dec 2026). Reading the Internet Archive's copy of a page whose site
    refuses automated readers was refused as a workaround. Those claims are labelled "source refuses automated
    checks". Official data services meant for automated readers (NIST's vulnerability API) are fine.
11. **"Partly" is the honest answer for long summary claims** (3 Dec 2026). Vendor summaries combine several facts
    from several sources, so one quote rarely supports all of it; 136 of 190 partial results were the AI saying so.
    The label says "supports part of the claim", not "figures missing", unless figures really are missing.
12. **The bot and you both write data/** (3 Dec 2026). A hand-started run committed `data/claims.json` while it was
    being changed here: take the bot's copy, rebuild with `node scripts/claims.mjs` (it keeps checks), then commit.
13. **Move text with a position-aware parser** (3 Dec 2026). Python's HTMLParser with positions moved 49 marked
    elements' inner text without touching the rest of the file; the comparison test proved the page read the same.
    A key map per line needs one key per string: two labels on one line shared a key and the axis read "1M" twice.
14. **A comment can swallow code** (3 Dec 2026). An inline `// …` comment pasted mid-expression turned the monthly
    spend into an array, so the cap check would have misbehaved. Every cost path now has a test (`monthSpent`).
15. **Leaving spend out of the cap is the owner's decision** (3 Dec 2026). Exempting hand-started runs from the
    £10 cap was refused as a change to Stuart's cost control; every run counts, and the catch-up is spread out.
16. **Removing data breaks code that assumes it** (3 Dec 2026). Trends needed its last two roadmap points; the
    Gantt chart labelled its last mark; the management map points at frameworks by position. A page test with every
    unconfirmed claim removed found all three; lists that others point into are blanked, not shortened.
17. **The bot pushes from an old checkout** (3 Dec 2026). A long run started before a code push could not push its
    results; the workflow now pulls (rebase) before pushing, and records the cost even if tests fail.
18. **An AI's judgement must be stored, not only its effect** (3 Dec 2026). The quote finder's "supports only part"
    was written as a status; the next free re-check recomputed the status from the quote and figures and turned 135
    "partly" into "confirmed". The judgement is now kept on the source (`supports: 'partly'`) and `assess` honours it.
    Repaired from the previous commit's notes.
19. **No answer is not "nothing found"** (3 Dec 2026). The search sometimes left a claim out of its answer; those
    were removed as if searched. Now a claim without an answer is left for the next search (26 returned to the queue).
20. **Long page tests and session restarts** (3 Dec 2026). A foreground test run was killed by a worker restart; run
    the full page test in the background and read its output file.
21. **Badges by position break when items are removed** (3 Dec 2026). Withdrawn claims are dropped from lists, so
    "item 3" may be another item afterwards. Claims are now tagged on the data objects themselves (`tagClaims`)
    before anything is removed, and a page test checks no item left carries a removed claim's badge.
22. **Try free runs against real feeds before trusting the numbers** (3 Dec 2026). NVD found about 50 serious
    crypto-related records in one week at CVSS 7; the chart holds 26 hand-picked ones. The bar is now 9, shown for
    30 days. The `collect` mode run cost nothing and showed this before anything was published.
23. **Measure cost per item on a small trial** (3 Dec 2026). The Readiness estimate was about £0.10 an entity; the
    £1 trial showed about £0.19 (web search results are long). A monthly refresh of all 55 would have cost more than
    the whole £10 budget; it is now every 90 days.
24. **Web search quotes are often paraphrases** (3 Dec 2026). Most held Readiness sentences failed only because the
    quote was not copied exactly from the page. A cheap second call that looks for the exact words on the page the
    script already read recovers them, and the same checks then apply.
25. **A class name can already be taken** (4 Dec 2026). The new footer used `.vfoot`, which the vendor panel already
    used, so every vendor panel's foot would have become the version line (caught before release). Grep `index.html` and `app.js` for a
    class before using it.
26. **Draw SVG to the width it is shown at** (4 Dec 2026). A fixed viewBox shrinks text to nothing on the folded
    Fold; the timeline reads its container's width, switches to short labels under 600 px, and the test checks every
    label's box sits inside the picture on every device and scenario.
27. **Don't make the AI sure of a date the script can read** (4 Dec 2026). The first deep search asked Claude for each
    page's exact day and to give none rather than pages outside the dates; six of eight topics came back empty. The
    page usually states its own date (meta tags, structured data, arXiv's "Submitted on"); read it there.
28. **Let the browser's British dates go** (4 Dec 2026). `toLocaleDateString('en-GB', {month:'short'})` writes
    "Sept"; Stuart wants "Sep". Format dates by hand (`next/dates.js`).
29. **A chart's "now" must come from the clock, not the code** (4 Dec 2026). Threats stopped at 2025 and Plan's "now"
    sat at 2026 because the years were typed in. Use `NOW_Y` and `QWIN` (from `clock.json`) and test that every dated
    chart reaches the current year. The compare-with-live test now skips those charts' axis text.
30. **Place marker dots absolutely** (4 Dec 2026). On the Plan track, dots with a label above and dots with a label
    below sat at different heights because the label pushed the dot down. Position the dot and the label separately.
31. **A fixed viewBox chart grows with the screen** (4 Dec 2026). On a 1908px window a 540-wide chart was drawn at
    nearly three times size: huge labels, little information. Cap the drawing's width on big screens, or draw wider.
32. **Rearrange with CSS grid, not by moving elements** (4 Dec 2026). The compare-with-live test reads the page's
    words in order; `grid-auto-flow: dense` puts two blocks side by side without changing that order.
33. **A later stylesheet beats an earlier media query** (4 Dec 2026). `dash.css` loads after the page's own styles,
    so its unconditional two-column Plan grid overrode the page's "one column under 900px" and squeezed the Fold.
    Put layout overrides in the later file inside the same media range.
34. **Top-level `let` is not on `window`** (4 Dec 2026). `window.clockNow` was undefined although `clockNow` worked in
    every script; the header chip silently didn't draw. Test with `typeof name`, not `window.name`.
35. **Switch over by moving files, then forward the old address** (4 Dec 2026). `/next/` became `/` with `git mv`;
    `next/index.html` is now a redirect that keeps `?tab=`; the old page lives on at `/v3/` (asset paths fixed with
    `../`, not `<base>`, which would have broken its `#` links). The compare test now checks `/` against `/v3/`.
36. **Check a shared helper against every container it is used in** (4 Dec 2026). The dashboard cards' tooltips
    called the page's `showTip`, which only knew `.chart` boxes, so every hover threw and nothing showed; no test
    hovered. `dShowTip` finds `.dcard` too, and the 5.1 checks open a chart's items.
37. **Compare content as a set once the layout moves on** (4 Dec 2026). Moving the Mosca test to its own tab broke
    the word-for-word tab comparison with v3. The check now asks that every piece of v3's text is still somewhere.
38. **Redraw a chart when its tab comes back** (4 Dec 2026). The timeline was redrawn while Clocks was hidden (the
    Mosca sliders moved to another tab) and measured 0 wide; it is now redrawn on return to Clocks.
39. **A welcome card hides whatever plays behind it** (4 Dec 2026). The clocks animated on load while the welcome
    covered them, so nobody saw it. The welcome now shows on the first visit only and the animation starts on close.
40. **Keep a "nothing lost" check honest when wording changes on purpose** (4 Dec 2026). Showing Q-Day as a month
    made the v3 comparison fail on "1 Jan 2038". The check allows exactly that pattern (the same date without the
    day) rather than being loosened in general.
41. **Test the path a returning visitor takes, not only the first visit** (4 Dec 2026). Making the welcome card
    first-visit-only removed the only call that started the clock animation for people who had seen it, leaving an
    empty timeline. Found by recording the demo; the rig now reloads as a returning visitor and checks the timeline.
42. **A test that reloads the page inherits the tab it was left on** (4 Dec 2026). New checks that ended on
    Readiness made the "returning visitor" check (which reloads) fail on two devices: the address keeps the tab.
    Each block of checks now goes back to Clocks before it ends.
43. **Keep two AIs' scores only where they agree** (4 Dec 2026). The vendor re-score averages a part only when both
    AIs are within a fifth of its maximum; otherwise the old score stays and the panel says which part was
    disputed. A single model's number would move the grid on one opinion.
44. **Clean AI-found text once, where it enters the page** (4 Dec 2026). Plan rows were written by hand, so a dozen
    places print them without escaping. Rather than escape each (and risk double escaping), rows the weekly run adds
    are stripped of markup characters once on load (`cleanAutoGantt`), and the rig feeds a row full of tags to prove it.
45. **A page check that counts charts exactly fails when real data adds more** (4 Dec 2026). The first research run
    (£0.80) was not published because a check expected exactly two Trends charts; with research data there are four.
    Checks on things data can add say "at least". Its results were kept as an artifact, which this sandbox cannot
    download, so it was run again.
46. **A legend below the fold is a lost legend** (4 Dec 2026). Stuart thought the Threats key had gone: it was under
    the chart, off screen on his 950px-high window. Keys and filters go *above* the chart they control, and the rig
    checks that the key's bottom is above the chart's top.
47. **Don't show a layer whose data is mostly withdrawn** (4 Dec 2026). Five of seven ransomware years had no checked
    source and were withdrawn, leaving a layer of two dots that looked broken. A layer now needs three checked years
    to be offered at all; the weekly research looks for the rest.
48. **"position: fixed" is not fixed inside a transformed parent** (4 Dec 2026). The full-screen chart filled only the
    main column and scrolled with it: `.appmain` kept an identity transform from its entrance animation, which makes
    it the containing block. While a chart is full screen the transform is removed.
49. **Don't close an overlay with history.back()** (4 Dec 2026). The step back is asynchronous; when the tab changed
    straight after, the address ended on the old tab and a reload opened the wrong one. Replace the overlay's history
    entry instead; the back button still closes it.
50. **One source per series** (4 Dec 2026). Ransomware counts differ by a factor of two between trackers; mixing them
    year to year draws trends that are only changes of counter. Each series (FBI complaints; one leak-site tracker)
    takes all its years from one publisher, named in the key.
51. **Precision is a claim** (4 Dec 2026). Showing Q-Day to the month, and moving it three times in one day, implied
    a precision no source has; an expert reader reads that as noise. Dates are shown to the quarter and the clock is
    reviewed monthly, with preprints alone capped at three months.
52. **Say what the headroom is for** (4 Dec 2026). "Q-Day minus the deadline" is only the headroom for data that need
    not stay secret; by Mosca's inequality data with a ten-year shelf life is already late. A headline number needs
    its condition next to it.
53. **Don't mix stories under one sentence** (4 Dec 2026). The Threats sentence said every item was fixed by replacing
    cryptography, which is false for Log4Shell or ransomware. Tag the items by story and let the reader choose.
54. **Scores about named companies need consent and a reply route** (4 Dec 2026). AI-written scores of real vendors
    carry reputational risk; they now sit behind an explicit acknowledgement with a right-of-reply link, and each
    panel is labelled.
55. **A failed check is not evidence against a claim** (4 Dec 2026). NVD rate-limited the weekly check (429) and an EU
    page timed out (504); both turned confirmed claims into withdrawn ones and hid them. Temporary failures now keep
    the last good result for 28 days. Also: more AI quote-searching does not lift "partly checked" claims; they say
    more than their sources, so reword them or find better sources.
56. **When a claim says more than its source, fix the claim, not the search** (4 Dec 2026). Rewrite it sentence by
    sentence, each sentence with its own quote, and let a script and a second AI check each one; keep the old words
    in a log so nothing is lost silently.
57. **A restore must not overwrite what a person changed since** (5 Dec 2026). Publishing a failed run's kept
    `data/` put back an older `text.json`, so the live site said 5.9.0 after 5.9.1 shipped. The restore now keeps
    main's copy of any data file changed by a non-bot commit since that run. Check the live version after every
    publish, not just the local one.
58. **Rewording changes wording the archive comparison expects** (4 Dec 2026). The "nothing from the archived page is
    lost" check failed on every reworded claim. It now allows text whose old wording is logged in `data/reword.json`,
    compared without punctuation and with months shortened ("Jul" vs "July").
59. **Squeezed layouts hide between the test devices** (4 Dec 2026). The rig's tablet (820 px) passed while the
    clock cards squeezed to a word a line at 760–1199 px and the header overflowed at 700–799 px. The rig now sweeps
    eight window widths from 661 to 1199 px.
60. **Copy speech code that already works on Stuart's device** (5 Dec 2026). Two guessed fixes to the tour's voice
    (pause after cancel, resume, retries) did not help in his Edge on Windows 11. The cause was the voice: picking the
    first British natural voice chose Edge's "Ada Multilingual", which would not speak for the page. His energy app
    (stuartokin/energy-resilience, `components/present/voice.ts`) works: it ranks Sonia/Libby first and queues every
    sentence at once after cancel. The tour now does the same. `voicetest.html` (not linked) tries a voice several ways
    and shows which work, for the next time a voice fails on a device we cannot test.
61. **Questions that make people stop beat questions that measure** (5 Dec 2026, 5.11.0). The persona questions were
    rewritten from specialists' frameworks (NCSC timelines, CISA/NSA/NIST factsheet, Dutch PQC Migration Handbook,
    MITRE PQC Coalition, QRAMM). What worked: a concrete scenario ("could you tell the board within a week"), an honest
    "Don't know" that scores lowest, and one "Why we ask" line with its source. Saved answers are kept by question
    position, so a reorder needs a new storage key (`qday_assess2`), or old answers land on new questions.
62. **Edit Stuart's copy, not ours** (5 Dec 2026). He had pasted the NCSC quote into the article pack, so the update went
    into his uploaded Word file (python-docx: replace runs, add the image, add table rows), not a regenerated one. In
    this sandbox a long-running local web server can be refused; start a small server inside the capture script
    instead, as the test rig does.
63. **The public address is horizonqltd.com** (6 Dec 2026). Stuart wants horizonqltd.com/Qday-Research on anything
    readers see (images, video, article, link previews), never stuartokin.github.io. Check `shareUrl` and the og tags.
64. **Test the sentence splitter with numbers** (6 Dec 2026, 5.11.2). The tour split sentences with a pattern that
    needed a space after the full stop; "headroom: 1.9 years" failed it and the words before the decimal were silently
    skipped, not spoken. Split only at "full stop + space". And a failing voice must carry on from the sentence that
    failed, not start the step again (Stuart heard the opening line twice).
65. **A fix you cannot reproduce needs every route closed, and a way to see** (6 Dec 2026, 5.11.3). The 5.11.2 fix
    for the repeated opening line handed over "from the failed sentence", but Edge can report an error after the
    sentence was said, so it was said again. Treat an error after onstart as "carry on with the next sentence", guard
    against a second onstart and a double start, and add `?tourdebug` so Stuart's next report shows what happened.

66. **"Only the first time" points at start-up, not at the logic** (6 Dec 2026, 5.11.4). Three rounds of guards on the
   sentence queue did not stop the repeated opening line, because it only happened on the first tour after a refresh:
   Edge's online voice was still starting (voices not loaded, first utterance replayed). A short video and "it is
   fine the second time" was the clue. Fix: wait for the voices and speak a silent warm-up once per page before the
   first real sentence. Ask early whether a fault happens every time or only the first time.
