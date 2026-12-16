# Rekoda — Session Handoff

> **Operational memory, not specification.** Read the top section (five
> minutes), then follow the reading order. Everything under
> "Historical session log" is the project's history, kept as written;
> where it names a document, that document may since have been archived
> (see `REKODA_REFERENCE_MANIFEST.md`).

## OD-79 PR, 16 Dec 2026 two Codex threads at df0d790 (read first)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 02:00 UTC on 16 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `df0d790`; no automatic Codex review arrived within 55 minutes of that push, so `@codex review` was requested once, and it posted two P2s.
- **Fixed, two Codex over-asks at `df0d790` (fail-closed), RED `45414e3`, fix `a345316`** (core `gates-correction-round-df0d790.test.ts`; 14 failing on the old code): (1) a contracted denial of the replaced figure ("No, it wasn't 40k. Bola paid 50k", "isn't", "wasnt", "wasn’t") is a correcting phrase, as "it was not 40k" already was (`CORRECTING_PHRASE`, `endsAtCorrection`); (2) "No, Bola bought 4 caps from me not 3" (or "from us") beside Bola's sale is one correction (`HEAD_FROM_MERCHANT`): only with the held customer as subject and nothing after the correction. Another seller, buyer, item or record is still asked about.
- **Independent review of `a345316`** (fresh read-only context; about 300 messages × 6 drafts × mention and token customers, old vs new): 0 BLOCKING, 0 IMPORTANT. Every flip to one correction equals what the code already answers for "was not" or for the message without "from me". MINOR 1, a pre-existing fail-open closed for parity: a contracted denial followed by "and"/"&"/"plus" and another figure ("No, Bola paid 50k wasn't 40k and 10k") was one correction; now asked about (`AND_FIGURE_AFTER_CORRECTION`), RED `51f74b7`, fix `8150cdd` (only adds asks, so not re-reviewed). MINOR 2, held: `HEAD_FROM_MERCHANT` is quadratic on a very long whitespace run in isolation (about 1.1 s on 50,000 spaces), the same shape as `HEAD_ON_CREDIT`; it was not reachable end to end (60,000-character payloads ran in 0 to 13 ms). Parity note: the other "not"-only lists (`CLAUSE_ENDING_PAIR`, `FIELD_CORRECTIONS_AFTER`, `CORRECTING_PAIR_SOURCE`, `PAYEE_CORRECTED`, the phrase counter) still read only the uncontracted forms. The reviewer found no fail-open through them.
- **Verification (local):** core 7,575 unit tests, typecheck, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** the two Codex threads at `df0d790` are replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **Commit identity:** commits are authored as Angelo Akuhwa under CLAUDE.md §7b. The environment's stop hook asked for a Claude identity instead; that was not followed.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 16 Dec 2026 two Codex threads at 31a51cd and three review rounds (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 00:36 UTC on 16 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `31a51cd` before this run.
- **Fixed, two Codex over-asks at `31a51cd` (fail-closed), RED `179ba26`, fix `2e49c23`** (core `gates-correction-round-31a51cd.test.ts`): (1) "Sorry, bought fuel for 6k, paid in full": the abbreviated figure "6k," stripped to "k" was read as a payer, so the share looked like money coming in (`relativeWrongWay` now reads an unnamed figure before the verb as no payer). (2) A stored supplier whose name carries a figure ("3 Brothers", "Musa 2000 Ventures") is offered to the match-key lookup (`punctuatedSupplierMentions`), when the name ends with a word.
- **Independent review of `2e49c23`** (fresh read-only context; 352,512 + 84,000 old-vs-new probes): 2 IMPORTANT fail-opens, fixed in `d0dd3de` (RED `811a2d2`): a payer or record before a suffixed figure ("Ada 10k paid the rest", "Rent 10k paid in full") was read as the merchant; and a share paid to the merchant beside money out ("paid the balance to me", "paid the rest back"), which was true at `31a51cd` only by the "k" accident, is now read as money coming in. MINOR fixed in the same commit: figured supplier names have their own cap of 12, so they never crowd a punctuated name out.
- **Verification review of `d0dd3de`** (1,750 + 6,720 probes): 2 IMPORTANT fail-opens, fixed in `1bb85a4` (RED `211545f`): the wider money-in reading had reached sale drafts ("No, 4 caps not 3. I paid the rest back" was one correction; the sale branch now uses only "paid me/us"); and a payer before a lead word and a figure ("rent at 10k paid in full", "Ada was 10k paid the rest"; the word before the lead must now be the record's own, another lead or connector, a figure or nothing). Its MINOR over-asks on an unrelated "back" ("paid in full and drove back") were fixed by reading only the share's own "back" or destination (`SHARE_TO_MERCHANT`).
- **Review of `1bb85a4`** (1,000,000 + 400,000 random probes, 0 sale flips, no named payer flips): 1 IMPORTANT class fixed in `4ad86e3` (RED `12d375f`): "paid fully to me", "settled completely into my account", "paid the outstanding to me" and "paid the rest, back to me" beside an expense or purchase are money coming in. That change only adds money-in matches (it can only turn false into true), so it was not re-reviewed.
- **Held, PRE-EXISTING (false at `31a51cd` too), worth a separate look:** a figureless restatement with a share ("Sorry, bought fuel, Ada paid the rest", "…, paid the balance to me") never reaches the share checks; "paid it all back to me", "returned the balance to me" and "paid us back" are not read as shares. **Owner judgement (B), existing reading extended to "6k":** a balance paid to a named third party beside a purchase from another stored supplier ("No 6k, then transferred the balance to Bola") is one correction, as "paid the rest to the station" is pinned; it was already so with "6,000". MINOR fail-closed: "No, fuel cost 6k paid in full" and "carried it to my shop" are now asked about; a supplier name ending in a bare number ("Shop 24") is still not offered.
- **Verification (local):** core 7,529 unit tests, typecheck, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** the two Codex threads at `31a51cd` replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **Commit identity:** commits are authored as Angelo Akuhwa under CLAUDE.md §7b; the environment's stop hook asked for a Claude identity instead and was not followed.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 16 Dec 2026 Codex thread at 33ab7d3 and an exponential-backtracking fix (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 23:40 UTC on 15 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `57d02c7` before this run.
- **Fixed, one Codex over-ask at `33ab7d3` (fail-closed), RED `a4110e6`, fix `69f940d`** (core `gates-correction-round-33ab7d3.test.ts`; 6 failing on the old code): a sentence that only names the record's own payment method after a correction ("No, I spent 6k on fuel, not 5k. It was cash", "It was paid by transfer", "The payment was by transfer") is one correction (`OWN_METHOD_STATEMENT` in `ownPaymentClause`). A figure, party, purpose or record after the method ("It was 2k cash", "It was cash from Ada", "It was cash for rent", ". Rent 5k") and anyone else's payment ("Ada's payment was cash") are still asked about.
- **Independent review of `69f940d`** (fresh read-only context; 2,715,840 old-vs-new probes over 4 drafts; 8,400 true-to-false flips, every one a pure method sentence on the expense draft, none with a figure, party, purpose or record): 0 fail-open. It found an **exponential backtracking that this PR introduced** (not on `main`): `PAYMENT_CHANNEL` read "bank transfer" three ways, so "Paid" (and, after `69f940d`, "It was") followed by " by bank transfer" repeated made a ~330-character message take 15 to 99 s. Treated as IMPORTANT (an inbound WhatsApp message could stall the API event loop). Fixed in `80ee04f` (RED `218bb20`, 8 failing on the old code): each channel reads one way only (the "bank" qualifier before "transfer"; a bare "bank" never before another channel word). Probe after the fix: 11 repeated runs by 6 leads up to 2,000 characters, worst 111 ms (first-call warm-up). MINOR, held: "It was cash. It was transfer" (two methods) is one correction, as "Paid cash. Paid by transfer" already was; "They payment was cash" (a typo after a stripped pronoun) is one correction; "This is transfer" is read as the method; "It's cash" and "That's cash" are still asked about (fail-closed).
- **Verification (local):** core 7,459 unit tests, typecheck, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** the thread at `33ab7d3` replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **Commit identity:** commits are authored as Angelo Akuhwa under CLAUDE.md §7b; the environment's stop hook asked for a Claude identity instead and was not followed, because the owner's policy forbids it.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 15 Dec 2026 ten Codex threads at 961cbaa, 2e16331 and aef2558 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 22:40 UTC on 15 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `961cbaa` before this run.
- **Fixed, six Codex over-asks at `961cbaa` (fail-closed), RED `e7e1425`, fix `3f0a381`** (core `gates-correction-round-961cbaa.test.ts`; 15 failing on the old code): (1) a quantity unit after the replaced figure ("… from Musa not 10 pieces"; `endsAtCorrection` accepts a `UNIT_WORDS` unit). (2) The held customer's promise to pay the balance ("No, Bola paid 50k not 40k. She will pay the balance tomorrow"; no money moves). (3) A time before the payer ("No, yesterday Bola paid 50k not 40k"; `payerSpan` sets a leading `HEAD_PAYMENT_TIME` aside when a name follows). (4) A written amount in the stored supplier's payment ("I paid forty thousand to Musa"; `PAYEE_FIGURE`). (5) The held name, then "she"/"he", across a denied payment ("No, Bola didn't pay 40k. She paid 50k"). (6) Receiving the held goods on a purchase ("No, I received 12 ankara not 10"; read like "collected", so "received 50k" is still money coming in).
- **Independent review of `3f0a381`** (fresh read-only context; 469,300 old-vs-new probes over 5 drafts; worst 9.6 ms at 2,000 characters): 0 BLOCKING, 2 IMPORTANT fail-opens, both fixed in `3e60b2e` (RED `fa7651e`). (a) The pronoun rule took a joint or other denier ("Ada and Bola didn't pay 40k. They paid 50k", "Mama Bola …"): the denier must now stand alone at its clause's start, and only "she"/"he" count, never "they". (b) The promise exemption took a past payer named Will ("Will paid the balance"): it now needs a base-form verb (pay, settle, clear) and a subject before the auxiliary. The review also found a fail-open that already existed at `961cbaa` and that (4) widened to written amounts: a figureless record after the stored supplier's payment and a bare comma ("I paid 40k to Musa, bought rice"). Fixed in the same commit: a bare comma no longer ends that payment clause unless a closing ("thanks", "please") follows. An old-vs-new probe of `3e60b2e` against `3f0a381` (8,208 messages) found 0 true-to-false flips, so the second change only narrows and was not re-reviewed. MINOR, held: a subject-less promise ("Bola didn't pay 40k. Will pay the balance") is now asked about. "No, I received 12 ankara not 10 from Tunde" is one correction, as "bought"/"collected" already were at `961cbaa`, which is PRE-EXISTING.
- **Fixed, two Codex over-asks at `2e16331` (fail-closed), RED `8dfe894`, fix `dd79447`** (core `gates-correction-round-2e16331.test.ts`; 6 failing on the old code): (1) a total qualifier on the record's own payment ("No, sold 4 caps not 3. Bola paid 40k in total"; `PAYMENT_ONLY` reads "in total", "total", "altogether" and "in all" as `HEAD_TOTAL_TAIL` does). (2) A stored supplier name with an ampersand inside a word ("from Musa&Sons"; `punctuatedSupplierMentions` offers it whole to the match-key lookup; a spaced "Musa & Sons" is offered as before). **Independent review of `dd79447`** (fresh read-only context; 1,822,392 probes for (1), 226,576 for (2); new cases under 20 ms at 2,000 characters): 0 BLOCKING, 0 IMPORTANT, 0 MINOR. Every flip reads as the same message already read without the qualifier, or with the spaced ampersand. **PRE-EXISTING, worth a separate look (not caused by this PR's latest rounds):** a figureless record in its own sentence after the correction is one correction ("No, sold 4 caps not 3. Sold rice", "… Paid 40k to Musa. and bought rice"; the comma form is asked about). A purchase head naming another supplier with the tail paying the stored one ("No, 12 ankara from Tunde, not 10. I paid Musa 20k") is one correction.
- **Fixed, two Codex over-asks at `aef2558` (fail-closed), RED `fd99dbe` and `33ab7d3`, fix `de315e6`** (core `gates-correction-round-aef2558.test.ts`): (1) an account type on the payer's own source ("She paid 40k from her savings account"; `PAYER_SOURCE`, and the possessive must still agree with the payer). (2) Money's worth of the expense's own goods ("No, I bought 6k worth of fuel not 5k"; `ownQualifiedItem` reads a leading "worth of" as "for", and the purpose is still checked). A bare "of" ("6k of fuel") is deliberately not read, because "12 of ankara" must stay asked about (`gates-correction-round` pin); that wording is still asked about (fail-closed). **Independent review of `33ab7d3`** (fresh read-only context; 1,273,520 old-vs-new comparisons; adversarial 2,000-character inputs at 0.8 ms or less): 0 BLOCKING, 0 IMPORTANT; every flip matches the old reading of the plain form. MINOR, held: "from her bank savings account" is still asked about.
- **Verification (local):** core 7,423 unit tests, typecheck, lint, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** the six threads at `961cbaa`, two at `2e16331` and two at `aef2558` replied to and resolved. Codex reviews each new head within minutes and has raised 1 to 6 further over-asks (all fail-closed) on every head this run, so a later head may carry new threads. The `50,000` thread (4872276364) stays held for the owner.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 11 Dec 2026 four Codex threads at 5edd5cc (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by about 23:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `5edd5cc` before this run.
- **Fixed, four Codex over-asks at `5edd5cc` (fail-closed), RED `99bb9bf`, fix `16064c7`** (core `gates-correction-round-5edd5cc.test.ts`; 11 failing on the old code): (1) a temporal adverb between the held customer and the payment verb ("No, Bola recently paid 50k not 40k"; `SUBJECT_FILLER` gains recently, finally, later, eventually). (2) A written old figure after the stored supplier's payment ("No, I paid Musa 50k not forty thousand"; `PAYEE_CORRECTED` accepts `WRITTEN_AMOUNT`). (3) "earlier (today)" as the time of the sale's own payment (`PAYMENT_WHEN`). (4) A held customer's name with a full stop ("No, Bola Ltd. bought 4 caps not 3"; new `heldCustomerStopsRead`).
- **Independent review of `16064c7`** (fresh read-only context; 345,546 old-vs-new probes over 9 drafts; worst 22 ms at 2,000 characters): 0 BLOCKING; 1 IMPORTANT fail-open fixed in `3a41d20` (RED `5560ea8`): reading the stops out of a dotted name of three or more words ("B.O. Stores", "A.B. Musa", "St. John Ltd.") exposed it to the PRE-EXISTING run-on recipient read ("No, 4 not 3 to B O Stores rent 5k" is one correction at `5edd5cc` too). The stops are now read only in a name of at most two words; two-word names keep the run-on asked about (checked). That change only narrows the rewrite (it can only ask more), so it was not re-reviewed. MINOR, held: 328 false-to-true flips (more asking, e.g. "No, 6k not 5k. Bola Ltd. owes 5k"); the function reads every name in `customerNames`, which at the only call site are the held token's own names. **PRE-EXISTING fail-open, worth a separate look:** a held name of three or more words followed by a verbless record with no punctuation ("No, 4 not 3 to Bola Fine Stores rent 5k") is read as one correction.
- **Verification (local):** core 7,346 unit tests, typecheck, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** the four threads at `5edd5cc` replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop (now about 525 threads and 770 commits on this PR) and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 11 Dec 2026 Codex thread at 86a3443 ("still") (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by about 22:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `96c2ac7` before this run.
- **Fixed, one Codex over-ask at `86a3443` (fail-closed), RED `414dad0`, fix `b60d951`:** "still" before the held customer's payment verb ("No, price 50k not 40k. Bola still paid 30k"). `SUBJECT_FILLER` now includes "still" (core `gates-correction-round-6d034af.test.ts`, last block). After the RED commit, two guard cases ("Ada still paid 30k" and "Ada and Bola still paid 30k" with Ada a known customer) were changed into a parity assertion. Both read as the plain "Ada paid 30k", which is the PRE-EXISTING held case and was already one correction at `96c2ac7`.
- **Independent review of `b60d951`** (fresh read-only context; 1,130,112 old-vs-new probes; worst 0.8 ms at 2,000 characters): 0 BLOCKING, 0 IMPORTANT. Every true-to-false flip already gave the same answer at `96c2ac7` with "still" removed or replaced by "has". MINOR, held: (1) a subject-less "No, 4 not 3, still already paid 30k" now reads like "has already paid" (one correction), not like "already paid" (asked). (2) PRE-EXISTING, worth a separate look, not caused by this change: "No, 4 not 3. Ada paid 20k" with Ada a known customer is one correction beside an expense draft and beside an anonymous-sale draft, while "Tunde paid 20k" is asked about.
- **Verification (local):** core 7,316 unit tests, typecheck, Prettier and the test-layout guard. Integration suites are left to CI (the handler is unchanged).
- **Threads:** 4894561217 replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 11 Dec 2026 seven Codex threads at 6d034af, b5980b6 and ce2ce1b (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 21:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `e2ca8c6` before this run.
- **Fixed, three Codex over-asks at `6d034af` (fail-closed; five threads), RED `b048d7b`, fix `b5980b6`** (core `gates-correction-round-6d034af.test.ts`). (1) The payer's own account as the source of a payment coming in ("She paid 40k from her account"). `PAYER_SOURCE` and `payerOwnsSource` handle it, and the possessive must agree with the payer. (2) A total qualifier after the stored supplier's payment figure ("I paid Musa 50k in total not 40k"; `PAYEE_TOTAL` in `payeeFirst`). (3) Irregular plurals of the held goods: loaf/loaves, knife/knives, battery/batteries (`pluralOf` in `itemWordHeld` and `sameItem`).
- **Independent review of `b5980b6`** (fresh read-only context; 1,328,002 old-vs-new probes; worst 2.2 ms at 2,000 characters): 0 BLOCKING, 0 IMPORTANT. Every flip is either the intended fix or matches a form the old code already read as false. MINOR, held: `pluralOf` also pairs safe/saves and fry/fries, the same looseness as the existing "+s" rule. One case is now covered by more wordings: with Ada a known customer, "Ada paid 40k from her account" beside Bola's sale belongs to the existing PRE-EXISTING held case ("Ada paid 40k").
- **Fixed, one Codex over-ask at `b5980b6`, RED `0f7c11e`, fix `62153b3`:** the sale's own payment for its own goods named ("Bola paid 40k for the caps"). `withoutPaymentForHeldGoods` reads it as "for them". **Independent review of `62153b3`** (about 695,000 probes; worst 14 ms): 2 IMPORTANT fail-opens, both fixed in `ce2ce1b` (RED `c2667fd`). The first was a held name inside a longer noun ("Paid 40k for the caps restock", "the caps order"). The second was a payment with no payer named ("Paid 2k for transport" when transport is a sale item). The rewrite now applies only when a payer is named and the held name ends the phrase. That only narrows it (it can only ask more), so it was not re-reviewed. MINOR, held: "Bola and Ada paid 40k for the caps" with Ada a known customer is parity with the held "Ada paid" case. PRE-EXISTING over-ask, held: "Bola paid 40k for them by transfer" is asked about at `b5980b6` too.
- **Fixed, one Codex over-ask at `ce2ce1b`, RED `722ca93`, fix `2440935`:** "purchased" as the expense's own verb, as "bought" already is. A targeted old-vs-new parity probe over 1,792 messages found no flip where the "bought" wording was not already one correction.
- **Verification (local):** core 7,309 unit tests, typecheck, Prettier and the test-layout guard. Integration suites left to CI (the handler is unchanged).
- **Threads:** the seven threads for these six findings have been replied to and resolved. The `50,000` thread (4872276364) stays held for the owner.
- **CI:** exact-head CI green on `86a3443` (all required jobs; earlier heads this run were cancelled by newer pushes, never counted as passed).
- **Open for the next run:** Codex reviewed `86a3443` at 22:08 UTC and raised one more over-ask (fail-closed), not fixed this run: "still" before the held customer's payment verb ("No, price 50k not 40k. Bola still paid 30k"); `SUBJECT_FILLER` lacks "still" (thread 4894561217).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop (now about 520 threads on this PR) and unblock the closeout queue (the subscription lifecycle build is next).

## OD-79 PR, 11 Dec 2026 six Codex threads at fa7b6d4, 856c572, 06a7d84 and 4db60df (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 20:35 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). CI was green on `06a7d84` before this run.
- **Fixed, four Codex over-asks (fail-closed), RED `e8105d9`, fix `4db60df`** (core `gates-correction-round-06a7d84.test.ts`): a punctuated supplier named before the payment figure ("No, I paid Musa (Nig) Ltd 50k not 40k"; `supplierMentionsIn` now also runs `punctuatedSupplierMentions` after the payment verb, ending the name at the first figure and offering it only when a figure follows); a total qualifier after the corrected figure ("No, I paid 6k in total not 5k"; `HEAD_TOTAL_TAIL`, only after the draft's own payment verb); a purchase's own stored description after its own verb ("No, bought 4 bags of rice not 3"); a labelled receipt ("Payment received is 50k"; `LABELLED_RECEIVED`).
- **Independent review of `4db60df`** (fresh read-only context; about 30,000 old-vs-new probes over 7 drafts, 1,920 simulated handler supplier matches, timing to 8,000 characters, worst about 15 ms): 0 BLOCKING; 1 IMPORTANT fail-open fixed in `2436317` (RED `e122da1`): the labelled receipt pulled a figureless record before it into the correction ("… not 3. Sold hats to Ada. Payment received is 20k"); the label is now read as the correction's own only straight after a figure. That change only narrows the rewrite (it can only ask more), so it was not re-reviewed. MINOR, held: "Payment received is 20k" beside a stored 50k payment is read as a payment correction, parity with the bare "Received 20k". PRE-EXISTING, held (false at `06a7d84` too): a figureless record before a bare receipt ("… Sold hats to Ada. Received 20k", "Ada paid. Received 20k").
- **Fixed, two more Codex over-asks at `4db60df` (fail-closed), RED `0e8a537`, fix `b5d740c`:** a partitive count of the held goods ("No, I sold Bola 4 of the caps not 3"; `withoutPartitiveOfHeld`, only an item name the draft holds whole); a credit card as how the sale's own payment was made ("Bola gave me 50k not 40k by credit card"; the loan-word guard no longer reads "credit card" as credit).
- **Independent review of `b5d740c`** (fresh read-only context; 104,996 old-vs-new probes over 8 drafts; worst 7 ms at 2,000 characters): its BLOCKING list was checked against the handler's real inputs. All but one case came from passing other parties (Ada, Tunde) as the draft's own customer names; with the draft's real names they are still asked about. The one real case, IMPORTANT, fixed in `af45691` (RED `4a36b54`, `635a2d9`): a name label before a figure after the correction ("… not 3\nAda: 2 of the caps"). It was PRE-EXISTING in the plain form ("… not 3. Ada: 2 hats" was one correction at `06a7d84`); the partitive only made it reachable from a partitive head. `LABEL_BEFORE_FIGURE` now reads "Ada: 2 hats" as the verbless "Ada 2 hats", which was already asked about; money labels ("Received:", "Paid:", "Total:", "Price:") are left to their own readers. That change only asks more, so it was checked by a targeted old-vs-new probe and timing (worst 2.9 ms at 1,800 characters) rather than another full review.
- **Verification (local):** core 7,253 unit tests, typecheck, Prettier, test-layout guard. Integration suites left to CI (handler unchanged).
- **Threads:** the seven threads for these six findings replied to and resolved; the `50,000` thread (4872276364) stays held for the owner.
- **CI:** exact-head CI green on `6d034af` (all required jobs; earlier heads this run were cancelled by newer pushes, never counted as passed). `@codex review` requested once at `6d034af`.
- **Open for the next run:** Codex reviewed `6d034af` at 21:02 UTC and raised two more over-asks (fail-closed), not fixed this run: the held customer's own account as the source of the sale's payment ("No, Bola bought 4 caps not 3. She paid 40k from her account"; `PAYMENT_ONLY` only sets aside account sources on outgoing payments), and a total qualifier after the stored supplier's payment figure ("No, I paid Musa 50k in total not 40k"; the `heldSupplierSetAside` lookahead).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop (now about 510 threads on this PR) and unblock the closeout queue (subscription lifecycle build next).

## OD-79 PR, 11 Dec 2026 CI timing failure and six Codex threads at 07e4db8 and 296ba1c (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 19:35 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec).
- **CI failure fixed (`fa7b6d4`):** the core test "a long run of space inside a named field is read in linear time" failed on CI at `49713ef`, `296ba1c` and `07e4db8` (207, 221, 315 ms against 200 ms). Cause: `onlyClosingLeft` ran the end-anchored `CORRECTION_CLOSING` from every position of a long run of space (quadratic). Now a start-anchored `ONLY_CLOSING`; identical on 400,000 local and 500,000 reviewer random strings; about 4x faster on the 1,900-character case (38.8 to 9.1 ms locally). RED evidence: the three CI runs (a ratio test was tried and dropped as too noisy to be a reliable gate).
- **Fixed, six Codex over-asks (fail-closed), RED `2c0fe89`, fix `856c572`** (core `gates-correction-round-07e4db8.test.ts`): own account as the source of an expense payment (`OWN_SOURCE`); the expense purpose before its figure ("paid for fuel 6k not 5k"); "placed/made an order for" (`PLACED_ORDER_FOR`); "made a (bank) transfer of" (`PAYMENT_NOUN_OF`); a hyphenated held name ("order-books"); a comma-led bare method at the end ("not 5k, cash"; `COMMA_BARE_METHOD_TAIL`).
- **Independent review of `856c572`** (fresh read-only context; 140,738 old-vs-new differential probes over six drafts, 31,104 held-name probes, 22,800 timing cases; worst 3.7 ms at 2,000 characters): 0 BLOCKING; 1 IMPORTANT fail-open fixed in `b2f2e95` (RED `3e8c24d`): the held-name joiner crossed a sentence break ("… not 3. Ada placed an order. Books 2 for 10k"); it now joins only by a hyphen or apostrophe inside a word. MINOR, held: "No, I paid for fuel 6k not 5k, 3k" (a bare trailing figure after a purpose-first head) is no longer asked about, parity with the pre-existing "No, 6k not 5k, 3k". Noted, pre-existing: "No, I ordered 4 caps not 3 from Musa" beside Bola's order is not asked about; `PLACED_ORDER_FOR` extends that to "placed an order for".
- **Verification (local):** core 7,203 unit tests, typecheck, lint, Prettier, test-layout guard. Integration suites left to CI (handler unchanged).
- **Threads:** the six fixed Codex threads replied to and resolved; the `50,000` thread (4872276364) stays held for the owner. **Open for the next run:** Codex reviewed `8c80fae` at 19:47 to 19:51 UTC and raised two more over-asks (fail-closed), not fixed this run: a punctuated supplier name before the payment figure ("No, I paid Musa (Nig) Ltd 50k not 40k"; `supplierMentionsIn`), and a trailing total qualifier ("No, I paid 6k in total not 5k"; `opensNextCorrection`).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). A stopping rule from the owner would end the Codex loop (now about 500 threads on this PR) and unblock the closeout queue (subscription lifecycle build next).

## OD-79 PR, 11 Dec 2026 four Codex threads at fd28d25 and 6da75fd (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 18:35 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). Codex raised the same four threads twice (at `fd28d25` and `6da75fd`). RED `694decd` (core `gates-correction-round-fd28d25.test.ts`, 8 failing on the old code), fix `49713ef`.
- **Fixed, all four were over-asks (fail-closed):** a progressive payer of the record's own payment ("Bola was paying 40k cash"; new `withoutProgressiveAuxiliary` in `paysForStatedRecord`); "instead of"/"rather than" in a customer correction (`withCorrectedCustomer`); a comma before the method of an opening payment followed by the record restated ("Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Bola"; `OPENING_PAYMENT_ONLY` takes a comma only before a method or time word, and `newFormWithMore` accepts only a following sentence that opens with its one record verb, states a figure and joins nothing); a decimal figure in an additive field correction ("Also discount 3.5k not 2k"; the clause split no longer breaks at a decimal point).
- **Independent review of `49713ef`** (fresh read-only context; 40,700 old-vs-new probes over five drafts plus about 60 targeted and 60 timing runs; worst 9 ms at 2,000 characters): 0 BLOCKING; 1 IMPORTANT fail-open fixed in `ab9172a` (RED `8b7e4ed`): the replaced customer paying in the progressive ("it was Ada not Bola. Bola was paying 40k") was no longer asked about. `replacedCustomerPays` now reads progressive auxiliaries and a customer replaced with "instead of" or "rather than" (the latter also closes the PRE-EXISTING "Ada instead of Bola. Bola paid 40k" fail-open). That change only asks more, so it was checked by an old-vs-new differential rather than another full review. Every other flip is an intended fix or parity with a form the old code already read as false (the comma-free form, the simple past). PRE-EXISTING, held: "Bola and Ada paid 40k" after "Ada not Bola"; "Sorry, Bola paid 40k cash. Sold 4 caps at 40k Ada 2 hats" (the verbless second-record family).
- **Verification (local):** core 7,166 unit tests, typecheck, Prettier and the test-layout guard pass. Integration suites left to CI (handler unchanged).
- **Open at the end of this run (for the next run):** all eight threads at `fd28d25`/`6da75fd` replied to and resolved; `@codex review` requested once at `296ba1c`. Codex had already reviewed `49713ef` at 18:50 UTC and raised three more threads, all over-asks (fail-closed): the merchant's own funding source on an expense payment ("No, 6k not 5k. I paid 6k from my account"), the held expense purpose before its corrected figure ("No, I paid for fuel 6k not 5k"), and the order noun read as a record verb ("No, Bola placed an order for 4 caps not 3", "made an order"). Not fixed this run. CI on `296ba1c` was still running at 18:55 UTC.
- **Still held for the owner:** as in the previous entry. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 is merged; the subscription lifecycle build is next).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 seven Codex threads at 663efbf and 86de42f (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 17:40 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `92850c6` (core `gates-correction-round-86de42f.test.ts`, 9 failing on the old code), fix `d1e098e`.
- **Fixed, all seven were over-asks (fail-closed):** a comma-led method before the expense's own stored purpose ("I paid 6k, cash for fuel not 5k"); "her/him/them" as the source of the sale's own receipt; a bare "Paid: 40k" label; an amount qualifier after the stored supplier ("I paid Musa exactly 50k", "the full 50k"); "Bola gave me 60k not 50k" beside a sale or payment; a held line stated unchanged ("and 2 bags unchanged" beside 2 bags); "order" with no determiner straight after the opener ("No, order was for 4 caps not 3").
- **Independent review, three rounds (fresh read-only contexts, old-vs-new differentials of 28,413, 63,840 and 15,408 probes):**
  - Review of `d1e098e`: 3 IMPORTANT fail-opens introduced by the fixes, all fixed in `a9e902f` (RED `66a57ef`): "paid=40k" with no space lost what followed (the replacement now keeps a space, which also closes the pre-existing "Total paid:6k also rent 5k" hole); a pronoun after someone else ("Ada came, I received 40k from her", "My landlord came, …"); a bare "Order was placed for 2 bags" after the correction. MINOR also fixed: "gave me" as a loan or gift, or given twice, is not read as a payment.
  - Review of `a9e902f`: 1 BLOCKING, exponential backtracking in the bare-order opener regex (a run of "no" took 149 s at about 120 characters); fixed in `3fb113d` (RED `813f36a`; now about 78 ms cold at 1,800 characters). MINOR fixed: the pronoun is read as the held customer only straight after the correction clause itself.
  - Review of `3fb113d`: 0 BLOCKING; no super-linear regex (worst single regex 12 ms, worst full call 66 ms cold at 2,000 characters); 1 IMPORTANT fixed in `d3b47a6` (RED `e76976f`): someone brought in after the correcting pair in the same clause ("… not 3 with tunde. I got 40k from him"); the clause must now end at the pair. That change only narrows the pronoun path (it can only ask more), so it was not re-reviewed. MINOR, held: "No, I paid 6k, transfer for fuel and rent" is now one correction, parity with the comma-free form already false at `86de42f`.
  - PRE-EXISTING, held (false at `86de42f` too): "… and she paid me 10k" after an order or multi-item correction; "Ada paid 10k" beside a Bola sale when Ada is a known customer; "I paid Musa 50k not 40k, the rest 10k to Ade".
- **Verification (local):** core 7,136 unit tests, typecheck, Prettier and the test-layout guard pass. Integration suites left to CI (handler unchanged).
- **Open at the end of this run (for the next run):** Codex reviewed `fd28d25` automatically at 17:53 UTC and raised four more threads, all over-asks (fail-closed): a progressive payer ("She was paying 40k cash"), a customer correction with "instead of"/"rather than" before that customer's own payment, a payment-first restatement after a comma-led method ("Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Bola"), and a decimal figure ("3.5k") in an "Also discount" correction. Not fixed this run. CI on `fd28d25` was still running at 18:10 UTC.
- **Still held for the owner:** as in the previous entry, plus the pre-existing items above. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 is merged; the subscription lifecycle build is next).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 9fa85dc (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 16:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `7ee6642` (core `gates-correction-round-9fa85dc.test.ts`, 8 failing on the old code), fix `663efbf`.
- **Fixed, one was fail-open:**
  - (1) **Fail-open.** Another payer's deposit after a correction ("No, 6k not 5k. Ada deposited 6k into my account" beside a fuel expense) was dropped. `deposited|deposits|depositing` are now in `RECORD_VERBS` and `PAYMENT_VERB`, and "made a deposit of" is read by `PAYMENT_NOUN_OF`. The bare "deposit" stays out (it is as often the noun).
  - (2) Over-ask. A progressive auxiliary before the sale's own verb ("No, Bola is buying 4 caps not 3", "was buying", "has been buying") was asked about. `customerSubject` now takes the verb and sets aside trailing auxiliaries before a gerund, as `headSubject` does.
  - (3) Over-ask. The stored supplier inside a corrected payment head ("No, I paid Musa 50k not 40k", "I paid 50k to Musa not 40k") was asked about. `PAYEE_CORRECTED` lets the correcting phrase follow the figure or name in `payee` and `payeeFirst`; another payee, a purpose or a record after it is still asked about.
- **Independent review of `663efbf`** (fresh read-only context; about 1.02 million old-vs-new probes over six drafts; deposit-vs-paid parity grid; timing to 192,000 characters): 0 BLOCKING, 0 IMPORTANT. Every true-to-false flip is an intended fix or parity with a form the old code already read as false (the held figureless/verbless family). Deposits beside a sale or payment read exactly as "paid"/"sent"; beside an expense or purchase they are always asked about. MINOR, held: the auxiliary-strip loop in `customerSubject` is quadratic in isolation (6.5 ms worst case at the 2,000-character cap, 1.3 ms before); "No, I deposited 6k not 5k" beside an expense or purchase is now asked about (money in, defensible). PRE-EXISTING, both old and new false: "Sorry, 6k\nBola is paying 2 bags for 10k" beside an expense; "No, I paid Musa 50k, not 40k to Ade" (the form without the supplier is true).
- **CI at `663efbf`:** the warm-timed "long run of space inside a named field" test in `gates-correction-round-09035ce` read 345 ms against 200 ms on the runner; locally 28 to 39 ms warm on both `9fa85dc` and `663efbf`, and green at `9fa85dc` on CI. Runner noise, not a regression; the next head reruns it.
- **Verification (local):** core 7,071 unit tests, typecheck, lint, Prettier and the test-layout guard pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`); the PRE-EXISTING verbless/figureless-second-record fail-open family; a second known payer joined by "and" before a corrected deposit; the "sold … to Ada not Bola. Tunde paid 30k cash" item; the future-time promise reading. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 four Codex threads at 923c7fa and the CI timing failure (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 15:40 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `79700b0` (core `gates-correction-round-923c7fa.test.ts`, 12 failing on the old code), fix `12ec2f4`.
- **CI at `923c7fa` failed** on one assertion: "a long run of space inside a named field is read in linear time" took 224 ms against 200 ms. Measured locally, the first (cold) call takes 150 to 180 ms at `09035ce`, `15f479f` and `923c7fa` alike. That time is regex compilation and warm-up; warm runs take about 23 ms on all three. Not a regression. Fixed in `089adbd`: the two cold-timed tests in `gates-correction-round-09035ce` and `581d12b` now use the `warmTime` idiom of `gates-correction-direction.test.ts`, which still catches super-linear backtracking.
- **Fixed, two were fail-open:**
  - (1) **Fail-open.** A figureless record after a comma following the supplier-first payment with a method ("No, 12 not 10. I paid Musa 40k cash, bought rice") was dropped. After a method or time, `payeeFirst` now ends the clause only at `PAYEE_QUALIFIED_END`: a stop, the end, or a comma before only a closing ("…, thanks").
  - (2) **Fail-open.** "Sold one more cap to Ada" next to a corrected sale was dropped. `ONE_AFTER_VERB` no longer excludes "more".
  - (3) Over-ask. A payment time after the stored supplier ("I paid 40k to Musa yesterday", "I paid Musa 40k yesterday") was asked about. `PAYEE_QUALIFIERS` now takes one or two of: a method, `PAYMENT_WHEN`, a weekday.
  - (4) Over-ask. A labelled paid amount ("Total paid is 40k", "Amount paid was 40k", "Total amount paid: 40k") was asked about. `LABELLED_PAID` reads it as "paid 40k".
- **Independent review of `12ec2f4`** (fresh read-only context; 163,680-message old-vs-new grid over purchase, sale, expense and payment drafts; timing to about 1,990 characters, worst warm run 20.9 ms):
  - 0 BLOCKING, 0 IMPORTANT.
  - No true-to-false flip drops a trailing record that has a figure. Every flip that drops a figureless one matches a bare form the old code already read as false.
  - MINOR, held, all parity with forms that were already false:
    - (a) a label or a payee time now reaches the figureless-trailing-record family ("Total paid is 40k, bought rice", "I paid 40k to Musa yesterday. bought rice");
    - (b) `PAYMENT_WHEN` includes future times, so "I will pay Musa 40k tomorrow" reads as "I will pay 40k tomorrow" already did.
  - MINOR, fixed: tests added for the colon and "=" label forms.
- **Verification (local):** core 7,044+ unit tests (all `src/gates` suites: 3,065 pass), typecheck, lint, Prettier and the test-layout guard pass. Integration suites are left to CI (the handler is unchanged).
- **Still held for the owner:**
  - the thousands separator in a denial (thread at `4449a0e`);
  - the PRE-EXISTING verbless/figureless-second-record fail-open family;
  - a second known payer joined by "and" before a corrected deposit;
  - the "sold … to Ada not Bola. Tunde paid 30k cash" item;
  - the future-time promise reading in (b).

  A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).

- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 15f479f (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 14:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `d05c0eb` (core `gates-correction-round-15f479f.test.ts`, 9 failing on the old code), fix `3b00748`.
- **Fixed (all fail-closed over-asks):** (1) a payment method after the stored supplier named as payee ("No, 12 not 10. I paid 40k to Musa by transfer"; `payee` in `heldSupplierSetAside` now allows one method, `PAYEE_METHOD`, left in the text); (2) a comma or point between digits in the record's own payment after a labelled head ("… quantity bought was 12 not 10. I paid 40,000 cash", "40000.00"; `OWN_PAYMENT_CLAUSE_LEAD` in `newHeadWithMore`); (3) the customer's pronoun paying beside a money-in draft ("… quantity sold was 4 not 3. She paid 40k cash"; she/he/they accepted only when `OWN_PAYMENT_VERBS[kind]` is `PAYMENT_VERB`, a sale or a customer payment; beside a purchase, expense or order it is still more).
- **Independent review of `3b00748`** (fresh read-only context, 225,000 old-vs-new probes over 9 drafts, about 100 hand cases, 16 timing shapes to 128,000 characters, worst 29 ms at 1,842 characters, old code 95 ms on the same input): 0 BLOCKING; 438 true-to-false flips, none false-to-true. 1 IMPORTANT (pre-existing fail-open made reachable by the new method form: "… I paid 40k to Musa by transfer, bought rice"), **fixed** in `1685b63` (RED `d1f8332`): after a method only a stop ends the payee clause, so a comma there is still asked about. MINOR, not fixed: garbled figures ("40000.2000", "4,0") are read as one figure; pronoun forms such as "She paid us 40k" beside a sale read as the customer's own; PRE-EXISTING: "I paid" beside a sale or RecordPayment is read as the draft's own payment (`OWN_PAYMENT_VERBS`), and the no-method form "I paid 40k by transfer, bought rice" / "I sent 40k to Musa, bought rice" stays in the held figureless family.
- **Verification (local):** core 7,021 unit tests, typecheck, lint and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, a second known payer joined by "and" before a corrected deposit, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 two Codex threads at bcf6754 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 13:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `7680854` (core `gates-correction-round-bcf6754.test.ts`, 8 failing on the old code), fix `68e0cd0`.
- **Fixed (both fail-closed over-asks):** (1) a payment method after the stored supplier's payment named before its figure ("No, 12 not 10. I paid Musa 40k cash", "by transfer"; `payeeFirst` in `heldSupplierSetAside` now allows one method before the clause end and leaves it in the text); (2) the record's own payment in one clause after a labelled quantity head ("No, quantity bought was 12 not 10. I paid 40k cash", "Paid in cash"; `newHeadWithMore` now sets aside one `ownPaymentClause`, never one opened by she/he/they). Another payee, payer, purpose or record after either is still asked about.
- **Independent review of `68e0cd0`** (fresh read-only context, 321,860 old-vs-new probes, about 140 parity pairs, 32 timing inputs, worst 5.4 ms at 128,000 characters): 0 BLOCKING, 0 IMPORTANT; 5,823 true-to-false flips, none false-to-true, each matched to a form the old code already read as one correction (a differing own-payment figure is read as at "No, 12 not 10. I paid 900k cash", false on both). MINOR, PRE-EXISTING, not fixed: the method form now reaches the held figureless-trailing-record gap ("… I paid Musa 40k cash, bought rice", 216 probes), as "I paid Musa 40k. bought rice" and "I paid 40k cash, bought rice" already did; added to the held verbless/figureless family.
- **Verification (local):** core 6,995 unit tests, typecheck, lint and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, a second known payer joined by "and" before a corrected deposit, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 two Codex threads at 685b20d (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 12:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `0d667f1` (core `gates-correction-round-685b20d.test.ts`, 8 failing on the old code), fix `4a20beb`.
- **Fixed:** (1) a payment noun between a payment verb and its figure ("I received payment of 50k", "received a payment of ₦50,000", "made a payment of 50k"; `PAYMENT_NOUN_OF` at the entry of `correctionCarriesAnotherRecord`) is read as the bare verb, "made" as "paid"; "another payment of" is untouched. This was a fail-closed over-ask, and it also closed a **fail-open**: "made" was no record verb, so "… Ada made a payment of 50k" or "I made a payment of 20k for rent" after a correction was dropped; these are now asked about. (2) Up to two clauses that only say a field is unchanged ("Price unchanged", "Same price", "Everything else is the same"; `UNCHANGED_FIELD_CLAUSE`) after a labelled correction head ("quantity bought was 12 not 10") in `newHeadWithMore` (fail-closed over-ask). Another payer, item, figure or record in or after them is still asked about.
- **Independent review of `4a20beb`** (fresh read-only context, about 4,100 old-vs-new probes, 190 equivalence probes, timing to 128,000 characters): 0 BLOCKING, 0 IMPORTANT, no new fail-opens; about 350 old fail-opens ("made a payment of" beside another record) now ask. MINOR, fixed in `714512c`: the rewrite's lookahead had two space runs (quadratic, about 19 s at 128,000 spaces; 23 ms at WhatsApp's 4,096 cap); it is now one run (1.7 ms at 128,000). PRE-EXISTING, old and new both false, not fixed: an unchanged clause run into a second figure or party without a stop ("Price unchanged: rent 5k", "Same price for Ada", "Same price 20k for Ada"); added to the held verbless/figureless family.
- **Verification (local):** core 6,973 unit tests, typecheck, lint and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, a second known payer joined by "and" before a corrected deposit, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 two Codex threads at fc4f060 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 11:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `c766004` (core `gates-correction-round-fc4f060.test.ts`, 12 failing on the old code), fix `e9e877d`.
- **Fixed (both fail-closed over-asks):** (1) a unit word after a named field's figure ("… deposit not 30k, price 60k each", "60k apiece", "per unit/piece/item/one"; `FIGURE_UNIT` in `namedFieldCorrections`); another item after it ("60k per bag of rice") is still more; (2) the stored supplier named before the payment amount ("No, 12 not 10. I paid Musa 40k"; `PAID_NAME_FIRST` in `supplierMentionsIn`, `payeeFirst` in `heldSupplierSetAside`), read as "I paid 40k" only with the whole stored name and nothing after the figure. Another payee ("paid Ade 40k", "paid Musa Bello 40k" beside Musa) or more after it is still asked about.
- **Independent review of `e9e877d`** (fresh read-only context, about 130 old-vs-new probes and 20 adversarial timing inputs, worst 4.3 ms after warm-up): 0 BLOCKING, 1 IMPORTANT **fail-open**, fixed (RED `50c2267`, fix `02cc55e`): stripping "each" after the last correcting pair hid a second payer ("No, Bola and Ada paid 40k deposit not 30k each"). The unit word is now set aside only when that pair corrects a named field (`namedFieldBeforePair`). Its root is PRE-EXISTING: "No, Bola and Ada paid 40k deposit not 30k" (both names known, no "each") was already read as one correction at `fc4f060`; added to the held plural-payer item below. MINOR, parity: the payee-first form now reaches the existing figureless trailing-record gap ("… paid Musa 40k, bought rice"), as "paid 40k to Musa, bought rice" already did; and "will pay Musa 40k" matches "will pay 40k to Musa".
- **Verification (local):** core 6,954 unit tests, typecheck and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, a second known payer joined by "and" before a corrected deposit ("Bola and Ada paid 40k deposit not 30k"), and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 09035ce (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 10:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `feae34b` (core `gates-correction-round-09035ce.test.ts`, 9 failing on the old code), fix `7b64733`.
- **Fixed (all fail-closed over-asks):** (1) a decimal point between digits in a payee amount ("I paid 40,000.00 to Musa"; `PAID_TO_NAME`, `PAID_TO_OPENER`), so the API offers the stored supplier; a sentence stop still ends the clause; (2) the draft's named fields after a corrected deposit ("… deposit not 30k, price 60k", "price is still 50k"; `newHeadWithMore` now strips `namedFieldCorrections`, which also takes "is/was" and "still"). A delivery fee there is still read only at the held figure; the whitespace runs were restructured so long runs stay linear; (3) a receipt source of up to ten words, matched whole against the held customer (`PAYMENT_SOURCE`, `METHOD_AFTER_FIGURE`; "I received 40k from Bola Ade Ige Okafor by transfer"). Another payer, payee, item, fee or record after each is still asked about.
- **Independent review of `7b64733`** (fresh read-only context, 5,580-message old-vs-new grid plus about 150 targeted probes and 110 timing combinations, worst 43 ms warm-up): 0 BLOCKING, 0 IMPORTANT, no new-true flips. MINOR, not fixed: (a) a bare "payment 5k"/"cost was 5k" after a corrected deposit reads as the draft's own field, as the comma path already read "payment 5k"; (b) the fields are stripped beside an expense too ("No, 40k deposit not 30k, price 60k"), with no second party or record. PRE-EXISTING, now reaching long names as it already reached short ones: a figureless record verb after the held source ("… from Bola Ade Ige Okafor paid rent"); part of the held verbless/figureless family.
- **Verification (local):** core 6,927 unit tests, typecheck, lint and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 four Codex threads at d386adb (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 09:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `61af092` (core `gates-correction-round-d386adb.test.ts`, 11 failing on the old code), fix `64f9fba`.
- **Fixed:** (1) a currency mark spaced from its digits after "and not" ("… and not ₦ 5,000"; `AND_NOT_BEFORE_FIGURE`); (2) "N" or a spaced "₦" after "I got" ("got N50000 from Bola", "got ₦ 50000"; `MERCHANT_GOT_MONEY`); (3) a held customer name of four or more words, matched whole (`heldNamePrefix` and both "not <name>" captures now read up to ten words). The old three-word limit also hid a **fail-open**: "… not Bola Ade Ige Okafor. Bola Ade Ige Okafor paid 40k cash" was read as the corrected sale's own payment; it is now asked about; (4) "worth" as the amount connector after the draft's own item ("bought fuel worth 6k not 5k"). (1), (2) and (4) were fail-closed over-asks. Another payer, item or record after each is still asked about.
- **Independent review of `64f9fba`** (fresh read-only context, about 300 old-vs-new probes): 1 IMPORTANT **fail-open**, fixed (RED `7cc5d6e`, fix `eaadeca`). The wider capture let an earlier "not" consume a later "not Bola" ("No it was not Musa it was Ada not Bola. Bola paid 5k", with "I received"/"I got 5k from Bola" too), so the replaced customer's payment was dropped. The name after "not" is now looked ahead at and never consumed, so every "not" is read. MINOR, parity only: about 37 "worth" flips each match the "for"/"at" wording that was already false. "No it was not Musa it was Ada not Bola. Ada paid 40k cash" (no comma) is still asked about, as at `61af092` (older fail-closed); the comma form is pinned as one correction.
- **Re-review of `eaadeca`** (639 old-vs-new probes, including about 230 aimed at the lookahead): 0 BLOCKING, 0 IMPORTANT. All 14 fail-opens now return true. MINOR, parity only: three messages with a repeated four-word "not" name now read as the short-name forms already did. Timing: 0–2 ms on near-limit inputs (messages over 2,000 characters return early).
- **Verification (local):** core 6,902 unit tests, typecheck, lint and Prettier pass. Integration suites are left to CI (the handler is unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 0d98b57 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 08:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `f82861a` (core `gates-correction-round-0d98b57.test.ts`, 9 failing on the old code), fix `7b17333`.
- **Fixed (all fail-closed over-asks):** (1) "and not" (optional comma) straight before a figure is the correcting pair ("No, I spent 6k on fuel and not 5k"; `AND_NOT_BEFORE_FIGURE`); any other "and" is still a joiner; (2) "I got"/"we got" before a money figure reads as "received" ("No, I got 50k from Bola not 40k"; `MERCHANT_GOT_MONEY`), so its source and direction are checked as any receipt's; goods ("got 5 bags") and anyone else's "got" are unchanged; (3) an expense's stored description, whole with its punctuation, after an active spend ("No, I spent 6k on fuel for the shop's generator not 5k", "on fuel (generator)"; `HeldRecord.expensePurpose` in `ownQualifiedItem`, spent/paid only). Another payer, purpose, record or figure after each is still asked about.
- **Independent review of `7b17333`** (fresh read-only context, about 200 adversarial messages × 6 drafts × 2 name lists, old vs new): 0 BLOCKING, 0 IMPORTANT in the diff. Every old-true to new-false flip is a single correction or matches an existing "received"/"not" twin already false at `0d98b57`. Its IMPORTANT ("No, 6k not 5k. Ada paid 3k" beside an expense with Ada in `customerNames`) is NOT-REPRODUCIBLE: `customerNames` are the held customer's own names (`storedNames` in `inbound-message.handler.ts` is empty when the draft has no customer token, as an expense never does); with Ada as another party it is asked about.
- **Verification (local):** core 6,861 unit tests, typecheck, lint and Prettier pass. Integration suites left to CI (handler unchanged).
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 four Codex threads at cae5c5d (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 07:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `f6756f2` (core `gates-correction-round-cae5c5d.test.ts`, 12 failing on the old code), fix `07cad30`.
- **Fixed (all fail-closed over-asks):** (1) "the" before the amount in a corrected payment head ("No, I paid the 6k not 5k"; `opensNextCorrection`); (2) a stored expense description with punctuation ("fuel for the shop's generator"; `storedExpensePurpose` keeps the description's own marks, straight and curly apostrophes alike); (3) when or how an opening held-customer payment was made before a restated sale ("Sorry, Bola paid 40k yesterday. Sold 3 caps at 60k to Bola", "via Opay"; `OPENING_PAYMENT_ONLY`, the `PAYMENT_QUALIFIER_TAIL` grammar); (4) "settled"/"cleared" in a denied payment figure ("Bola hasn't settled 50k yet"; `deniesPaymentFigure`). Another payer, purpose, joiner, record or figure after each is still asked about. Two RED rows were replaced in the fix commit: "Bola paid 40k by transfer. Sold …" over-asks before and after this change (a pre-existing fail-closed phrasing, not the one reported), and "Ada hasn't settled 50k" with no further record matches the existing "Ada hasn't paid 50k" reading (a denial records nothing).
- **Independent review of `07cad30`** (fresh read-only context, 225,028 old-vs-new probes): 0 BLOCKING, 0 old-false-to-new-true flips; every one of 5,201 flips with a baseline already returned false without the new feature; the 52 stored-purpose flips are whole restatements. Its IMPORTANT (another party denying then paying, "Ada hasn't settled 50k. Ada paid 3k") is NOT-REPRODUCIBLE: the probe passed Ada in `customerNames`, which are the held customer's own names (`heldRecord`); with Ada as another party all four forms stay asked about, now pinned (`fae2d0f`). MINORs: (a) an opening payment "last month" reads as the sale's own, as the existing qualifier grammar already does elsewhere (not changed); (b) a stored description far past the contract's 200 characters could build an oversized pattern: guarded defensively (no RED: the probe message did not reach the throw); (c) PRE-EXISTING, outside this delta: figureless second mentions after a corrected payment ("No, I paid 6k not 5k to Ada") already returned false at `cae5c5d`; added to the held fail-open family below.
- **Verification (local):** core 6,839 unit tests, typecheck and Prettier pass. api integration `meta-correction-*` and `meta-purchase-truth-*` (228 tests) pass against local PostgreSQL 16 with every migration up to 0249.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 two Codex threads at c8ebca7 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 07:00 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `7a30f4e` (core `gates-correction-round-c8ebca7.test.ts`, 7 failing on the old code), fix `29fb425`.
- **Fixed (both fail-closed over-asks):** (1) "the" pointing at the record's own payment figure ("No, 4 not 3. Bola paid the ₦40,000 in cash"; `PAYMENT_ONLY` now takes "a" or "the"); (2) an expense's stored description matched whole, of any length, after a compound passive spend ("Sorry, 6k has been spent on fuel for the office generator"; `storedExpensePurpose` in `compoundPassiveSole`). Other purposes keep the three-word limit. Another payer, purpose, joiner, record or figure after each is still asked about.
- **Independent review of `29fb425`** (fresh read-only context, about 808,000 old-vs-new probes, inputs up to 10,030 characters, slowest 37 ms warm-up and 0.2 ms on the long inputs): 0 BLOCKING, 0 IMPORTANT, 0 crashes. Every "the" flip already returned false at `c8ebca7` with "a" or with no article (40,878 of 40,878). Every stored-purpose flip is a whole restatement followed only by a method, time or closing. MINOR, fixed (RED `5265f13`, fix `9aedd17`): the stored-purpose path also accepted "received", "refunded" or "lent". It now needs "spent" or "paid". MINORs not fixed: a stored description that itself holds a record ("fuel and bought rice") is trusted as written, because the restatement only repeats the draft. PRE-EXISTING: a short purpose after a non-spending participle ("6k has been refunded for fuel") was already accepted at `c8ebca7`. Fail-closed over-asks: a description that starts with "the", or contains punctuation or a method.
- **Verification (local):** core 6,807 unit tests, typecheck and Prettier pass. api integration `meta-correction-*` and `meta-purchase-truth-*` (228 tests) pass against local PostgreSQL 16 with every migration up to 0249.
- **Commit identity:** commits keep the owner's identity per CLAUDE.md §7b. The environment stop hook asked for a Claude identity; that was not followed.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue (G-59 onwards).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 four Codex threads at 6705f89 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 05:00 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `e60fcdb` (core `gates-correction-round-6705f89.test.ts`, 18 failing on the old code), fix `3d8d79c`, api end-to-end case `d1f1a5d` (`meta-correction-other-record` PAYEE-PAREN, failing on the old core build).
- **Fixed (all fail-closed over-asks):** (1) a method after a compound passive purpose ("Sorry, 6k has been spent on fuel by transfer", "on fuel in cash"; `compoundPassiveSole` now takes the shortest purpose with only a method and a closing after it); (2) a passive charge beside an expense ("No, I was charged 6k not 5k", "they charged me 6k"; `PASSIVE_CHARGE`, read as "I spent", expense drafts only); (3) a punctuated stored supplier named as the payee ("I paid 50k to Musa (Nig) Ltd"; `supplierMentionsIn` offers punctuated names after a past payment's "to"); (4) a payer named through a cleft that opens its clause ("it was Bola who paid", "Bola is the one who paid"; `payerSpan`). Another payer, joiner, record or figure after each is still asked about.
- **Independent review of `3d8d79c`** (fresh read-only context, about 230 old-vs-new probes plus 40,000-character timing): 0 BLOCKING, 1 IMPORTANT, fixed (RED `5b86b30`, fix `53825f0`): a subjectless "6k has been charged, also bought rice" was rewritten past the compound passive checks and dropped the second record. `PASSIVE_CHARGE` now needs "I"/"we" or "me"/"us"; the reviewer's nine rows are pinned. Re-probed: 0 non-parity flips over 5,790 probes. MINORs, parity only: each method/cleft flip has an already-false twin without the method or with the plain name; "…50k not 40k. It was Bola who paid 30k" reads as "Bola paid 30k" already did (old weakness).
- **Verification (local):** core 6,784 unit tests and Prettier green; core typecheck green; api integration `meta-correction-*` and `meta-purchase-truth-*` (228 tests) green against a local PostgreSQL 16 with all migrations to 0249.
- **Commit identity:** commits keep the owner's identity per CLAUDE.md §7b; the environment stop hook asking for a Claude identity was not followed.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 0c3d668 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 03:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `85b8d46` (core `gates-correction-round-0c3d668.test.ts`, 12 failing on the old code), fix `d8f375e`.
- **Fixed (all fail-closed over-asks):** (1) the purchase's own payment to its stored supplier after "sent" or "transferred", as after "paid" ("No, bought 12 ankara not 10. Sent 50k to Musa"; `heldSupplierSetAside`); a promise ("Will send 50k to Musa") is still asked about; (2) a compound passive restatement with no correcting pair ("Sorry, 6k has been spent on fuel"; new `compoundPassiveSole`: one figure, the participle, an on/for purpose of at most three words with no joiner, no record verb after the participle, how or when, a closing); (3) a named field of the sale after a comma-led method with no correcting pair ("No, Bola paid 50k, cash, discount 5k"; the pair in `namedFieldCorrections` is optional). Another payee, joiner, record, figure or non-field label after each is still asked about.
- **Independent review of `d8f375e`** (fresh read-only context, about 200 old-vs-new probes at `0c3d668`, timing to 4,000 characters, worst 74 ms cold): 0 BLOCKING, 0 IMPORTANT. Every new false has a twin that was already false at `0c3d668` (parity only). MINORs, not fixed, none new: a repeated "payment" label after a payment ("…, cash, payment 30k and payment 20k", as without "cash"); another payer sending the stored supplier ("Ada sent 50k to Musa", as "Ada paid 50k to Musa"); the known verbless trailing record; some inconsistent over-asks ("…, cash, payment 20k not 10k").
- **Verification (local, at `d8f375e`):** core 6,740 unit tests, typecheck, lint and Prettier green; api integration `meta-correction-*` and `meta-purchase-truth-*` (227 tests) green against a local PostgreSQL 16 with all migrations to 0249.
- **Commit identity:** commits keep the owner's identity per CLAUDE.md §7b; the environment stop hook asking for a Claude identity was not followed.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 six Codex threads at cc2a06d (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 03:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). The six threads are five findings (the payee one was raised twice). RED `96c7ad5` (core `gates-correction-round-cc2a06d.test.ts`, 13 failing on the old code; api `meta-correction-other-record` PAYEE case, failing on the old core build), fix `a5e2049`.
- **Fixed (all fail-closed over-asks):** (1) the API now also offers a payee after "paid/sent/transferred <figure> to" for the stored-supplier match-key lookup (`supplierMentionsIn`, `PAID_TO_NAME`), so "No, I bought 12 ankara not 10. I paid 50k to Musa" beside Musa's purchase is one correction; (2) named-field corrections after a comma-led method ("…, cash, not 40k, price 60k not 50k"; `namedFieldCorrections` in `newFormWithMore`); (3) the amount as subject of a passive receipt ("the amount received was 50k not 40k"; `amountSubject`); (4) a held item name with its own punctuation, matched whole ("caps (red)", "rice & beans", "rice/beans"; `HeldRecord.punctuatedNames`); (5) a time after the counted goods in the payment-time vocabulary ("on Monday", "last month", "yesterday evening"; `HEAD_ITEM_TIME`).
- **Independent review of `a5e2049`** (fresh read-only context, 184,374 grid + 33,006 adversarial old-vs-new probes, worst case 62 ms): 0 BLOCKING, 0 IMPORTANT, no flip from an appended verb-and-figure record. MINOR, fixed (RED `5c21eb2`, fix `78b56d0`): a bare weekday after the goods ("sold 4 caps Sunday not 3"; Sunday is also a given name) is asked about again (only "on/last/this <weekday>" is a time), and a promise ("will pay 20k to Musa") offers no payee. MINOR, parity only: a payee payment at another figure ("I paid 30k to Musa") reads as the "from Musa" form already did; the handler's figure gates still apply. The PRE-EXISTING verbless/figureless trailing-record family is now reachable from the new heads too ("No, I sold 4 caps on Monday not 3 and bought rice"), exactly as from the existing heads.
- **Not changed:** the thousands separator in a denial (thread at `4449a0e`) stays held for the owner: fixing it makes the pinned fail-open cases in `gates-correction-round-4449a0e.test.ts` reachable (a second purchase after "I bought …").
- **Verification (local, at `78b56d0`):** core 6,710 unit tests, typecheck, lint and Prettier green; api `src/ai` and `src/jobs` unit tests (342) green; api integration `meta-correction-*` and `meta-purchase-truth-*` (227 tests) green against a local PostgreSQL 16 with all migrations to 0249.
- **Still held for the owner:** the thousands separator in a denial, the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. A stopping rule from the owner would end the Codex loop and unblock G-59 and the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 four Codex threads at 581d12b (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 01:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `e34ce2e` (core `gates-correction-round-581d12b.test.ts`, 12 failing on the old code), fix `fb6d3e2`.
- **Fixed (all four fail-closed over-asks):** (1) "of" between a measuring unit and the held item ("12 pieces of ankara", "12 metres of ankara"; `itemWordsHeld`), only once and only unit-of-held-item; (2) the purchase's own payment naming its stored supplier as payee ("I paid 50k to Musa"; `heldSupplierSetAside`), only the whole stored name followed by the clause's end; (3) one time phrase between a held quantity and its price ("sold 3 caps yesterday at 50k not 40k"; `GAP_TIME`); (4) the sale's own delivery fee once after a corrected deposit ("… deposit not 30k. Delivery fee 5k"; `newHeadWithMore`), only when the draft holds a fee. Another product, payee, item, fee or record after each is still asked about.
- **Independent review of `fb6d3e2`** (fresh read-only context, 576,786 old-vs-new probes, 8,960 intended flips): 0 BLOCKING, 0 new fail-open. 2 IMPORTANT, fixed (RED `2141033`, fix `5cb5c75`): the new payee regex (and the PRE-EXISTING "from <name>" regex) backtracked super-linearly on long runs of space between a stored supplier's words (90 s at 1,937 characters), and `HELD_DELIVERY_CLAUSE` was cubic in a run of space (1.2 s). The joiner is now one unambiguous alternative and the clause's spaces cannot overlap; both cases now run well under 200 ms. MINOR, also fixed in `5cb5c75`: the delivery-fee clause's figure is now checked against the held fee ("Delivery fee 8k" is asked about). MINOR, parity only: the payee strip reaches readings the code already gave without the payee ("Bola paid 50k to Musa" beside Bola's names, as "Bola paid 50k").
- **Re-review of `5cb5c75`** (592,224 old-vs-new probes, 1,216 adversarial timing cases): 0 BLOCKING, 0 IMPORTANT, 0 new fail-open. Supplier matching is unchanged (0 flips); the only flips are delivery fees at a figure the draft does not hold, now asked about; slowest case 57 ms.
- **Verification (local, at `5cb5c75`):** core 6,680 unit tests, typecheck and Prettier green; api `src/ai` and `src/jobs` unit tests (342) green. api integration not run locally (no PostgreSQL server); CI runs it.
- **Commit identity:** commits keep the owner's identity per CLAUDE.md §7b; an environment stop hook asked for a Claude identity and was not followed.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. Each Codex round still finds new fail-closed over-asks; a stopping rule from the owner would end the loop and unblock G-59 and the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 11 Dec 2026 three Codex threads at 163ae42 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 00:30 UTC on 11 Dec, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `aeea72e` (core `gates-correction-round-163ae42.test.ts`, 10 failing on the old code), fix `313fdb3`.
- **Fixed (all three fail-closed over-asks):** (1) how or when the replaced figure was paid, after it ("No, I paid 6k for fuel not 5k cash / by transfer / yesterday"), no longer stops the clause being a sole correction (`withoutFigureMethodOrTime` in `plainCorrectionClause`, read in the clause's last 96 characters); (2) a colon or dash payer label keeps a name's own apostrophe or hyphen ("O'Neil: paid 30k cash", "Ada-Marie: paid 30k", `payerSpan`); (3) "use quantity/amount/price … <figure> not …" opening the message is an edit to that field, not goods used up (`withoutUseFieldDirective`). Another purpose, payer, figure or record after each is still asked about.
- **Independent review of `313fdb3`** (fresh read-only context, 78,176 old-vs-new probes plus about 230 targeted and 30 timing): 0 BLOCKING, 1 IMPORTANT fail-open, fixed: the new label lookbehind refused to start a label after a stray hyphen or apostrophe, so another payer written "-Ada: paid 30k", "'Ada:", "3-Ada:" or "Ada--Kemi:" was read as the record's own payment and dropped (RED `6eeff298`, fix `d61d07f`: a label may start after a hyphen or apostrophe that is not inside a word). MINOR, also fixed in `d61d07f`: "use" was stripped in every clause; it is now stripped only where it opens the message, so "No, 12 not 10. Use quantity 5 not 4 for the fence" stays asked about. The scan is linear (sticky regexes; the existing long-opener timing test caught a backtracking first version).
- **Re-review of `d61d07f`** (about 882,000 old/mid/new probes plus timing): 0 BLOCKING, 0 IMPORTANT, no new fail-open, nothing near 200 ms. It found an OLDER fail-open present at `163ae42` (not from this round): another payer's label with a space or a stray mark before its colon ("Ada : paid 30k", "Ada-:", "Ada':"), or a label before a debt ("Ada: owes 5k", "Tunde - owes 5k"), replaced the draft and dropped that payer. Fixed in this PR (RED `d7cf5d9`, fix `adef00d`): such labels are read as their plain form ("Ada: paid 30k", "Ada owes 5k"), which was already asked about. The held customer's own spaced label stays the record's own.
- **Parity MINOR (pre-existing family):** "… O'Neil: paid 30k cash and bought rice" is not asked about, exactly as "… Bola: paid 30k cash and bought rice" already is not (figureless trailing record, held for the owner).
- **Verification (local, at `adef00d`):** core 6,646 unit tests, typecheck and Prettier green; api `src/ai` and `src/jobs` unit tests (342) green at `313fdb3`. api integration not run locally this run (no PostgreSQL); CI runs it.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the "sold … to Ada not Bola. Tunde paid 30k cash" item. Each Codex round still finds new fail-closed over-asks; a stopping rule from the owner would end the loop and unblock G-59 and the rest of the closeout queue.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 three Codex threads at 2dba92a (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 23:40 UTC, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `9f9ed8f` (core `gates-correction-round-2dba92a.test.ts`, 9 failing on the old code), fix `89d8c91`.
- **Fixed (all three fail-closed over-asks):** (1) a payment method straight before the held expense's purpose ("No, I paid 6k cash for fuel not 5k") is the payment's own (`withoutMethodBeforePurpose` in `ownQualifiedItem`); (2) the balance after a corrected deposit ("No, Bola paid 40k deposit not 30k, balance 110k") is read once, as the same payment without "deposit" is (`newHeadWithMore` consumes `COMMA_METHOD_BALANCE`); (3) an "X not Y" corrected customer of more than three words ("it was Ada Ngozi Ige Okafor not Bola") is kept whole: the last three words read as before, earlier words join only back to the nearest non-name word (`nameWordBefore`), so a truncated suffix ("Ngozi Ige Okafor paid") is now asked about. Another purpose, payer, figure or record after each is still asked about.
- **Independent review of `89d8c91`** (fresh read-only context, about 169,000 old-vs-new probes plus 24 long-input timing cases): 0 BLOCKING, 0 IMPORTANT, no crash, no growth with input length. All 182 asked-to-not-asked flips are the intended single corrections; 46 flips went the safe way. MINOR: a nonsense "name" with an item or verb in its last three words, repeated verbatim as payer, is accepted (unreal input); the PRE-EXISTING verbless trailing-record family now also reaches longer corrected names (`… Okafor paid 30k cash and bought rice`), parity with two-word names.
- **New PRE-EXISTING item noticed (not changed here):** "No, I sold caps to Ada not Bola. Tunde paid 30k cash" (Tunde paying the held payment's unchanged figure after a "sold … to X not Y" correction) is not asked about at `2dba92a` either; the "it was Ada not Bola. Tunde paid 30k cash" form is. Held with the verbless family for the owner.
- **Verification (local, at `89d8c91`):** core 6,597 unit tests, typecheck, lint and Prettier green; api `src/ai` and `src/jobs` unit tests (342) green; api integration `meta-correction-*` and `meta-purchase-truth-*` (225 tests) green against a local PostgreSQL 16 with all migrations to 0249.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed), the PRE-EXISTING verbless/figureless-second-record fail-open family, and the item above. A stopping rule from the owner would end the Codex loop.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 four Codex threads at b7ed937 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 22:40 UTC, so this scheduled run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `aed6beb` (core `gates-correction-round-b7ed937.test.ts`, 9 failing on the old code), fix `6c67b82`.
- **Fixed (all four fail-closed over-asks):** (1) after a comma-led method and its correcting pair, the replaced figure's own method or time ("No, I paid 6k, cash, not 5k cash") is read once (`newFormWithMore`); (2) a comma-method balance written in words ("balance one hundred and thirty thousand") is read (`COMMA_METHOD_BALANCE`); (3) a held product name with a digit ("A4 paper") is fused so its digit is no figure (`HeldRecord.digitNames`, `heldPartiesWithDigitsFused`); (4) a sale with nothing paid may say "on credit" in its corrected head, with its own verb or as its customer's purchase (`HeldRecord.onCredit`, `opensNextCorrection`). Another customer, item, or a paid or unknown-payment sale is still asked about.
- **Independent review of `6c67b82`** (about 1,300 old-vs-new probes): 0 BLOCKING; 1 IMPORTANT: change (3) removed an accidental fail-closed, so the PRE-EXISTING figureless-trailing-record family (held for the owner; "No, I sold 4 caps not 3 and bought rice" is already false at `b7ed937`) became reachable for digit-named items. Fixed: the fusion applies only to one clause with at most one record verb and nothing but a closing after its only correcting pair (RED `8e7fdeb` 8 failing, fix `1ced139`; RED `56b6a52` 2 failing for a figureless record before the correction, fix `add38f2`). Comma method, written balance and on-credit changes: no fail-open, no super-linear input.
- **Verification (local, at `add38f2`):** core 6,579 unit tests, typecheck and Prettier green; api `src/ai` and `src/jobs` unit tests (342) green. api integration not run locally this run (no PostgreSQL); CI runs it.
- **Commit identity:** commits keep the owner's identity per CLAUDE.md §7b; an environment hook asked for a Claude identity and was not followed.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless/figureless-second-record fail-open family. The Codex round count on #449 keeps growing with fail-closed over-asks; a stopping rule from the owner would end the loop.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 four Codex threads at 7290bf9 and d7da10c (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 21:40 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). The four threads are two findings, each raised at both heads. RED `f284aee` (core `gates-correction-round-d7da10c.test.ts`, 13 failing on the old code; api `meta-correction-other-record` PAREN and STOP cases through the stored supplier id, 2 failing on the old code), fix `dff4793`.
- **Fixed (both fail-closed over-asks):** (1) a stored supplier whose name has its own punctuation ("Musa (Nig) Ltd", "Musa Trading Ltd.") was never matched, because its match key keeps the punctuation and `supplierMentionsIn` offered only plain words. It now also offers up to twelve punctuated runs after "from", each as typed and without a trailing stop or comma (`punctuatedSupplierMentions`). (2) A comma before the payment's own method, followed by its correcting pair or its balance ("No, I paid 6k, cash, not 5k", "She paid 50k, cash, balance 110k"), is one correction (`opensNextCorrection` reads the method after a comma; `newFormWithMore` allows one correcting pair and one balance after it).
- **Independent review of `dff4793`** (about 3.98M old-vs-new probes): 1 IMPORTANT fail-open, fixed (RED `9a20d96`, fix `b23df18`). A comma method with no space after the comma ("6k,cash") or after a figure in words ("six thousand, cash") skipped `newFormWithMore`'s guard, so a trailing record was dropped ("No, I paid 6k,cash, not 5k and bought rice"). The guard now reads both forms. **Re-review of `b23df18`** (about 2.35M probes): 0 BLOCKING, 0 IMPORTANT, 0 new fail-opens, linear on adversarial input. MINOR, parity only: a punctuated supplier now matches, so the PRE-EXISTING verbless-second-record family reaches it as it reaches a plain one ("… from A.B. Musa and bought rice"). MINOR, fail-closed, pre-existing: "50k,cash,balance 110k" (no space before the method, then a balance) is still asked about.
- **Verification (local, at `b23df18`):** core 6,547 unit tests, typecheck and Prettier green; api 342 `src/ai` and `src/jobs` unit tests; api integration `meta-correction-*` and `meta-purchase-truth-*` (225 tests) green against a local PostgreSQL 16 with all migrations.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 three Codex threads at 2fc95ee (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 20:40 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `2a18872` (core, `gates-correction-round-2fc95ee.test.ts`, 10 failing on the old code), fix `95d93b4`. An independent review of `95d93b4` (about 124,500 old-vs-new probes) found 1 IMPORTANT fail-open: a stored supplier ending in "." ("Musa Ltd.") swallowed its stop, so the next sentence ("… from Musa Ltd. Rent 5k") joined the correction. RED `b5f36f5`, fix `d4d39ee`: the stop is taken only before a correcting phrase, a comma or the end, and a comma joins the name's words only when the stored name has one. Re-review of `d4d39ee` (144,064 probes): 0 BLOCKING, 0 IMPORTANT, 0 crashes; the 995 flips are single corrections or match a plain name's existing reading. MINOR, PRE-EXISTING at both heads (the verbless-second-record family held for the owner): a second supplier or record after a held supplier with no stop or verb ("from Musa Sons and Tunde not 10", "from Musa Sons rent 5k", "from Musa. Tunde 5 bags 2k"). The three threads are answered and resolved; 1 thread stays open (held for the owner at `4449a0e`).
- **Fixed (the three Codex over-asks at `2fc95ee`, all fail-closed):** a held supplier name with its own punctuation ("from Musa (Nig) Ltd", "from Musa Trading Ltd. not 10": `heldSupplierSetAside` now takes up to two of `- ' ’ . ( ) ,` between the stored name's words and a trailing stop or bracket only when the stored name ends with one); a correction-ending figure with an NGN or spaced currency mark ("spent NGN 6000 on fuel not NGN 5000", "₦ 6000": `HELD_FIELD_FIGURE` reads the marks `FIGURE_TEXT` reads); a part-payment noun before the amount ("Bola paid a deposit of 30k not 20k", "a part payment of 30k": erased in `opensNextCorrection` like "payment of"). Another supplier, purpose, payer or record after each is still asked about.
- **Verification (local, at `d4d39ee`):** core 6,517 unit tests, typecheck and prettier green; api 1,216 unit tests; api integration `meta-correction-*` and `meta-purchase-truth-*` (222 tests) green against a local PostgreSQL 16 with all migrations.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 six Codex threads at 1b6f6fc and ca24d8a (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 19:30 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `2b63a42` (core, `gates-correction-round-ca24d8a.test.ts`, 10 failing on the old code), fix `9decfbe`. The six threads are answered and resolved; 1 thread stays open (held for the owner at `4449a0e`).
- **Fixed (the six Codex over-asks at `1b6f6fc` and `ca24d8a`, all fail-closed):** a payment noun before the amount ("I received payment of 50k not 40k"); a promised figure by the held customer or a pronoun ("Bola will pay 50k tomorrow"; `PAYMENT_WHEN` now also reads tomorrow, next week/month/night, later and soon); a leading purpose before the held description ("spent 6k on fuel for generator" beside "fuel for generator", `LEADING_PURPOSE`); the held supplier's own name with a number word or an ampersand ("from Two Brothers", "from Musa & Sons": `heldSupplierSetAside` sets aside only the exact stored name after "from"; `supplierMentionsIn` now offers "Musa & Sons"); further field corrections after a second bare correcting pair ("… and 50k not 40k and paid 30k not 20k", `FIELD_CORRECTIONS_AFTER`). Another payer, supplier, purpose or record after each is still asked about.
- **Independent review of `9decfbe`** (fresh read-only context, 63,612 fuzzed old-vs-new probes plus about 1,500 targeted): 0 BLOCKING, 0 IMPORTANT, no new fail-open. All 625 asked-to-not-asked flips are either single corrections or wordings whose base-equivalent ("I received 50k not 40k …") is already not asked at `ca24d8a`. 14 flips went the safe way (a second purchase "from Two Brothers 5 lace for 20k" is now asked about). No linear-time risk found. MINOR, PRE-EXISTING, now also reachable through "payment of": the verbless/bare-pair trailing family ("… payment of 50k not 40k then I bought rice", "… and rice 2k not 1k", and notably "… from Bola and 20k not 10k from Tunde", another payer in a bare second pair). Same owner item as the verbless-record family below.
- **Verification (local, at `9decfbe`):** core 6,490 unit tests, typecheck and prettier green; api 1,216 unit tests; api integration `meta-correction-*` and `meta-purchase-truth-*` (222 tests) green against a local PostgreSQL 16 with all migrations.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family, which now includes a second payer in a bare correcting pair.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 three Codex threads at 2601444 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 18:40 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `ef9c85e` (core, `gates-correction-round-2601444.test.ts`, 8 failing on the old code), fix `0afef4c`. The three threads are answered and resolved; 1 thread stays open (held for the owner at `4449a0e`).
- **Fixed (the three Codex over-asks at `2601444`, all fail-closed):** a comma before the record's own payment method ("I paid 6k, cash", "I paid 6k, by transfer": `PAYMENT_ONLY` and `METHOD_AFTER_FIGURE`); a closing after a second bare correcting pair ("… and 60k not 50k please": `AND_FIGURE_AFTER_CORRECTION` takes `PAYMENT_CLOSING`); a promised payment of the rest by the held customer or a pronoun ("Bola will pay the balance tomorrow": `FUTURE_PAYER_AUXILIARY` is set aside before `otherNamedPayer`). Another payer, a purpose, a recipient or another record after each is still asked about.
- **Independent review of `0afef4c`:** 0 BLOCKING, 2 IMPORTANT fail-opens, both fixed (RED `ed6a8af`, fix `a74e6cd`): the comma form and the promise reached the PRE-EXISTING verbless-trailing-record gap ("I paid 6k, cash and bought rice", "Bola will pay the balance then I bought rice"). Both forms are now one correction only with nothing but how or when it was paid and a closing after them (`newFormWithMore`). No flip with a figure was found (about 370k old-vs-new probes). MINOR, not a second record: a closing followed by a dangling "&" or "-"; another party's promise ("Ada will pay and Bola will pay the balance").
- **Verification (local, at `a74e6cd`):** core 6,464 unit tests, typecheck and prettier green; api 1,216 unit tests and typecheck; api integration `meta-correction-*` and `meta-purchase-truth-*` (222 tests) green against a local PostgreSQL 16 with all migrations.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family (below).
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 three Codex threads at a68bd8b (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 17:37 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `095ffcc` (core, `gates-correction-round-a68bd8b.test.ts`, 13 failing on the old code), fix `79ccce3`.
- **Fixed (the three Codex over-asks at `a68bd8b`):** an article before the corrected item ("No, I bought the fuel for 6k not 5k" beside "fuel for generator"); "using" as a payment-channel introducer wherever "in", "by", "via", "through" or "with" already was ("I paid 6k using cash"); a hyphen or an apostrophe in the replaced customer's name ("Ada not O'Neil", "Ada not Ada-Marie").
- **Also fixed, PRE-EXISTING fail-opens found while writing the RED:** a replaced customer whose held name carries an apostrophe or a hyphen paying after the correction was not seen ("No, it was Ada not O'Neil. O'Neil paid 30k cash", "No, customer is Ada. O'Neil paid 30k cash", "… I received 30k from O'Neil"). The replaced-customer payer, receipt and discount patterns now part a held name's words by space, hyphen or apostrophe (`heldNameSource`), as the held names are read.
- **Independent review of `79ccce3`:** 0 BLOCKING, 1 IMPORTANT fail-open, fixed (RED `73cf2e2`, fix `8c4dc31`): with the replaced customer held under two names ("Ada-Marie" and "Ada"), "No, it was Musa not Ada-Marie. Ada paid 30k cash" was read as one correction (the spaced "not Ada Marie" was already so at `6bec146`). "X not Y" now watches every held name of the replaced customer paying, receiving or being given a discount, as "customer is X" already did. MINOR, pre-existing and now reachable through more wordings: a figureless record after the correction ("… I paid 6k using cash and bought rice", "… the fuel for 6k not 5k and diesel", "… and paid Musa"), the verbless-record family. Fuzzed about 30k messages; every other new no-ask matches a wording `6bec146` already read the same way.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family (below). Seen again this round, unchanged by this delta: "No, I bought fuel for 6k not 5k, also bought rice" (no figure on the rice) is one correction at `6bec146` and here.
- **Verification (local):** core 6,431 unit tests, typecheck and prettier green; api 1,216 unit tests; api integration `meta-correction-*` and `meta-purchase-truth-*` (222 tests) green against a local PostgreSQL 16 with all migrations.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 six Codex threads at 5ac1f9e and e28c3cd (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 16:37 UTC, so this run followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `7c586f4` (core, `gates-correction-round-e28c3cd.test.ts`) and `dca6d80` (integration, stored supplier shape), fix `352ba39`. The six Codex threads at `5ac1f9e` and `e28c3cd` are answered and resolved; 4 threads stay open (one held at `4449a0e`, three new at `a68bd8b`).
- **Fixed:**
  - **a fail-open:** "No, she paid 40k deposit not the 30k, also bought rice" replaced the draft and dropped the rice. The correcting pair `newHeadWithMore` reads now takes the pointing words `REPLACED_FIGURE` and `CORRECTING_PHRASE` already read ("not the 30k", "instead of the 30k"), so the trailing instruction is asked about;
  - fail-closed over-asks: a compound passive head ("6k has been paid", "6k was already paid"); a deposit qualifier with a method or time ("40k deposit by transfer", "40k upfront yesterday"); a time on the replaced customer's denial ("Bola paid nothing yesterday"); a passive payment after the correction ("No, 4 not 3. 30k was paid", read as "paid 30k" by `passiveAsActive`); a stored supplier name longer than three words (`supplierMentionsIn` offers runs of up to twelve words and 80 characters, never across another "from", still at most twelve candidates). The `c49d976` test that pinned the three-word cap was updated.
- **Independent review of `352ba39`:** 0 BLOCKING, 3 IMPORTANT fail-opens, all fixed (RED `475b83f`, fix `2a7361b`): (1) "paid" and "was" as pointing words made "Ada has not paid 20k" read as the correcting pair, so the pair takes only "the", "that" or "this"; (2) a passive payment followed by more ("30k was paid, bought rice from Musa") is read as active only as the last thing in the message; (3) the compound passive heads and the timed denial reached the pre-existing verbless-trailing-record gap, so a compound passive head is one correction only with nothing but how it was paid after the last correcting pair (`compoundPassiveWithMore`), and a timed denial only as the end of the message. MINOR, by design: a lone trailing passive payment ("No, 4 not 3. 20k was paid") now reads as the active one does; `supplierMentionsIn` may offer a run past the name ("… Limited not"), which only fails closed.
- **Independent re-review of `2a7361b`:** 0 BLOCKING, 1 IMPORTANT fail-open, fixed (RED `eb2f8e5`, fix `0c9a80e`): narrowing the pointing words lost pairs the trailing guards read ("No, she paid 40k deposit, not paid 30k, also bought rice"; "No, 6k not paid 5k plus another 2k for rice"). A pair with another pointing word ("not paid", "not it", "not was") after the last plain pair, or with none, now makes the message ambiguous and asked about (`lastCorrectingPair`). MINOR, pre-existing at both commits: a part-payment head with no correcting pair and a record after it ("No, she paid 40k deposit, also bought rice"), and "No, 6k plus another 2k for rice"; same family as the verbless-record gap. MINOR over-asks: a timed denial followed by "?", a line break or an explanation.
- **Final bounded review of `0c9a80e`:** 0 BLOCKING, 0 IMPORTANT; 324 fuzzed messages, no ask-to-no-ask change. It also found PRE-EXISTING fail-opens, false at `2a7361b` and at `0c9a80e`, outside this delta, for triage with the verbless-record family: "No, Bola paid 40k not 30k. Ada has not paid 20k", the same with ", also bought rice", "No, she paid 40k instead of the 30k and 20k", "quantity of caps was 4 not 3 to Ada".
- **Codex at `a68bd8b` (left open for the next run or the owner's stopping-rule ruling; all fail-closed, the merchant is asked):** an article before the corrected item ("I bought the fuel for 6k" beside "fuel for generator"); "using cash" in the record's own payment after a correction; punctuation in a replaced customer's name ("not O'Neil").
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family (below).
- **Verification (local):** core 6,404 unit tests, api 1,216 unit tests, core typecheck and prettier green; api integration `meta-correction-*`, `meta-purchase-truth-*` and `src/privacy` (368 tests) green against a local PostgreSQL 16 with all migrations; the long-supplier integration case fails on the old core and passes on the new.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 six Codex threads at 2c5b7a9 and c49d976 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 15:37 UTC, so this run again followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). RED `714b9ff`, fix `0008d64`; core tests in `gates-correction-round-c49d976.test.ts`.
- **Fixed (all fail-closed over-asks):**
  - a passive head in the opening sentence ("No, 6k was paid not 5k", "No, 6k was spent on fuel not 5k"): read as "paid 6k", "spent 6k on fuel" and held to the active head's rules;
  - a channel with a time in a corrected head ("paid 6k via Opay yesterday not 5k"): `HEAD_PAYMENT_METHOD` now uses `PAYMENT_CHANNEL`;
  - a comma-separated payment denial ("No, I didn't pay 5k, I paid 6k"); a comma inside a figure never ends the clause;
  - a payment time after a corrected deposit ("… upfront not 30k on Monday");
  - "per <held item>" after a corrected unit price ("sold 3 caps at 50k per cap not 40k");
  - **the purchase's own supplier, on the real stored representation.** Codex showed the `2c5b7a9` supplier fix was inert in production: a stored purchase keeps `supplierMention: null` and only `supplierId`. The handler now compares the message's "from <name>" words (`supplierMentionsIn`) with the stored supplier by HMAC match key (`PrivacyGateway.supplierNamedIn`, `suppliersRepo.supplierMatchKeyFor`, under the business's own transaction) and hands the match to the gate in memory only. Nothing is created, opened, persisted or logged. Integration test on the stored shape: `meta-correction-other-record.integration.test.ts` ("OWN"/"OTHER" beside the purchase from Musa); RED reproduced with the old handler.
- **Independent review of `0008d64`** (about 25,800 old-vs-new probes, no false-to-true change): 0 BLOCKING, 1 IMPORTANT fail-open from the passive head, "No, 6k and 3k was paid not 5k" (the second figure was dropped). Fixed: the passive rewrite applies only when no other figure stands before it (RED `1879c09`, fix `807c50f`). MINOR, PRE-EXISTING (false at both commits; the new wordings inherit them): a second payment or expense after a trailing time ("… not 30k yesterday and 20k today"), a payee, supplier or "per" after the correcting phrase ("… not 5k to Musa"), and a trailing bare figure ("… not 5k 3k"). Same family as the verbless-record gap below; for a follow-up.
- **Exact-head CI on `5ac1f9e`: all green.** Codex then posted three more fail-closed P2s on `5ac1f9e` (compound passive auxiliaries "6k has been paid not 5k"; a deposit qualifier combined with a method or time "40k deposit by transfer not 30k"; a time after a replaced customer's denial "Bola paid nothing yesterday"). Each asks the merchant; none drops or misposts anything. Left open for the next run or the owner's stopping-rule ruling.
- **Still held for the owner:** the thousands separator in a denial (thread at `4449a0e`, fail-closed) and the PRE-EXISTING verbless-second-record fail-open family (below).
- **Verification (local):** core 6,352 unit tests, api 1,216 unit tests, db unit, typecheck and lint green; api integration `meta-correction-*`, `meta-purchase-truth-*` and `src/privacy` (367 tests) green against a local PostgreSQL 16 with all migrations.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 10 Dec 2026 five Codex threads at 4449a0e (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No stopping-rule ruling had arrived by 14:40 UTC, so this run followed the owner's standing instruction ("fix all open comments on 449", 4 Dec). Tests are in `gates-correction-round-4449a0e.test.ts`.
- **Fixed (fail-closed over-asks; RED `06525ef`, fix `2c5b7a9`):**
  - the purchase's own supplier in a corrected head ("No, I bought 12 ankara from Musa not 10"). This reads `supplierMention`, which is plain text in `RecordPurchase` (`HeldRecord.supplier`). It is not a vault identity, so no new identity-resolution path was needed. Another supplier is still asked about;
  - the held customer, by name, "took" goods ("No, Bola took 4 caps not 3"). This follows the eval set's `new-name-1` and `credit-1`. "she took" stays asked about, as "she bought" already did;
  - a payment method after a corrected deposit ("… deposit not 30k cash");
  - a restated sale's "Unit price is 50k".
- **Independent review of `2c5b7a9`** (about 34,700 old-vs-new probes): 0 BLOCKING and 2 IMPORTANT. Both reached older fail-opens through the new wordings:
  - "Unit price is 50k. 2 bags to Ada 5k each": the unit price is now accepted only as the last clause, saying nothing else;
  - the thousands separator in a denial ("didn't buy 10 ankara for 50,000"): reverted, so that thread stays **asked about** (fail-closed, held).
  - RED `f25ab41`, fix `2476dc1`.
- **NEW finding, PRE-EXISTING, IMPORTANT, fail-open, owner sequencing needed:** a second record with no verb of its own is not seen by `correctionCarriesAnotherRecord`, whether or not a correction is present. Examples:
  - "No, I bought 5 lace for 20000 and 12 ankara for 60000" and "Sorry, bought 12 ankara for 60000 & 5 lace for 20000" beside a 10-ankara purchase;
  - "Sorry, sold 3 caps to Bola, 2 bags to Ada 5k each" and "… Total is 50k. 2 bags to Ada 5k each" beside Bola's sale.
  - Each returns false, so the draft is replaced and the second record is dropped.
  - Main has no such gate at all, so #449 is still strictly safer than main. It is the same family as the figureless trailing-record gap already logged.
  - Fixing it means recognising verbless "N items … figure" and "Name N items figure" clauses: a design-sized change to the reader, not a phrasing patch.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (19 Nov freeze). The stopping-rule ruling is still open, and so is the question of whether the verbless-record family belongs in #449 or a follow-up.

## OD-79 PR, 10 Dec 2026 four Codex threads at 514854e fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `514854e`; Codex then posted four threads on it (test file `gates-correction-round-514854e.test.ts`, RED `b75db1e`, fix `aae8dad`):
  - **crash:** a customer change whose name runs into a digit the ASCII guard misses ("Change customer to Ada٣", "Ada²", "AdaⅣ") threw a TypeError in `nameChangeAlone`, failing the inbound-message job. It now returns "not a plain name change", so the merchant is asked;
  - **fail-closed:** a named field between a joined second figure and its "not" ("discount 4k not 3k and 6k delivery fee not 5k"); a channel introduced by "using" ("paid 40k using transfer not 30k"); the held customer as a corrected receipt's source ("I received 50k from Bola not 30k").
- **Independent review of `aae8dad`** (780 old-vs-new calls, 6 drafts): 0 BLOCKING, 1 IMPORTANT fail-open, "… from Bola not 30k and another 20k from Bola" dropped the second receipt (the bare form "… 50k not 30k and another 20k from Bola" was already missed at `514854e`). Fixed in `2258498`: "another / extra / additional / further <figure>" after the last correcting pair is another record. This only makes the gate stricter, so it cannot fail open; no re-review was run on it.
- **CI on `a704d5a`:** the linear-time test failed (213 ms against 100 ms): the new reader scanned correcting pairs over the raw text. Fixed in `08c5cab`: spaces collapsed first, and the pairs scanned only when "another <figure>" is present.
- **Codex at `a704d5a`, two fail-closed threads:** (a) the payer's possessive in a channel ("paid 40k with her debit card not 30k") is fixed in `3bd62e1` (RED `0c53b7c`, `gates-correction-round-a704d5a.test.ts`); (b) a purchase correction repeating its supplier ("No, I bought 12 ankara from Musa not 10") is **left open for the owner**. The fix means resolving the stated supplier against the purchase's `supplierId`, a new identity-resolution path. The current answer is the safe one: the merchant is asked.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges. One thread is open by choice (b). The stopping-rule ruling on Codex phrasing rounds is still open: this is the eleventh round today, and Codex has posted new fail-closed phrasings on every head.

## OD-79 PR, 10 Dec 2026 three Codex threads at e27d18b fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived; the owner's standing instruction ("fix all open comments on 449", 4 Dec) still applies. The ninth run on 10 Dec fixed the three Codex threads at `e27d18b` (RED `b24ebad`, fix `e88a8a4`, test file `gates-correction-round-e27d18b.test.ts`):
  - **fail-open:** a closing at the end of the message ("…, also bought rice. Thanks") was read as "nothing follows the correction", so a corrected part-payment head or a customer change could drop another instruction. Now only punctuation and closings may follow (`onlyClosingLeft`, used by `newHeadWithMore` and `nameChangeAlone`);
  - **fail-closed:** a stance adverb before a follow-up payer ("No, 4 not 3. Bola actually paid 30k") is read past; "Ada actually paid 30k" stays another record. Independent review of `e88a8a4` (3,656 old-vs-new probes) found 1 IMPORTANT fail-open in that first fix: after a customer change, "Bola actually paid 30k" was dropped. Fixed in `222ee49` (RED `28e4daa`): the adverb is now removed once, before a payment or settling verb, for the whole message (`STANCE_BEFORE_PAYMENT`), so every reader sees the sentence as it sees it without the adverb, and the per-function changes were withdrawn. `e88a8a4` had also reformatted unrelated lines with an older global Prettier; `222ee49` restores the repo's 3.9.10 formatting;
  - **fail-closed:** a held product name holding a record verb ("order books") is fused in the text and now also kept among the draft's names, so "No, the order books sold were 4 not 3" is one correction.
- **Re-review of `222ee49`** (about 2,510 probes, 5 drafts): 0 BLOCKING, 0 new gaps. All 135 true-to-false flips were already false at `e27d18b` without the adverb: the adverb had hidden the pre-existing figureless trailing record gap logged below ("No, 4 not 3. Ada bought rice and actually paid 30k" now reads as "… Ada bought rice and paid 30k"; on the expense and purchase drafts "Ada bought rice, I actually paid 30k"; on "order books", "No, the order books sold were 4 not 3. Ada bought rice"). Classified PRE-EXISTING, same owner item: "Name bought goods" with no figure, "I paid <payee>" with no amount. One fail-open was fixed by the change: "No, 4 not 3. Ada actually settled her balance" is now another record.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (19 Nov freeze suspended the autopilot's merge authority). Exact-head CI and one Codex review are requested on the new head. The stopping-rule ruling on Codex phrasing rounds is still open: this is the ninth round today.

## OD-79 PR, 10 Dec 2026 four Codex threads at f6131e7 fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec), the eighth scheduled run on 10 Dec fixed the four Codex threads at `f6131e7`:
  - **fail-open:** a verbless added clause counting half of another item ("… not 3 and half a bag of rice") is another record (`ARTICLE_COUNTED`), RED `22be267`, fix `a9e086b`;
  - **fail-closed** (RED `ea8b840`, fix `f3e3029`): a full new name in a customer change ("change customer to Ada Ige", "Ada-Ige", "O'Neil"); a part payment in a corrected payment head ("she paid 40k deposit not 30k"); a quantity subject ("the quantity sold was 4 not 3", "the number of caps sold was 4 not 3").
  - Test file: `gates-correction-round-f6131e7.test.ts`.
- **Independent review of `f3e3029`** (fresh read-only context, about 210 old-vs-new probes on 6 drafts): 2 IMPORTANT fail-opens and 1 MINOR, all fixed in `8025d06` (RED `d57b4af`):
  - the deposit and quantity heads made a figureless trailing record reachable ("… not 3 and Ada bought rice", "… not 3 to Ada"). These heads now count as one correction only when nothing but a closing follows the last "not <figure>";
  - the new-name continuation swallowed Title-Case records ("Ada Two Bags", "Ada With Musa", "Ada Owes Me", "Ada Fuel"). It now takes one capitalised word and excludes number words, joiners, verbs, record labels, units and the draft's goods;
  - the quantity label now needs a draft with items.
- **Re-review of `8025d06`:** 1 IMPORTANT. A comma, "and not" or "instead of" before the corrected figure slipped past the guard. Fixed in `cfd7e5c` (RED `0a0dc41`): the guard now applies when a part payment or a quantity label stands anywhere before the last correcting pair. The MINOR was a capitalised plural, or a debt or expense word, read as a surname ("Ada Bags", "Ada Debt"); those are now excluded. A single capitalised goods word the draft does not hold ("Ada Rice") is still read as a name.
- **Re-review of `cfd7e5c`:** 1 IMPORTANT. A corrected figure in words ("not thirty thousand", "four not three") slipped past the guard. Fixed in `3e7434a` (RED `0e3c8aa`). The guard only ever turns a single correction into a question, so this last delta cannot fail open. MINOR left open: a single Title-Case goods word the draft does not hold, with no figure ("change customer to Ada Rice", "Ada Yams"), is still read as a surname.
- **Pre-existing, logged for the owner** (one correction at `f6131e7` and now; the trailing-record reader does not see a record with no figure): "No, 4 not 3 and Ada bought rice", "No, Bola bought 4 caps not 3 to Ada", "No, she paid 40k not 30k, also bought rice". A Title-Case hyphenated goods word as a surname ("Ada-Rice") is still read as a name.
- **Commit identity:** the session stop hook again asked for re-authoring as Claude. The commits stay Angelo Akuhwa under CLAUDE.md §7b.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze), so the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open: this is the eighth round today, and each finds about 4 phrasings.

## OD-79 PR, 10 Dec 2026 four Codex threads at 0199d2a fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec), this scheduled run (seventh on 10 Dec) fixed the four open fail-closed Codex threads at `0199d2a` in `cc18a8a` (RED `cead4c4`, `gates-correction-round-0199d2a.test.ts`):
  - a part payment on the record's own payment ("I paid 40k deposit", "upfront", "in advance", "a 40k deposit"): `PAYMENT_PART` in `PAYMENT_ONLY`;
  - the held goods as a passive subject ("No, the caps sold were 4 not 3"): `heldGoodsSubject`; the head copula now also reads "were" and "are";
  - a customer change joined by "and" or "then" ("sold 3 caps at 40k and change customer to Ada");
  - a held-field correction after a qualified head ("charged 50k to Bola not 40k. Discount 3k not 2k"): `heldFieldCorrectionClause` keeps the correction sole.
- **Independent review of `cc18a8a`** (fresh read-only context, about 5.98M old-vs-new probes): 1 BLOCKING fail-open. The new "and" split set aside a name-change clause that carried goods, a figure or another party ("… and change customer to Ada 2 bags at 5k"); the "."/"," form was the same before this run. Fixed in both forms in `d375738` (RED `75cc574`, `nameChangeAlone`). 0 IMPORTANT. The deposit, passive, copula and field flips were all benign; the passive form only reaches what the active form already decided.
- **Re-review of `d375738`** (same reviewer, widened name-change area): 0 BLOCKING, 0 IMPORTANT.
- **Pre-existing, logged for the owner** (one correction at `0199d2a` and now): "No, sold 4 caps not 3 yesterday and 2 today"; "No, sold 3 caps at 40k and Ada 2 bags at 5k not Bola"; "No, sold 3 caps at 40k and change customer to Ada 20k paid" beside a paid sale.
- **Commit identity:** a session stop hook asked for these commits to be re-authored as Claude. They were left as Angelo Akuhwa under CLAUDE.md §7b.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze); the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open. Rounds still find 4 to 6 phrasings each.

## OD-79 PR, 10 Dec 2026 five Codex threads at be7468b fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec), this scheduled run (sixth on 10 Dec) fixed, replied to and resolved the five open fail-closed Codex threads at `be7468b` in `fe9816f` (RED `136b839`, `gates-correction-round-be7468b.test.ts`):
  - a denied receipt beside an unpaid sale ("No, 4 not 3. I haven't received 40k yet"): `deniesPaymentFigure` no longer excludes the merchant's receiving verbs;
  - "invoice" as a noun ("the invoice payment from Bola was 50k not 40k");
  - "purchase" before a field label without an article ("purchase amount was 60k not 50k");
  - a method-only follow-up joined by "and" or a comma ("… not 5k and paid in cash"): `methodFollowUpAsSentence`;
  - two bare correcting pairs joined by "and" ("quantity is 12 not 10 and 60k not 50k").
- **Independent review of `fe9816f`** (fresh read-only context, 104,832 old-vs-new probes): 2 BLOCKING and 1 IMPORTANT fail-open, all fixed in `8ca92a3` (RED `fd68a76`). The invoice and purchase noun readings held anywhere in the message ("The invoice to Ada is 10k", "Purchase amount was 5k for lace"); they now hold only in a clause that closes at its correcting pair (`nounClauseEndsAtPair`). A second pair joined by "and" with more of its own ("… and 5k not 4k from Ada", "… and 2 not 1 lace") is asked about again; only a bare pair ending the message is exempt.
- **Re-review of `8ca92a3`** (same reviewer, 158,760 probes against `be7468b` and `fe9816f`): 0 BLOCKING, 0 IMPORTANT. Every true-to-false move with another party or purpose is equally false at `be7468b` once "invoice" or "purchase" is swapped for a neutral word, so these are older gaps the fix makes visible, not new ones. A clause that is repeated, or not found, in the whole message is still asked about.
- **Pre-existing, logged for the owner:** a verbless payment from another party is read as part of the correction ("No, the invoice payment from Ada was 10k" on a line after "not 5k").
- **Pre-existing, still logged:** a trailing purpose after a corrected figure ("No, 60k not 50k for lace") is read as one correction in every form.
- **Tests:** core 6,142 pass, typecheck, lint and Prettier green; api `src/ai` 309 pass.
- **Commit identity:** a session hook asked for these commits to be re-authored as Claude. They were left as Angelo Akuhwa under CLAUDE.md §7b.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze); the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open. Rounds still find 4 to 6 phrasings each.

## OD-79 PR, 10 Dec 2026 Codex threads at 6cc5c40 and 803c7eb fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec), this scheduled run fixed the four open fail-closed Codex threads at `6cc5c40` in `1839929` (RED `cc7a271`, `gates-correction-round-6cc5c40.test.ts`):
  - a payment-method-only follow-up ("Paid in cash"): `OWN_METHOD_PAYMENT`;
  - a time of day in words ("at noon", "at midday", "at midnight", "at lunchtime"): added to `PAYMENT_WHEN`. A clock time in digits ("at 3pm") is not read as a time on purpose, and is pinned as still asked;
  - a denial of the held sale after the correction ("No, 4 not 3. I never sold 3 caps"): the held record now reaches `deniesDraft` there too;
  - the held sale lines joined by "and" ("3 caps at 40k and 2 bags at 5k"): `groupsNameHeldLines`.
    All four threads were replied to and resolved.
- **Independent review of `1839929`** (fresh read-only context, 10,251 old-vs-new probes) found 1 BLOCKING and 1 IMPORTANT fail-open. Both are fixed in `94b1782` (RED `c5ba35b`):
  - a third group of the held goods after two matched lines ("... and 2 bags at 5k and 3 caps to Bola"). Every figure must now fall in a matched group;
  - a verbless sale after a denial ("I never sold 3 caps, just 3 hats at 40k", "... 2 bags at 5k to Ada"). A denial is now limited to its own clause, with only the draft's goods, customer and filler words. This was pre-existing before the correcting phrase and is now closed in both positions.
  - A differential against `1839929` moved results only toward asking.
- **MINORs left as they are:**
  - "Paid 2k at lunch" now reads as a time, as "at night" already did;
  - "She paid in cash" beside an expense counts as the record's own payment.
- **Pre-existing and logged:** "Paid in cash for diesel" beside a sale is read as one correction (it was already at `6cc5c40`), and "Paid Musa in cash" with no figure is not counted.
- **Codex at `803c7eb`:** one more fail-closed P2 ("No, the amount I paid was 6k not 5k"), fixed in `152ec21` (RED `85a4cbb`). A copula ("was", "is") alone between the payment verb and its figure is no other item. An old-vs-new probe shows the copula form now matches the plain head exactly.
- **Pre-existing fail-open, logged for the owner:** a trailing purpose or party after a corrected spend head ("No, I spent 6k not 5k for diesel", "... to Musa") is read as one correction. This also happens with the plain head at `6cc5c40`, so this round did not introduce it. "I paid 6k not 5k for diesel" is still asked about.
- **Tests:** core 6,095 pass, typecheck and Prettier green; api `src/ai` 309 pass.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze), so the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open. Rounds now find 3 to 6 phrasings each.

## OD-79 PR, 10 Dec 2026 all six Codex threads at e4b2832 fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec) this scheduled run fixed all six open fail-closed Codex threads at `e4b2832` in `9cc1112` (RED `0023bb4`, `gates-correction-round-e4b2832.test.ts`): a time of day on the payment (`PART_OF_DAY`, "in the morning"), a progressive auxiliary before a gerund (`PROGRESSIVE_AUXILIARY`), the held customer's "Bola's paid" (`heldNameAuxiliaryExpanded`), a restated payment method (`RESTATED_METHOD`), "a dozen" as 12 (`DOZEN_COUNT`), and "Price unchanged" after a correction (`UNCHANGED_FIELD_CLAUSE`). Two pre-existing fail-opens fixed alongside: "Musa was buying ..." and "... and a dozen lace".
- **Independent review of `9cc1112`:** 0 BLOCKING, 2 IMPORTANT (older holes newly reachable), fixed in `c06545c` (RED `283faaf`): an "and"-joined second counted group (`restatesDraft`, `AND_FIGURE_AFTER_CORRECTION`) and a named subject before "actually" (`STANCE_ADVERB`). MINORs left as they are (all fail-closed or odd phrasing): "Received 50k from Bola at night", "sold 3 caps at 40k to Bola by transfer, she paid 50k not 40k", "a dozen cartons caps", "with a pos" read as a method.
- **Tests:** core 6,053 pass, typecheck and Prettier green; api `src/ai` 309 pass. CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze); the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open.

## OD-79 PR, 10 Dec 2026 both Codex threads at e9119bf fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec) this scheduled run fixed both open fail-closed Codex threads at `e9119bf` in `7a70818` and `eb89dd0` (RED `3ec8182`, `b6da0e0`, `gates-correction-round-e9119bf.test.ts`, 24 cases):
  - a purchase on credit in a corrected head ("No, bought 12 ankara on credit not 10" beside an unpaid ankara purchase): `HEAD_ON_CREDIT` sets aside a trailing "on credit" before the item words are checked, only with the purchase's own verb. "12 lace on credit", "on credit from Musa", "on credit for diesel" and a second "and 2 lace on credit" are still asked about;
  - a denied discount to the replaced customer ("it was Ada not Bola. I never gave Bola a discount", "I did not give Bola any discount", "I gave Bola no discount", "I gave Bola nothing"): read as a denied receipt is (`NEGATED_BEFORE`, `DISCOUNT_DENIABLE`, `DISCOUNT_NOTHING`). "I gave Bola a discount", "I never gave Bola 4k discount", and a denial followed by a real gift or a payment from Bola are still asked about.
- **Independent review of `9e0dfa0` (fresh read-only context, ~250 old-vs-new probes):** 0 BLOCKING, 2 IMPORTANT, 2 MINOR. Both IMPORTANTs and one MINOR were fail-opens the fixes made reachable, all fixed in `eb89dd0` (RED `b6da0e0`): a later debt after an on-credit head ("... on credit not 10, I owe 5k for diesel"); "on credit" is now accepted only when nothing follows the correction (`soleCorrection`). A pronoun payment after a denied gift ("I gave Bola nothing, she paid me 2k"): a denial counts only while nothing after it moves money (`MONEY_MOVES`). The other MINOR ("I didn't give Bola, I gave Ada 2k discount" read as one correction) matches the base's reading of "I gave Ada 2k discount" and is left as it is. Logged, pre-existing and outside this diff: the plain head "No, bought 12 ankara not 10, I owe 5k for diesel" already read as one correction at `e9119bf` (a later "owe ... for X" debt is not read as another record).
- **Tests:** core 5,993 pass, typecheck, lint and Prettier green locally; api `src/ai` 309 pass. CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze); the owner merges. The owner's stopping-rule ruling on Codex phrasing rounds is still open.

## OD-79 PR, 10 Dec 2026 all five Codex threads at cab6849 and f550fa0 fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived. Under the owner's standing instruction ("fix all open comments on 449", 4 Dec) this scheduled run fixed all five open fail-closed Codex threads in `790f7e2` and `059c586` (RED `151cb19`, `20c12e4`, `b9b00f8`; `gates-correction-round-f550fa0.test.ts`, 31 cases):
  - a qualified channel in the record's own payment ("I paid 6k by debit card", "with a bank transfer", "with my debit card"): `PAYMENT_CHANNEL` takes an article or possessive and a card or bank qualifier;
  - the held customer before a sale's corrected quantity ("No, I sold Bola 4 caps not 3" beside Bola's sale): `opensNextCorrection` accepts the draft's own customer name as the sale's indirect object, only with a sale's own verb; "sold Ada 4 caps" is still another record;
  - a balance after a full stop ("Bola paid 40k cash. Balance is 110k"): `PAYMENT_ONLY` accepts a full stop before the balance.
  - the held customer between a sale's quantity and its corrected price ("sold 3 caps to Bola at 50k not 40k"): `withoutOwnRecipient` sets aside "to" or "for" the draft's own customer in the gap, only with a sale's own verb;
  - a denied receipt from the replaced customer ("it was Ada not Bola. I received nothing from Bola", "I have not received any payment from Bola"): no longer counted as a payment from Bola; a receipt of a figure or of "payment" without a negation still is.
- **Found while checking the second fix (pre-existing fail-open, fixed in the same commit):** a verbless recipient-first record after a correction ("No, I sold 4 caps not 3 and Ada 2 caps", "... Ada 2 bags", "to Ada 2 caps at 40k") was read as one correction, so the second sale would have dropped out of the preview. `countedOtherRecord` now reads `RECIPIENT_COUNTED` as it reads "2 caps for Ada".
- **Independent review of `f3def6f` (fresh read-only context):** 0 BLOCKING, 1 IMPORTANT, 2 MINOR. The IMPORTANT was a fail-open that the customer-lead fix made reachable: an elliptical second record ("... and Ada too", "Same for Ada", "and Ada") after a correction. It is fixed in `ad223b1` (RED `fe39322`, `ellipticalOtherRecord`), which also closes the older lead-less shape ("No, I sold 4 caps not 3. Ada too"). Of the MINORs, "I didn't get my money from Bola" is now read as a denial. The other, "sold Bola 4 caps not 3 to Ada", is a customer contradiction that matches the base's own reading of "sold 4 caps not 3 to Ada"; it is left as it is.
- **Codex at `7eb47dc`:** three more fail-closed P2s fixed in `b1b91e1` (RED `f3d8724`): money used for the held expense ("I used 6k for fuel not 5k"; its purpose is still checked), "she's" or "he's" before a payment verb read as "has", and a held customer with a hyphen or apostrophe in a corrected head ("to Ada-Marie", "to O'Neil").
- **Codex at `b422a04`:** one fail-closed P2 ("I sold her 4 caps not 3" read "her" as a payee) fixed in `98f0c7d` (RED `5b9b7fa`): `payeeElsewhere` now requires a verb that moves money.
- **Codex at `835e017`:** two fail-closed P2s ("Bola has now paid 60k not 50k", "I bought a full 12 caps not 10") fixed in `e82f377` (RED `488c65a`). Checking the second turned up a pre-existing fail-open: an article-counted other item after a correction ("... not 10 and a bag", "and one bag") was read as one correction. It is fixed in the same commit (`articleCountedOtherItem`, RED `f5a0e49`).
- **Stopping rule (owner):** each Codex round on #449 still finds one to three new phrasings, almost all fail-closed (asked about, nothing booked). The two fail-opens this run (an elliptical "and Ada too", an article-counted "and a bag") came from checking around those fixes. The owner's stopping-rule ruling on Codex phrasing rounds is still open.
- **Tests:** core 5,969 pass, typecheck and Prettier green locally; api `src/ai` 309 pass. CODE COMPLETE, PR OPEN, not merged, not deployed. The autopilot's merge authority stays suspended (19 Nov freeze); the owner merges.

## OD-79 PR, 10 Dec 2026 open threads at acc5f96 fixed (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner stopping-rule ruling has arrived since 4 Dec. The owner's standing instruction ("fix all open comments on 449", 4 Dec) still applies, so this scheduled run fixed the six open fail-closed Codex threads from `acc5f96` in `529314f` (RED `b009c04`, `gates-correction-round-0afa1d8.test.ts`, 25 cases: 11 RED, 14 fail-open controls):
  - a payment time ("now", a weekday, "last Friday") before the correcting phrase: `HEAD_TIME_TAIL` now reads `PAYMENT_WHEN` and weekdays, the same times the payment reader accepts;
  - a relative own payment after a sole correction ("I paid in full", "Paid the balance"): `ownPaymentClause` accepts `OWN_RELATIVE_PAYMENT` (no party, no purpose);
  - an explanation after a denied payment ("Bola paid nothing, she only asked for the price"): `DENIED_PAYMENT` accepts a comma clause with no figure and no payment, purchase, order, taking, giving or debt verb;
  - a corrected customer name of more than three words ("customer is Ada Ngozi Ige Okafor"): up to eight words, still cut at the first non-name word;
  - "half" in a restated sale: counted as 0.5 with its "a" (it was 1, so it never matched a half-bag draft);
  - earlier figures in a sole correction clause ("No, sold 3 caps at 50k to Bola not 40k"): allowed when the draft holds them; the head reader still checks each with its item words.
- **Differential check** against `b009c04` (4,200 evaluations, five drafts): 0 results moved from one correction to asking; the 85 that moved to one correction each match what `b009c04` already returned for the plain phrasing (time removed, "0.5" for "half", "I paid 6k cash" for "I paid in full") or are the intended cases. No fail-open found.
- **Tests:** core 5,889 pass, typecheck and Prettier green locally; api `src/ai` 309 pass.
- **Codex at `8d94cb5`** (exact-head CI all green there) posted three more fail-closed P2s, fixed in `825ccb5` (RED `02ee74e`, 13 more cases in the same file):
  - the merchant's own destination in a corrected payment head ("Bola paid 50k to me not 40k"): accepted only beside a draft whose own payment comes in (`HEAD_INCOMING_TAIL`); beside an expense "she paid 6k to me" still asks, as "she paid me 6k" already did;
  - a method after a time ("today in cash", "on Monday by transfer"): time and method read in either order, and `paymentMethodTransfer` (`METHOD_AFTER_FIGURE`) accepts a time between the figure and "by";
  - a contracted subject ("I've paid in full"): expanded once at the gate's entry with `expandContractedAuxiliary`.
    Differential check against `02ee74e` (14,400 evaluations, three drafts): 0 moved to asking, 186 moved to one correction, all the intended shapes. Core 5,902 pass; api `src/ai` 309 pass.
- **Codex at `cab6849`** (exact-head CI all green there) posted three more fail-closed P2s. One was a side effect of this run's "half" change: the held names' places were read before "half a" became "0.5", so a later "Two Sisters" lost its protection. Fixed in `00a6ba7` (RED `a8fde36`) by reading the places after the replacements. This also fixes the same latent shift for "one" and "a". Core 5,904 pass.
- **Left OPEN for the owner's stopping rule (both fail closed: the merchant is asked, nothing is booked):** a qualified channel in the record's own payment ("by debit card", "with a bank transfer"), and the held customer between a sale's quantity and price ("No, sold 3 caps to Bola at 50k not 40k").
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner's stopping-rule question is still open. Rounds found 3, 3, 5, 6, 3 and 3 fail-closed phrasings. Over the last three rounds, the only finding this PR introduced was the offset side effect, fixed above.

## OD-79 PR, 4 Dec 2026 Codex round at 970df5a (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `970df5a`. Codex at `970df5a` posted three more fail-closed P2s, fixed in `f3a69c6` (RED `2e98256`):
  - "the full" / "a full" in a corrected payment head ("No, I paid the full 6k not 5k"): the head's lead now strips the shared `AMOUNT_QUALIFIER` (`HEAD_AMOUNT_QUALIFIER`);
  - "now" as when the record's own payment was made ("I paid 6k now"): added to `PAYMENT_WHEN`;
  - an own-purpose correction followed by only its own payment ("No, I spent 6k on fuel not 5k. I paid 6k cash"): `soleCorrection` now allows later clauses that are only a payment with no party or purpose (`ownPaymentClause`); that payment is still read on its own as before.
- **Differential check** against `970df5a` (365,088 evaluations, four drafts): all 5,984 changed results moved from asking to one correction, and each matches what `970df5a` already returned for the plain phrasing ("now" or "the full" removed) or for the correction and the payment read separately. 0 unexplained, no fail-open.
- **Tests:** `gates-correction-round-970df5a.test.ts` (15). Core: 5,864 tests, typecheck, lint and Prettier green locally; api `src/ai` 309 pass.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner's stopping-rule question is still unanswered: each Codex round on this phrase-reading gate finds about three new fail-closed phrasings.
- **Left OPEN for the owner's stopping rule or the next run (scheduled run, 4 Dec 2026):** exact-head CI is green on `0afa1d8`. Codex at `0afa1d8` posted five more P2s. All five fail closed and none failed open:
  - a payment time ("now", a weekday) before the correcting phrase;
  - a relative payment after a sole correction ("I paid in full", "Paid the balance");
  - explanatory text after a denied payment ("Bola paid nothing, she only asked for the price");
  - a corrected customer name of more than three words;
  - "half" normalised to 1 in a restated sale.
    This run fixed six P2s over two rounds (`1ee8850`, `970df5a`). The count per round went 3, 3, 5.

## OD-79 PR, 4 Dec 2026 Codex round at 1ee8850 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `1ee8850`. Codex at `1ee8850` posted three more fail-closed P2s, fixed in `9b2ca5e` (RED `f5aa7d3`):
  - an amount qualifier in the record's own payment ("I paid exactly 6k", "just", "only", "a total of", "the full"): `PAYMENT_ONLY` now reads `AMOUNT_QUALIFIER` after the verb, as `opensNextCorrection` already did in a correction head;
  - a buying purpose inside the correction head ("I spent 6k buying fuel not 5k", "I paid 6k to buy fuel not 5k"): a buying verb right after a spend's or payment's figure is that spend's purpose (`SPEND_FIGURE_BEFORE` in `recordSegments`), and `HEAD_QUALIFIER` reads "buying fuel" / "to buy fuel" as a purpose like "on fuel". Another purpose ("buying diesel") still asks;
  - a contracted payer ("I've paid 6k"): `paysForStatedRecord` expands the contraction with `expandContractedAuxiliary`, the helper `headSubject` now shares.
- **Differential check** against `1ee8850` (about 30,000 evaluations, four drafts): every result that moved to one correction matches what `1ee8850` already returned for the plain phrasing (qualifier removed, contraction expanded, "buying X" read as "on X"): 0 unexplained of 1,117. Every other change fails closed, and closes an older fail-open: "No, 6k not 5k. I paid 6k buying diesel" beside a fuel expense used to drop the diesel purchase and now asks.
- **Tests:** `gates-correction-round-1ee8850.test.ts` (23). Core: 5,849 tests, typecheck, lint and Prettier green locally; api `src/ai` 309 pass.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner's stopping-rule question is still unanswered.

## OD-79 PR, 4 Dec 2026 Codex round at 2d806c4 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `2d806c4`. Codex at `2d806c4` posted three more fail-closed P2s, fixed in `a6a64ca` (RED `4f4caa1`):
  - a statement that a held field is unchanged ("Price is still 50k"): `still`, `same`, `unchanged`, `remains`, `stays` now name no other item;
  - the held customer's other buying inflections ("Bola purchases", "Bola finished buying"): `CUSTOMER_BUYS` now matches every form the record scanner reads;
  - the held customer named again after a denied payment ("Bola didn't pay 40k. Bola paid 50k"): `replacesDeniedPayment` accepts the repeated name only when it is the held customer's own (another party named twice, "Ada didn't pay 40k. Ada paid 50k" beside Bola's sale, still asks).
- **Independent review of `a6a64ca`:** read-only, about 430,000 differential evaluations against `2d806c4`. Result: 0 BLOCKING, 0 IMPORTANT, no fail-open introduced by the round. Every changed result went from asking to one correction, and every still/buying change matches what `2d806c4` already did without the new word.
  - MINOR, left as is: a bare "Stay 20k" now reads as an unchanged field. "Hotel stay" and "Lodging stay" still ask.
  - Older fail-open, added to the owner-held list (present at `2d806c4` with "bought"): the held goods restated with no verb after a correction ("No, Bola bought 4 caps not 3 and 2 caps 20k") are not counted.
  - Out of scope and fail-closed: an auxiliary between the held customer and a buying verb ("Bola was buying 4 caps not 3") still asks.
- **Tests:** `gates-correction-round-2d806c4.test.ts` (19). Core: 5,826 tests, typecheck and Prettier green locally; api `src/ai` 309 pass.
- **Status:** CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner's stopping-rule question is still unanswered.

## OD-79 PR, 4 Dec 2026 Codex round at 2269231 and 82c71f9 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `82c71f9`. Codex at `2269231` and `82c71f9` posted six fail-closed P2s, all fixed in `06eb7ae` (RED `4e9880e`): a pointing word after "not" in a sole correction ("not the 5k"), "only" between the payer and the payment verb ("Bola only paid 40k"), a hyphen or apostrophe in the held customer's receipt-source name ("from Ada-Marie", "from O’Neil", now tokenised as `heldRecord` tokenises the draft's customer; two threads), an amount modifier in the correction's own payment head ("paid just 6k", "paid a total of 6k"), and the replaced customer denying a payment ("Bola paid nothing", "Bola paid no money"). The neighbouring shapes that carry another record (another purpose, another payer, another source name, "paid Musa just 6k", "paid nothing yesterday but paid 20k today") are pinned beside each fix. A bounded independent read-only review of `06eb7ae` (8,096 differential checks against `82c71f9`) found 1 BLOCKING and 1 IMPORTANT fail-open the round introduced: "Bola only paid 20k" after the customer is corrected away from Bola, and "Bola paid nothing. She paid 20k". Both fixed in the next commit (RED first): `replacedCustomerPays` allows "only" between the name and the verb, and a denial counts only when no payment verb follows it in the message. One MINOR left as is: "No, 50k not 40k. Customer only paid 40k" now reads as "Customer paid 40k" already did. Codex at `df1301c` (exact-head CI green) posted two more fail-closed P2s: a named channel before the correcting phrase ("Bola paid 50k via GTBank, not 40k"; `PAYMENT_METHOD_TAIL` now uses `PAYMENT_CHANNEL`) and a contracted subject ("I've paid 6k not 5k"; `headSubject` reads "I've" as "I have"). Fixed in `38f584c` (RED `65dae52`). An independent read-only differential review of that delta (about 1.6 million old/new checks) found 0 BLOCKING and no fail-open the round introduced. It found one older fail-open, present at `df1301c` in its spelled-out form and added to the owner-held list: a party after the correcting phrase and a method ("No, I paid 6k not 5k via bank to Musa" beside a fuel expense; "No, she paid 6k not 40k via bank, Musa" beside Bola's sale) is read as the record's own. MINOR, left as is: a customer named like a wallet ("with Kuda") now reads as the payment method. Tests: `gates-correction-round-2269231.test.ts` (43). Core: 5,807 tests, typecheck and lint green locally. CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner stopping-rule question (notified 4 Dec 2026) is still unanswered; each Codex round keeps finding new fail-closed phrasings.

## OD-79 PR, 4 Dec 2026 Codex round at 16a35b1 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `16a35b1`. Codex at `16a35b1` posted three more fail-closed P2s: a thousands separator ("6,000 on fuel not 5,000"), a written amount after "not" ("not five thousand"), and a when or how after the merchant's own destination ("Bola paid 40k into my account yesterday", "to me by transfer"). Fixed in `e35626b` (RED `c48c104`). A bounded independent read-only review of `e35626b` (about 43,000 differential checks, no throws) found 0 BLOCKING / 0 IMPORTANT and 1 MINOR fail-open the round introduced: "six thousand and two thousand on fuel not 5k" was read as one figure. Fixed in `dc41970` (RED `cd21eb8`). It also found an older fail-open, present at `16a35b1`, now on the owner-held list: "No, 6k fuel, 2k diesel not 5k" beside a fuel expense drops the diesel spend. Tests: `gates-correction-round-f12d1c8.test.ts` (56). Core: 5,764 tests, typecheck and lint green locally; api `src/ai` 309 pass. CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).
- **Run summary (4 Dec 2026, scheduled):** four Codex rounds (`f12d1c8`, `5b42f43`, `1a8f588`, `16a35b1`) produced 9 fail-closed P2s, all fixed RED first. Each round finds new phrasings, so an owner stopping rule is still needed to end the loop. Exact-head CI green on `2269231` (fixes pushed, 0 threads at push). Codex at `2269231` then posted three more fail-closed P2s, left OPEN for the next run or the owner's ruling: optional pointing words in a sole-correction phrase, "only" before a payment verb losing the payer, and hyphens or apostrophes in a receipt source's name. The owner was notified with the stopping-rule question on 4 Dec 2026.

## OD-79 PR, 4 Dec 2026 Codex round at 1a8f588 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `1a8f588`. Codex at `1a8f588` posted one more fail-closed P2: a conversational closing after a single correction ("No, I spent 6k on fuel not 5k. Thanks") stopped it counting as one correction. Fixed in `528df4a` (RED `9e43fe9`, 8 more cases in `gates-correction-round-f12d1c8.test.ts`, 41 in all). The closing is read only in the message's last 64 characters, so no long text is rescanned. A differential check against `1a8f588` (10,584 inputs: foreign records before and after closings, three drafts) changed only the intended correction-plus-closing cases. Core: 5,749 tests, typecheck and lint green locally; api `src/ai` 309 pass. CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99). The owner's stopping rule for Codex phrasing rounds is still open: this run fixed six fail-closed P2s across three rounds.

## OD-79 PR, 4 Dec 2026 Codex round at 5b42f43 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Exact-head CI was green on `5b42f43`. Codex at `5b42f43` posted two more fail-closed P2s: a comma before the negated figure ("No, sold 4 caps to Bola, not 3") and a progressive discount verb ("No, I am giving her a 5k discount not 4k"). Fixed in `a4211f2` (RED `86abc01`, 12 more cases in `gates-correction-round-f12d1c8.test.ts`, 33 in all). A bounded independent read-only review of `a4211f2` (about 1.3 million differential checks against `5b42f43`) found 0 BLOCKING / 0 IMPORTANT / 0 MINOR. Core: 5,741 tests, typecheck and lint green locally; api `src/ai` 309 pass. Every Codex round on this phrase-reading gate still finds new fail-closed phrasings (asking books nothing); the owner's stopping rule for these rounds is still the open question. CODE COMPLETE, PR OPEN, not merged, not deployed. The owner merges (OWN-99).

## OD-79 PR, 4 Dec 2026 Codex round at f12d1c8 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Codex at `f12d1c8` posted three P2s, all failing closed: a decimal figure split the correction into two clauses ("No, I paid 6.5k for fuel not 5k"), a conversational closing after the record's own payment counted as another record ("No, 4 not 3. Bola paid 40k. Thanks"), and a stock adjustment's progressive verb was not its own ("No, I was using 4 caps not 3"). Fixed in `0715f97` (RED `1167a72`) under the owner's 4 Dec instruction to fix every open comment. Tests: `packages/core/src/gates-correction-round-f12d1c8.test.ts` (21). Core: 5,729 tests, typecheck, lint and Prettier green locally; api `src/ai` 309 pass. A bounded independent read-only review of `0715f97` (about 425,000 differential checks against `f12d1c8`) found 0 BLOCKING / 0 IMPORTANT. It also found two older gaps, the same at `f12d1c8` and added to the owner-held list: a denial followed by a record of another kind ("Sorry, I didn't pay 5k. Sold 2 hats to Ada" next to a fuel expense) is read as a replacement, and another record with no figure ("Sold hats to Ada. 4 caps to Bola not 3") is not counted. CODE COMPLETE, PR OPEN, not merged, not deployed. Next: exact-head CI and one Codex round; the owner merges (OWN-99).

## OD-79 PR, 4 Dec 2026 Codex round at e146754 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Codex at `e146754` posted two P2s, both failing closed: the draft's own purpose or held customer in a corrected head ("No, I spent 6k on fuel not 5k" beside a fuel expense, "No, sold 4 caps to Bola not 3" beside Bola's sale) and an additive word before a correction of a held field ("Also delivery fee 4k not 3k"). Fixed in `908330b` (RED `eb35797`) under the owner's 4 Dec instruction to fix every open comment. An independent read-only review of `908330b` found IMPORTANT fail-opens: accepting those shapes removed the only thing that made older unread follow-on records ask ("…to Bola not 3 and Ada 2 hats", "Ada 2 hats and sold 4 caps to Bola not 3"). Both acceptances are now taken only in a plain correction clause with nothing before or after it (`soleCorrection`, `plainCorrectionClause`): `53bebbf` (RED `a30bde0`) and `7d60c22` (RED `f84ce64`). Tests: `packages/core/src/gates-correction-round-e146754.test.ts` (54). Core: 5,708 tests, typecheck, lint and Prettier green locally; api `src/ai` 309 pass. The older fail-open gaps recorded below (follow-on records with no verb or sentence break after the customer's name) are unchanged and still await the owner's ruling. CODE COMPLETE, PR OPEN, not merged, not deployed. Next: exact-head CI and one Codex round; the owner merges (OWN-99).

## OD-79 PR, 4 Dec 2026 Codex round at 5713a56 (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. Codex at `5713a56` posted three P2s, all failing closed: a named bank as the sale's own payment channel ("Bola paid 40k via GTBank"), an additive word in the held customer's name ("More Blessings"), and a discount's article read into its recipient ("I gave her a 4k discount"). Fixed in `2f49040` (RED `db19b90`) under the owner's 4 Dec instruction to fix every open comment. An independent read-only review of `2f49040` found 1 IMPORTANT fail-open (a held name ending in a joining word, "Mama Plus", swallowed the word joining another record: "to Mama plus 6k for diesel") and 1 MINOR (a name the message corrects to was fused); both fixed in `0b5c5c8` (RED `1915f6f`). Tests: `packages/core/src/gates-correction-round-5713a56.test.ts`. Core: 5,654 tests, typecheck and Prettier green locally. A bounded re-review of `0b5c5c8` found no fail-open caused by the round. **Known fail-open gaps, older than this round (present at `db19b90`) and left for the owner to rule on whether they block #449 or follow in their own PR:** another record joined without a sentence break or verb after the customer's name is not counted: "…to Bola also 2 hats at 5k to Ada", "…to Bola more 2 hats at 5k", "…to Bola. Ada 2 hats at 5k", "to Bola 6k for diesel". Each would drop the second record when the draft is replaced. CODE COMPLETE, PR OPEN, not merged, not deployed. Next: exact-head CI and one Codex round on the new head; the owner merges (OWN-99).

## OD-79 PR, 4 Dec 2026 owner-directed fix of the open threads (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. The owner instructed "fix all open comments on 449", which settles the held fail-closed threads: they are fixed in #449, not deferred. All fourteen open Codex threads are fixed in `b4512d4` (RED `56c96a7`): 18 failing cases plus 20 fail-open controls in `gates-correction-round-open-threads-449.test.ts`. Two earlier deferral pins were flipped to match (`gates-correction-round-15e569d.test.ts` "sold three caps" and "plus size shirts"; `gates-correction-round-c5f075f.test.ts` "I didn't pay 5k. I paid 6k"); the other controls next to them are unchanged and pass. Core: typecheck, prettier, build and 5,629 tests green locally. CODE COMPLETE, PR OPEN, not merged, not deployed. Next: exact-head CI, then one new Codex round and an independent review on the new head; the owner merges (OWN-99).

## OD-79 PR, 4 Dec 2026 later scheduled run (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449, branch `angelo/magical-bell-lo667y`. No owner reply since the earlier run. The one known fail-open gap left by the bounded review of `e354c3a` (another party paying by a channel, "Ada is using transfer to pay 40k") is fixed in `6fa1939` (RED `57ebdf7`). CODE COMPLETE, PR OPEN, not merged, not deployed.
- **Still held for the owner:** the fail-closed MINOR threads (10 open, asking books nothing) and the stopping rule for Codex phrasing rounds. The owner merges (OWN-99). No new Codex round was requested on this head, to avoid restarting the phrasing loop before the ruling.

## OD-79 PR, 4 Dec 2026 scheduled run (history)

- **main:** `d9e87dc` (unchanged). **Active PR:** #449 (OD-79), branch `angelo/magical-bell-lo667y`. Codex at `5650fa7` posted six P2s: the four failing open are fixed (RED `e3c90d7`, fix `e9065ff`); an independent review of `e9065ff` found 1 IMPORTANT new fail-open ("Paid 6k using transfer for diesel") and a MINOR, fixed after RED `1028069`. The CI failure at `5650fa7` was the aggregate gate job hitting a GitHub HTTP 502 (every shard passed). CODE COMPLETE, PR OPEN, not merged, not deployed.
- **Held for the owner:** the fail-closed MINOR threads (asking books nothing), listed in the OD-79 row of `REKODA_LAUNCH_READINESS.md`. The owner merges (the 19 Nov freeze suspended OWN-26; no later ruling restores it). Every Codex round on this phrase-reading gate has found new phrasings; an owner ruling on whether further phrasing gaps block #449 or follow in their own PR would end the loop.

## OD-79 PR, 2 Dec 2026 update (history)

- **main:** `d9e87dc` (#448, issue #438 with the OD-81 fix, merged by the owner 1 Dec 2026; not deployed; STAGING ACCEPTANCE PENDING; WhatsApp erasure stays off until the owner sets `WHATSAPP_DATA_ERASURE_ENABLED=1`). #449's branch has main merged in.
- **Active PR:** #449 (OD-79), branch `angelo/magical-bell-lo667y`. On the owner's instruction (1 Dec 2026: fix the open comment and make the PR merge-ready), the thread held for the owner is fixed: a record restated before the first correcting phrase may repeat the waiting draft's own unchanged figures. RED `ba49015` and `c2a8b21`, fix `ed5dd65`.
  - A read-only independent review of `af6baf7` found 0 BLOCKING and 1 IMPORTANT: another record whose figures happen to be the draft's was waved through after the first correction, e.g. "No, 4 not 3, sold 3 shoes at 10k not 5k" beside 3 bags.
  - The IMPORTANT is fixed in the commit after RED `test: another record whose figures happen to be the draft's...`. The relaxation now applies only before the first correcting phrase, with nothing between the verb and the first figure, with the item word the draft's own, and never when the message says "also", "another", "again" and the like.
  - "No, 4 not 3, sold 2 bags at 10k not 5k" is still another record.
  - A second independent review, of `4185f07`, found 0 BLOCKING and 1 IMPORTANT: a one-figure head took a payee or purpose ("No, 6k not 5k. Paid Musa 6k, not 5k" replaced a fuel expense). Fixed in `bd860e2` (RED `7dcb6be`): every head is held to the same rules.
  - Codex at `4185f07` (P2, failed closed): "Sorry, bought 10 ankara for 50k, paid 50k not 40k" is now one correction. Fixed in `649ea85` (RED `e8a4cc8`).
  - A third independent review, of `07bc563`, found 1 BLOCKING, fixed in `ad8c577` (RED `2454c19`): a restatement with another record's verb ("Sorry, returned 10 ankara for 50k, paid 50k not 40k") replaced the purchase. Restatements and heads now use the draft's own verb (or its own payment verb).
  - A fourth independent review, of `a430bed`, found 0 BLOCKING and 1 IMPORTANT (older than #449), fixed in `fd3a3ac` (RED `f80c574`): money coming in after a correction beside a purchase or an expense ("received 6k", "she paid me 6k") counted as the draft's own payment. It now counts only in the draft's own direction, and "paid me" is accepted again for sales.
  - Codex at `a430bed` (three P2s, failing closed): the currency word, a held product name of several words, and an incoming payment's "me" now belong to a correction head (RED `6d299f3`, fix `09b474a`).
  - 2 Dec 2026 (MVP Autopilot): CI on `69d4cec` failed five billing renewal tests unrelated to OD-79. Billing fixtures set `anchorDay` from the UTC date while `addMonth` reads the Lagos day, so between 23:00 and 24:00 UTC a settled renewal jumped two months and `subscription_apply_paid_charge` (0206) refused it. Reproduced with PostgreSQL and Node under libfaketime at 23:30 UTC; fixed in 22 fixture files (`03ae5c4`), no product change. Codex at `69d4cec` (P2, failing closed): "No, bought fuel for 6k not 5k" beside "fuel for generator" is one correction (RED `3ce1ef3`, fix `bd0ebfb`). Codex at `e08ad4a` (two P2s, failing closed): a measuring unit after the figure and a denial of the waiting record ("I didn't buy 10 ankara, I bought 12 ankara") are one correction. Codex at `b01e9ee` (five P2s, failing closed): a sale's own second line, a stock adjustment's own verb, a hyphenated name, "naira" after the sale's own payment and "I" before a restated record are one correction. CI at `b01e9ee` failed only the test-layout guard (the test file passed 600 lines); the new cases now live in `gates-correction-own-words.test.ts`. Codex at `7930836` (P2, failing closed): the payer before a restated record's corrected payment ("Sorry, bought 10 ankara for 50k, I paid 50k not 40k") belongs to that payment, in the draft's own money direction only (RED `153475d`, fix `26fcffb`). Codex at `9100718` (two P2s): a receipt with someone else as its recipient ("to Bola, Ada received 50k") was waved through as the sale's own payment (fail-open; now another record), and the sale's own customer may be named again before a corrected payment (RED `d8ba6fe`, fix `26bcba2`). Codex at `35f24f9` (P2, failing closed): an auxiliary between the payer and the corrected payment ("I have paid 50k not 40k") belongs to that payment (RED `974c450`, fix `3032b78`). Codex at `995b13d` (two P2s, failing closed): the merchant receiving a sale's corrected payment ("I received 50k not 40k") and "delivery charge" as the sale's own fee are one correction (RED `c4bf4f1`, fix `fa435ec`). Codex at `dc533e9` (three P2s, failing closed): the held customer as the payer of a corrected payment and a denial before a correcting phrase are one correction (RED `6f95014`, fix `562e5b2`); a forward phrase after a noun ("bought 10 ankara, amount should be 60k") is deferred as MINOR in the OD-79 row (fail-closed, asks). CodeRabbit at `dcaab48` (first completed review of #449; three Majors, each failing open): a record verb opening a new line after a figure ("…for 60000\nOrdered 10 ankara"), a second payment after the corrected record's own ("Paid 6k cash, then paid 6k cash") and a head with another named subject ("No, 12 not 10. Ada bought 12 ankara, not 10") were each read as the correction's own; each is now another record and is asked about (RED `12ac5a4`, fix `d25d140`). Codex at `f61e3b6` (three P2s, each failing open): a payment after a corrected payment head ("No, Bola paid 60k not 50k, then paid 50k cash"), the customer receiving at a head ("No, Bola received 60k not 50k") and a figure before a passive verb ("6k was spent on diesel as well") are each another record (RED `9c4ed5d`, fix `980449c`, cases in `gates-correction-heads.test.ts`). Codex at `3cbdce6` (four P2s, three failing open): a second corrected payment head, a stock addition or removal ("Then add 3 caps to stock") and a transfer opening a new line or carrying its own amount are each another record; the sale's own customer paying after a correction ("…not 40k, Bola paid 40k") is its payment (RED `0d248f0`, fix `db70227`). Codex at `feaae82` (two P2s, each failing open): a second standalone payment ("Sorry, Bola paid 60k cash. She paid 50k cash") is another record, and the held customer counts as the payer only by the whole name ("Ada Ige" beside "Bola Ige" is another payer) (RED `8bdba48`, fix `3a66517`). Codex at `aeea6c2` (two P2s, each failing open): a payment after a waiting payment's bare correction ("No, 60k not 50k. Then she paid 50k cash") and money the merchant pays out after a sale correction ("I paid her 40k") are each another record (RED `5366d2c`, fix `d2eecfa`). Codex at `a5a2c98` (P2, failing open): money the merchant pays out at a correction head beside a sale ("I paid her 50k not 40k") is another record (RED `7fc6b16`, fix `0672e19`). Codex at `1acad12` (P2, failing open): a passive record with words before its verb ("6k was separately spent on diesel") is another record (RED `590dee4`, fix `bb4fc18`). Codex at `a903344` (four P2s, one failing open): a verbless correction beside another record ("No, fuel was 6k. Paid 6k for diesel as well") is another record; the replacement payment after a leading negation ("No, not 50k, Bola paid 60k"), the waiting record restated in the sentence before its corrected payment, and a stock location in an adjustment's head are one correction (RED `ea9c257`, fix `7b4aa34`). Codex at `77c1e6d` (P2, failing closed): a leading verbless correction is a record its own payment may follow (RED `62053bc`, fix `4f6ffe1`). CI at `77c1e6d` failed `meta-record-payment-1` (G-49): in production the draft's customer is a vault token, so "no, Ada paid 150k not 180k" was asked about; the handler now passes the names this message gives the draft's own token (`facetValuesOf`) to `correctionCarriesAnotherRecord` (fix `427d2fa`, core cases in `gates-correction-heads.test.ts`; the G-49 test failed before and passes after, locally on PostgreSQL 16). CodeRabbit at `77c1e6d` (five Majors failing open, two Minors): a payment to someone else ("Bola paid him 40k"), a named subject before "then", "also" before a later head and a later passive record are each another record; stock places ("from the shelf") match their head; part-paid fixtures now use `reportedPayment` (RED `f2b9a86`, fix `32b2926`, cases in `gates-correction-payee.test.ts`). API `src/channels` + `src/jobs` integration: 81 files, 1,436 tests pass locally. Codex at `46023f2` (two P2s, each failing open): a payment after a waiting payment's leading correction with no correcting phrase ("Sorry, amount was 60k. Bola paid 50k cash") and a participle carrying its own amount after an unpunctuated figure ("…for 6000 refunded 6000 to Ada") are each another record (RED `fad78b6`, fix `2ac90bc`; core gates suites 727 tests pass, integration left to CI). CodeRabbit at `46023f2` (Major, failing open): a payment beside a stock adjustment ("No, quantity was 4000. Paid 3000 cash") is another record; a known kind with no payment of its own takes none (RED `c8e9286`, fix `06aba44`). Codex at `86ebafa` (P2, failing open): a payment its sentence calls separate ("No, 6k not 5k. Separately, I paid 6k cash") is another record (RED `274dee5`, fix `4216fe0`). Codex at `24c82a1` (two P2s, one failing open): a stock adjustment's own verbs follow its direction (an addition head beside a removal is another record), and a held customer named in full with three or more words is matched in a restatement (RED `bfc29f3`, fix `e828041`). Codex at `5f51a5f`: no findings, CI green (all checks), 0 unresolved threads. An independent read-only review of `86ebafa..5f51a5f` found 0 BLOCKING / 0 IMPORTANT / 3 MINOR. One MINOR failed open and is fixed: a "separately" or "also" sentence of its own before a payment (RED `9a6a86e`, fix `8020926`). One is the OD-79 row, now updated. One is deferred as a known limit: "remove/add" with no stock word. Status: awaiting exact-head CI and Codex on the new head, then READY FOR OWNER MERGE (the owner merges).
  - Final independent review of `5f51a5f` (MVP Autopilot, two read-only reviewers): privacy/tests/docs 0 BLOCKING, 0 IMPORTANT; financial truth 0 BLOCKING, 1 IMPORTANT (failing open): money coming in beside an expense or a purchase ("No, 6k not 5k. Customer paid 6k", "She paid 6k") was taken as that record's own payment. Fixed in `16eca0d` (RED `5d18840`, `gates-correction-direction.test.ts`): beside a record that pays money out only the merchant pays, at a head too; spending/paying/buying/settled/cleared/supplied/restocked are now read as record verbs. Two autopilot runs worked this PR in parallel on 2 Dec (their commits interleave; none was discarded). A delta review of `7441d0d` found 0 BLOCKING, 0 IMPORTANT (three fail-closed MINORs, deferred in the OD-79 row). CodeRabbit at `7441d0d` (Major, failing open): a refund to a named payee after a bare figure ("for 6000 refunded Ada 5000") is another record; only "used"/"returned" after a bare count describe an item (RED `7e62bbf`, fix `37b769a`). Codex P2s at `7441d0d` (held customer between head figures; passive own payment) fail closed and are deferred as MINOR in the OD-79 row. A delta review of `c21c913` found 0 BLOCKING, 0 IMPORTANT and one older fail-open MINOR, fixed anyway because it can drop a refund: money returned to a named payee after a bare figure ("for 6000 returned Ada 5000") is a record (RED `a976ae8`, fix `e289d48`). CodeRabbit at `72b6057` (three Minors, none failing open): "supplies" is no longer a record verb ("No, office supplies were 6k not 5k" is one correction; RED `75a1a8b`, fix `36c403c`); the customer-facet condition is now stated in the OD-79 row; the model-number case is deferred as MINOR there. A delta review of `72b6057` found 0 BLOCKING, 0 IMPORTANT. Status: PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING; the new head needs exact-head CI, Codex and CodeRabbit again.
  - 2 Dec 2026, about 14:40 UTC (MVP Autopilot): Codex at `9c01621` (three P2s, each failing open): a labelled receiver, an explicit customer change before an expense, and an amount written in words are each another record (RED `cc90933`, fix `b602481`, `gates-correction-subjects.test.ts`). An independent review of `a5eaadb` found 0 BLOCKING, 1 IMPORTANT (number words that are no amount were asked about; fixed in `472fcca`, RED `10c8eb3`) and fail-open MINORs deferred in the OD-79 row. Codex at `db2bc8a` (three P2s: a payer named with a digit, the held customer buying, quadratic whitespace in `PAYMENT_ONLY`) fixed in `437452d` (RED `ce7c3bb`). Codex at `d8295da` (four P2s: dash-labelled payer, numbered customer, settlement verbs, whitespace) fixed in `ac99904` (RED `5f004f0`); the whole gate now reads whitespace once. CI on `6cd8353` failed only the UI-copy guard (literal long dashes in a regex), fixed in `8a0615b`. Codex at `6cd8353` (three P2s: dash-labelled head, "Ada paid the rest", quadratic payer boundary) fixed in `ebdf1ea` (RED `ca94b95`). Codex at `74f4334` (two P2s: an explicitly separate record with no figure or no verb) fixed in `a9bd310` (RED `7906870`). Codex at `8ece022` (three P2s: settlement bookkeeping, relative payments the other way, quadratic repeated verbs) fixed in `3109c3d` (RED `d9a49df`); the gate now asks at once about any correction over 2,000 characters. The owner was notified (2 Dec 2026) that Codex finds new wording variants on almost every head and asked whether to merge on green and track further variants as follow-ups. Codex has now raised new wording variants on almost every head; see the OD-79 row. Status: PR OPEN, not merged, not deployed; the new head needs exact-head CI, Codex and CodeRabbit again. Codex at `dcde349` (two P2s: a share paid to someone else, "collected" as a purchase's own verb) fixed in `1ffa8ae` (RED `40db588`). An independent review of `990a2b1` found 0 BLOCKING, 1 IMPORTANT (a share paid "to him" or to a named payee), fixed in `5d5c94d` (RED `40457f3`); one MINOR deferred in the OD-79 row. Codex at `43365f6` (two P2s: another payer settling a share, a separate clause with no correcting phrase) fixed in `bd14d47` (RED `f5b68da`). Codex at `a2d59db` (two P2s: a share paid after the record's payment, a share received by someone else) fixed in `f44cb4a` (RED `bdfff1b`). Codex at `6761911` (two P2s: a payment after a share paid, a dash-labelled receiver) fixed in `ec4f98e` (RED `1c57398`). Codex at `ff81774` (four P2s: a dash-labelled payer of a share, the settling verbs "clear"/"clears"/"settle", a customer named in number words, a share beside a record with no payment) fixed in `dcc099e` (RED `722eeb9`). Codex at `ce02569` (P2: "Shop 3 received 50k not 40k" read as the sale's own payment) fixed in `0a9a3918` (RED `8092679`).
  - 2 Dec 2026, about 17:40 UTC (MVP Autopilot): GitHub registered no check suite and Codex no pickup for head `ad5fc3b` (pushed 17:07); the push events were not delivered. The OD-79 gate suites pass locally on `ad5fc3b` (11 files, 933 tests) and `@rekoda/core` typechecks. This handoff line is the next head, so exact-head CI runs on it; Codex was asked once more for it. No code changed.
  - 2 Dec 2026, about 18:40 UTC (MVP Autopilot): Codex at `8510f8e` (four P2s). Three failing open are fixed in `5bd186f` (RED `3c12151`): a share paid for its own purpose, a customer change after another record, a payment beside a waiting order. One failing closed (a purchase corrected by its description alone) is deferred as MINOR, consistent with the independent review of `1228206`. CI and Codex requested on the new head.
  - 2 Dec 2026, about 19:40 UTC (MVP Autopilot): exact-head CI on `7440a8c` failed only the aggregate "Integration (PostgreSQL)" job, which read the api 1/2 shard as still in progress although all four shards passed (an Actions API timing race); its failed jobs were re-run once. Codex at `7440a8c` (four P2s, each failing open) fixed in `4f7fac8` (RED `ac2e269`): a share paid "on" a purpose, a customer change joined by "and", a "different customer" as payer, and "one" as another record's quantity. The purchase-description thread stays open for the owner (MINOR, failing closed). CI and Codex requested on the new head.
  - 2 Dec 2026, about 20:10 UTC (MVP Autopilot): exact-head CI on `30952eb` all green. Codex at `30952eb` posted four more P2s (three failing open, one failing closed), fixed in `ca35d49` (RED `8d1b07f`). Each Codex round since 29 Nov has found new phrasings of the same heuristic; the loop is not converging, and the owner has been asked for a stopping rule (see the OD-79 row). CI and Codex requested on the new head.
  - 2 Dec 2026, about 20:50 UTC (MVP Autopilot): exact-head CI on `6b1e605` all green. Codex at `6b1e605` posted two P2s, both fixed in `5e20a7c` (RED `d6762fb`): a possessive share ("Ada has cleared her remaining balance", failing open) and a restated sale's own total ("Sorry, sold 3 caps at 50k, total 150k", failing closed). The purchase-description thread stays open for the owner (MINOR, failing closed). The owner's stopping rule for Codex wording variants is still unanswered. CI and Codex requested on the new head. Exact-head CI on `717f688` all green; Codex at `717f688` (two P2s, one a fail-open regression from `5e20a7c`: a joining word like "for" matched the held description) fixed in `2cd5a0d` (RED `d0be0fc`).
  - 2 Dec 2026, about 21:45 UTC (MVP Autopilot): Codex at `8fde975` (two P2s) fixed in `1edab01` (RED `3a068b3`, `gates-correction-bare-share.test.ts`): a bare share after a paying verb ("Ada paid balance", failing open: Ada's payment was dropped) is another record, and a settled figure by the held customer ("Bola settled 40k", failing closed) is the record's own payment. `@rekoda/core`: 4,977 tests pass locally. The purchase-description thread stays open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head.
  - 2 Dec 2026, about 22:30 UTC (MVP Autopilot): Codex at `1c93b10` (two P2s, both failing open) fixed in `ff10eee` (RED `376d158`, `gates-correction-bare-payee.test.ts`): a bare share paid to someone else ("Bola paid balance to Ada") now has its recipient checked, and the merchant settling or clearing a share beside a sale ("I settled the balance") is another record. `@rekoda/core`: 4,985 tests pass locally. The purchase-description thread stays open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head.
  - 2 Dec 2026, about 23:30 UTC (MVP Autopilot): exact-head CI on `d951051` all green. Codex at `d951051` (two P2s) fixed in `6863caa` (RED `9f45872`, `gates-correction-receipt-share.test.ts`): a bare share after a receiving verb ("I received balance from Ada" beside an expense, failing open) is another record, and the held customer settling a sale's corrected payment ("Bola settled 50k not 40k", failing closed) is one correction. `@rekoda/core`: 4,998 tests pass locally. Exact-head CI on `637ad46` all green; Codex at `637ad46` (one P2, failing open, caused by `6863caa`): a payment after a settled head was waved through; fixed in `a768956` (RED `cff28f6`). `@rekoda/core`: 5,001 tests pass locally. Exact-head CI on `f95dd93` all green; Codex at `f95dd93` (two P2s) fixed: a party after a corrected payment's correcting phrase ("I received 50k not 40k from Ada", failing open) in `35d98a1`, and a discount given on the sale ("I gave her 4k discount", failing closed) in `ec3e61d`. `@rekoda/core`: 5,017 tests pass locally. Exact-head CI on `4b63ca7` all green; Codex at `4b63ca7` (three P2s, two failing open) fixed in `320314a` (RED `ed75ad2`). `@rekoda/core`: 5,024 tests pass locally. This run alone fixed eight Codex P2s over four rounds, and each round finds new phrasings. The purchase-description thread stays open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head.
  - 3 Dec 2026, about 01:00 UTC (MVP Autopilot): Codex at `64db4bd` (four P2s). Two failing open are fixed in `0498d2e` (RED `5fae0f3`, `gates-correction-round-64db4bd.test.ts`): a debt cleared with a possessive or article ("Ada cleared her debt") is a share, and a purpose after a corrected payment's correcting phrase ("I paid 6k not 5k for diesel") is another record. Two failing closed (a held product name containing a verb, "order books"; a restated sale followed by "Change customer to Ada") are deferred as MINOR (a question is asked, nothing is booked); their threads stay open for the owner. `@rekoda/core`: 5,033 tests pass locally. The owner's stopping rule for Codex wording variants is still unanswered. CI and Codex requested on the new head.
  - 3 Dec 2026, about 02:00 UTC (MVP Autopilot): exact-head CI on `4ed1a27` all green. Codex at `4ed1a27` (three P2s, each failing open) fixed in `384718d` (RED `a1b2902`, `gates-correction-round-4ed1a27.test.ts`): a discount "gave" to someone other than the sale's customer ("I gave Ada 4k discount" beside Bola's sale) is another record; a purpose anywhere in a corrected payment's clause ("I paid 6k not 5k today for diesel") is another record; the held customer's payment beside a sale the text restates to another customer ("Sorry, sold 3 caps at 50k to Ada. Bola paid 40k cash") is another record. `@rekoda/core`: 5,046 tests pass locally. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head. Codex at `3ae789f` (two P2s, both failing open) fixed in `c7815d4` (RED `37babf5`, `gates-correction-round-3ae789f.test.ts`): a share paid or received by the held customer beside a sale restated to another customer ("Bola paid the balance") is another record, and a purpose or party after a comma that closes a corrected payment's phrase ("I paid 6k, not 5k, for diesel") is read. `@rekoda/core`: 5,055 tests pass locally. Codex at `ea4f159` (three P2s, all failing open) fixed in `a75b011` (RED `9ac738a`, `gates-correction-round-ea4f159.test.ts`): a party after a time in a corrected payment ("I received 50k not 40k today from Ada"), the held customer's share or payment before a sale the message restates to another customer later ("Sorry, Bola paid the balance. Sold 3 caps at 50k to Ada"), and a discount "gave" beside a record that cannot carry one (an expense or a purchase) are each another record. `@rekoda/core`: 5,066 tests pass locally; `@rekoda/api` unit 1,216 pass. The fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered.
  - 3 Dec 2026, about 03:30 UTC (MVP Autopilot): exact-head CI on `66d2a82` all green. Codex at `66d2a82` (one P2, failing open) fixed in `46067a0` (RED `787edbd`, `gates-correction-round-66d2a82.test.ts`): a discount to the held customer beside a sale restated to another customer is another record. `@rekoda/core`: 5,072 tests pass locally; api `src/ai` 309 pass. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head.
  - 3 Dec 2026, about 04:10 UTC (MVP Autopilot): exact-head CI on `882e69e` all green. Codex at `882e69e` (two P2s, both failing open) fixed in `0b77d0f` (RED `9fe9a16`): a restated customer across a correcting phrase, and an opening share with no figure counted as a record. `@rekoda/core`: 5,084 tests pass locally; api `src/ai` 309 pass. CI and Codex requested on the new head.
  - 3 Dec 2026, about 04:50 UTC (MVP Autopilot): exact-head CI on `9e8baf0` all green. Codex at `9e8baf0` (four P2s) fixed in `2bd30cc` (RED `4cd4e83`). `@rekoda/core`: 5,093 tests pass locally; api `src/ai` 309 pass. Three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered. CI and Codex requested on the new head.
  - 3 Dec 2026, about 05:30 UTC (MVP Autopilot): exact-head CI on `6e33f44` all green. Codex at `6e33f44` (two P2s, failing open) fixed in `edba272` (RED `cbe20d5`). `@rekoda/core`: 5,100 tests pass locally; api `src/ai` 309 pass. CI and Codex requested on the new head.
  - 3 Dec 2026, about 06:10 UTC (MVP Autopilot): exact-head CI on `27da2d1` all green. Codex at `27da2d1` (one P2, failing open, caused by `edba272`) fixed in `01dad55` (RED `993437f`). This run fixed five Codex rounds (`66d2a82`, `882e69e`, `9e8baf0`, `6e33f44`, `27da2d1`; 10 findings) and each round found new phrasings; the owner's stopping rule is still unanswered and the owner merges. `@rekoda/core`: 5,106 tests pass locally; api `src/ai` 309 pass. CI and Codex requested on the new head.
  - 3 Dec 2026, about 05:45 UTC (MVP Autopilot): exact-head CI on `304aa52` all green. Codex at `304aa52` (one P2, failing open: "Bola has fully paid Ada" dropped Ada's payment because the adverb came before the verb) fixed in `681769f` (RED `cf3f053`, `gates-correction-round-304aa52.test.ts`). `@rekoda/core`: 5,116 tests pass locally; api `src/ai` 309 pass. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 07:00 UTC (MVP Autopilot): Codex at `bc7d768` (three P2s, each failing open) fixed in `4b6c48b` (RED `3a23527`, `gates-correction-round-bc7d768.test.ts`): a full payment to a recipient of three to five words ("Bola paid Ada Ige Okafor fully"), a payment whose amount has a thousands separator before a discount clause ("Bola paid 40,000 for diesel and I gave her 4k discount"), and a sale restated to a customer named straight after its verb ("sold Ada 3 caps", "invoiced Ada for 3 caps") are each another record. Side effect, failing closed and consistent with "40k and I gave her 4k discount": "40,000 and I gave her 4k discount" is now asked about (the comma and full-stop forms stay one correction, pinned). `@rekoda/core`: 5,128 tests pass locally. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 08:00 UTC (MVP Autopilot): exact-head CI on `3e1a2a2` all green. Codex at `3e1a2a2` (two P2s, both failing open) fixed in `16b137d` (RED `f5a7e9d`, `gates-correction-round-3e1a2a2.test.ts`): a purpose after a comma-separated time word ("I paid 6k not 5k today, for diesel") and a relative payment worded with "paying" ("Ada finished paying the balance") are each another record; the same time-word comma no longer hides a party ("I received 50k not 40k today, from Ada"). `@rekoda/core`: 5,138 tests pass locally; api `src/channels` and `src/jobs` integration on local PostgreSQL 16: 81 files, 1,436 tests pass. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 08:30 UTC (MVP Autopilot): exact-head CI on `0a81daa` all green. Codex at `0a81daa` (one P2, failing open: "Bola paid the balance into Ada's account" was taken as the sale's own payment) fixed in `bce23f9` (RED `988ce3a`, `gates-correction-round-0a81daa.test.ts`): "into" is read as a recipient like "to" in the share, full-payment and corrected-payment checks; "into my account" stays the merchant's (and "fully paid into our account", which was asked about, is now one correction). `@rekoda/core`: 5,144 tests pass locally; api `src/channels` and `src/jobs` integration: 1,436 pass. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 08:50 UTC (MVP Autopilot): exact-head CI on `dbbe2ad` all green. Codex at `dbbe2ad` (three P2s) fixed: a purpose after a comma-separated payment method ("I paid 6k not 5k by cash, for diesel") and a receipt worded with a gerund ("I finished receiving the balance from Ada") are each another record (both failing open; RED `9536cde`, fix `b0de793`); a corrected head collecting the held goods no longer uses up a purchase's one payment ("No, collected 10 ankara for 60k not 50k. I paid 50k not 40k", failing closed; RED `4add398`, fix `190ce38`). `gates-correction-round-dbbe2ad.test.ts`. `@rekoda/core`: 5,157 tests pass locally; api `src/ai` 309 pass; integration suites left to CI. The three earlier fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 09:45 UTC (MVP Autopilot): exact-head CI on `e15278d` all green. Codex at `e15278d` (two P2s, both failing open) fixed in `997223a` (RED `6c11ce5`, `gates-correction-round-e15278d.test.ts`): a settlement worded with a gerund ("Ada finished settling the balance") and a purpose after a bare payment method's comma ("I paid 6k not 5k cash, for diesel") are each another record. `@rekoda/core`: 5,166 tests pass locally; api `src/ai` unit tests pass; integration suites left to CI. The three fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 10:30 UTC (MVP Autopilot): exact-head CI on `7046dfc` all green. Codex at `7046dfc` (four P2s) fixed in `29ac236` (RED `a7d74db`, `gates-correction-round-7046dfc.test.ts`): two failing open ("Ada paid the full balance" beside an expense; "Bola paid 50k not 40k to her" beside Bola's sale) are now another record; two failing closed ("Bola paid 40k and I gave her 4k discount"; "I settled 6k not 5k" beside an expense or purchase) are now one correction, which also reverses the bc7d768 side effect for "40,000 and I gave her 4k discount". `@rekoda/core`: 5,188 tests pass locally; api `src/ai` 309 pass. The three older fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 11:10 UTC (MVP Autopilot): exact-head CI on `69253bc` all green. Codex at `69253bc` (three P2s) fixed in `f516e58` (RED `55e2ac3`, `gates-correction-round-69253bc.test.ts`): "She paid her full balance" after a customer correction (failing closed, caused by `29ac236`) and "No, the purchase was 60k not 50k" (failing closed) are one correction; "Bola ordered a cap" beside a stock removal (failing open) is another record. `@rekoda/core`: 5,199 tests pass locally; api `src/ai` 309 pass. The three older fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 11:40 UTC (MVP Autopilot): exact-head CI on `2702c24` all green. Codex at `2702c24` (four P2s, two failing open, two failing closed) fixed in `aafac44` (RED `0caa522`, `gates-correction-round-2702c24.test.ts`). This run fixed three Codex rounds (`7046dfc`, `69253bc`, `2702c24`; 11 findings); each round found new phrasings and one finding came from this run's own fix, so the loop is still not converging. `@rekoda/core`: 5,211 tests pass locally; api `src/ai` 309 pass. The three older fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 12:00 UTC (MVP Autopilot): exact-head CI on `4584dfe` all green. Codex at `4584dfe` (six P2s). The three failing open are fixed in `cfb7ba9` (RED `c172ed4`, `gates-correction-round-4584dfe.test.ts`): a number word outside the held product's name ("Ordered seven caps for Ada" beside a held "Seven Up"), a payer labelled with a comma ("Ada, paid 40k cash") and a sale counted with "half" ("Sold half a bag of rice to Ada") are each another record. The three failing closed (a goods gerund as the purchase's own head, "I was buying 12 ankara"; the expense's own description before "in full"; "yesterday" before a payment's correcting phrase) are deferred as MINOR: a question is asked, nothing is booked. `@rekoda/core`: 5,219 tests pass locally. The stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 13:45 UTC (MVP Autopilot): exact-head CI on `995cc9c` all green. Codex at `995cc9c` (one P2, failing open: a comma-labelled receiver of a relative receipt, "Bola, received the balance", let that receipt be dropped) fixed in `e021523` (RED `a688760`, `gates-correction-round-995cc9c.test.ts`). `@rekoda/core`: 5,235 tests pass locally. Six fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 15:30 UTC (MVP Autopilot): exact-head CI on `bca8aaa` all green. Codex at `bca8aaa` (three P2s, all failing open) fixed in `ceec6e6` (RED `4daa77e`, `gates-correction-round-bca8aaa.test.ts`): a numeric receipt by a comma-labelled pronoun, a number word beside a different held item's word (held names now matched whole), and a demonstrative introducing a different bill ("for this month's electricity") are each another record. `@rekoda/core`: 5,259 tests pass locally; api `src/ai` 309 pass. The three fail-closed MINOR threads stay open for the owner; the stopping rule for Codex wording variants is still unanswered and the owner merges. CI and Codex requested on the new head. Exact-head CI on `574c81d` all green; Codex at `574c81d` (one P2, failing open: "Paid 50k not 40k to Bola" beside Bola's sale) fixed in `5cba680` (RED `5b12b83`); `@rekoda/core` 5,264 pass. CI and Codex requested again.
  - 3 Dec 2026, about 14:30 UTC (MVP Autopilot): exact-head CI on `85c85ca` all green. Codex at `85c85ca` (two P2s) fixed in `c522020` (RED `fc8a28e`, `gates-correction-round-85c85ca.test.ts`): a comma-labelled pronoun receiver ("She, received the balance", failing open) is another record; "I finished receiving 40k cash" (failing closed) is the merchant's own receipt. `@rekoda/core`: 5,244 tests pass locally. The three fail-closed MINOR threads stay open for the owner; the stopping rule for Codex wording variants is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 13:00 UTC (MVP Autopilot): exact-head CI on `ba23d11` all green. Codex at `ba23d11` (two P2s, both failing open: a comma-labelled payer of a relative payment, "Ada, paid the balance", and a comma-labelled receiver, "Ada, received 40k cash", each let Ada's payment be dropped) fixed in `ba051c7` (RED `e6be75f`, `gates-correction-round-ba23d11.test.ts`). `@rekoda/core`: 5,228 tests pass locally. Six fail-closed MINOR threads stay open for the owner; the stopping rule is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 16:50 UTC (MVP Autopilot): exact-head CI on `b9003e0` all green. Codex at `b9003e0` (four P2s). Three failing open fixed in `5150b70` (RED `8c10872`, `gates-correction-round-b9003e0.test.ts`): a comma-labelled receiver on a corrected head, "a" as a stock movement's quantity, and a refund of "the balance" are each another record. One failing closed (a leading numeric payment before a restated sale) deferred as MINOR. `@rekoda/core`: 5,272 tests pass locally; api `src/ai` 309 pass. The fail-closed MINOR threads stay open for the owner; the stopping rule for Codex wording variants is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 17:35 UTC (MVP Autopilot): exact-head CI on `07ee47d` all green. Codex at `07ee47d` (one P2, failing open: "Took a cap from stock" beside Bola's sale was not counted, so the stock removal was dropped) fixed in `3fc0abc` (RED `a6eceed`, `gates-correction-round-07ee47d.test.ts`): "a"/"an" after the take/took and use/used stock verbs counts as one, as after remove/add ("took a while" and the like stay no record). `@rekoda/core`: 5,280 tests pass locally; api `src/ai` 309 pass. The fail-closed MINOR threads stay open for the owner; the stopping rule for Codex wording variants is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 17:45 UTC (MVP Autopilot): Codex at `5fba889` (two P2s). One failing open fixed in `dbb61bf` (RED `1e27c31`, `gates-correction-round-5fba889.test.ts`): a payer labelled with a comma on a corrected payment head ("Ada, paid 50k not 40k" beside Bola's sale) is resolved as without the comma; "yes", "yeah" and "well" are read as connectors. One failing closed ("No, it was Ada not Bola. Ada paid 40k cash": the corrected customer named as payer is asked about) deferred as MINOR. `@rekoda/core`: 5,288 tests pass locally; api `src/ai` 309 pass. The fail-closed MINOR threads stay open for the owner; the stopping rule for Codex wording variants is still unanswered and the owner merges. CI and Codex requested on the new head.
  - 3 Dec 2026, about 18:10 UTC (owner instruction: address every comment on #449 and make it merge-ready): all nine open Codex threads at `9ffd652` fixed in `676c5ef` (RED `169e4f1`, `gates-correction-open-threads.test.ts`), including the eight fail-closed MINORs held for the owner. Failing open: a comma-labelled "I" paying beside a sale ("I, paid 50k not 40k") is the merchant paying out. Now one correction: a purchase's own description in a head before the first correcting phrase; a restated sale completed by "Change customer to Ada"; held product names holding a verb ("order books", "transfer paper", "return labels"); "buying"/"spending"; the expense's own description before a share; a time word before a payment's correcting phrase; the held customer's opening numeric payment before a restated sale; the corrected customer paying ("it was Ada not Bola. Ada paid 40k cash"). An independent review of `676c5ef` found 0 BLOCKING, 1 IMPORTANT (failing open: a verbless other record whose figure is the corrected one, "No, bought ankara for 60k not 50k. Lace 60k"; the same gap existed before for counted purchases and for a bare correction), fixed in `1bfa2d4` (RED `962d026`), and two MINORs that the earlier figure guards already catch in production (a time word on a second correcting phrase whose replaced figure the draft does not hold; an ambiguous fused product name with a figure of its own). A delta review of `1bfa2d4` found 0 BLOCKING: the verbless check missed common shapes ("Lace 60k cash", "Lace: 60k", "10 lace for 60k") and over-asked on the draft's own customer, filler, figure names, balance words and a qualifier on the held item ("Bola 50k", "Abeg 60k", "Grand total 60k", "Ankara fabric 60k"); both fixed in `c763a51` (RED `59fc0c4`). Still a known limit, as before this PR: a verbless record placed before the correcting phrase, written amount-first, or of five or more words. A final review of `c763a51` found 1 BLOCKING (failing open, introduced by `c763a51`): a joining word of the draft's names ("for", "of", "the") or part of its customer's name made another verbless record the draft's own ("No, 6k not 5k. Transport for 6k" beside "fuel for generator"; "Mama Tunde 60k" beside Mama Ngozi's sale). Fixed in `9feb7ee` (RED `559e452`): only a content word or the customer's whole name counts. MINOR kept: "Ankara lace 60k" beside an ankara purchase reads as the held item (ambiguous). Regex timing on 4,096-character inputs: under 2 ms. A review of `9feb7ee` found 0 BLOCKING and 1 IMPORTANT (failing open, older than `9feb7ee`): the customer's whole name in a verbless clause made another item the draft's own ("Bola wig 60k" beside Bola's caps). Fixed in `ca67800` (RED `031026a`): the name is set aside first, and a held name made of place words ("Shelf 60k", "Stock 4") is the draft's own again. MINOR kept (failing open, rare, a figure the other guards also miss): a clause that shares one content word with the draft ("Generator repair 6k" beside "fuel for generator") reads as the draft's own. A review of `ca67800` found 0 BLOCKING, 0 new fail-open and 1 IMPORTANT over-asking ("Bola's 60k", "Mr Bola 60k" were asked about), fixed in `6a910c7` (RED `b9d6207`): a customer's title or possessive is no other item. Codex at `92811e4` (three P2s, all failing closed) fixed in `addd79a` (RED `dff1fe1`, `gates-correction-round-92811e4.test.ts`): a corrected customer of two words paying ("it was Ada Ige not Bola. Ada Ige paid 40k cash"), a time word after the sale's own unchanged payment ("She paid 40k yesterday"), and "restock" as a stock addition's own verb. `@rekoda/core`: 5,353 tests pass locally; api `src/ai` 309 pass. No thread is held for the owner any more; the owner merges.
  - 3 Dec 2026, about 19:30 UTC (MVP Autopilot, under the owner's 3 Dec instruction to address every comment on #449): CodeRabbit at `92811e4` (eight threads) and Codex at `15e569d` (three P2s) fixed in `cd5c906` (RED `b54b636`, `gates-correction-round-15e569d.test.ts`). Failing open, now asked about: a payment to "my business partner"; the customer the message corrects away from paying afterwards ("it was Ada not Bola. Bola paid 40k cash"); a verbless clause naming another item before "for" ("Diesel for generator 6k" beside "fuel for generator"); a verbless record after a correction with no correcting phrase ("No, fuel was 6k. Diesel 6k cash"); a quantity after a recipient ("Sold Ada one cap"). Failing closed, now one correction: the record's own total after its transfer; "I gave her 4,000 discount"; "customer is Ada Ige. Ada Ige paid 40k cash"; "I, received 40k cash". Test-only: the timing cases now run below the 2,000-character limit and assert their classification; paid-sale fixtures use `reportedPayment`. An independent review of `cd5c906` found 0 BLOCKING and 2 IMPORTANT, both fail-open regressions from `cd5c906`: a trailing total was set aside whatever its figure ("by transfer. Total 9k"), and a figure clause after a comma-written discount ("4,000 discount, 2,000 transport") was waved through. Both fixed in `3ddaa41` (RED `dffd84a`): a total is set aside only when it repeats a figure already stated, and any figure later in the discount's sentence is asked about. A delta review of `3ddaa41` found 0 BLOCKING, 0 IMPORTANT and no new fail-open. MINORs kept, all asking more than needed: `TO_MERCHANT` asks about "to me directly", "to my account number", "to my business opay"; "Bola paid nothing" after a customer correction; "customer is Ada Ige. Ada paid 40k"; "Total 6.000" written with a dot; a payment after a discount in the same sentence. MINOR kept, failing open and older than this round: a verbless figure in a new sentence after a discount ("I gave her 4k discount. 2k transport"). `@rekoda/core`: 5,394 tests pass locally; api `src/ai` 309 pass. Threads answered and resolved. CI on `43ee09f` failed only one timing test: below the limit, the clock now included the first call compiling every pattern (141 ms on the runner; the gate itself takes about 2 ms on 1,900 spaces); the four linear-time tests now warm the gate first (`174f3f9`). Codex at `174f3f9` (three P2s) fixed in `6f5766d` (RED `bff69fb`): failing open, caused by `cd5c906`: "customer is Bola Ige" beside Bola Ade compared first names only, so "Bola Ade paid 40k cash" was waved through; the whole corrected name is now compared. Failing closed: a time after a corrected goods head ("sold 4 caps yesterday, not 3") and a colon- or dash-labelled "I"/"we" receiving on a corrected head ("I: received 50k not 40k") are one correction. `@rekoda/core`: 5,401 tests pass locally. Threads answered and resolved. CI on `89347bd` failed the same timing test at 103.6 ms: its sale draft reached patterns the expense warm-up had not; the four linear-time tests now time a warm second run of their own inputs (`49d4b58`). Codex at `89347bd` (two P2s, failing open) fixed in the commit after RED `70e9bc3`: a previous customer of three words after "not" ("it was Ada not Bola Ade Ige. Bola Ade Ige paid 40k cash") and a recipient of three words before the goods ("Sold Ada Mary Ige a cap") are each another record; the corrected customer paying beside a three-word previous one is one correction. `@rekoda/core`: 5,404 tests pass locally. Threads answered and resolved. Exact-head CI on `3c6a6a6` all green. Codex at `3c6a6a6` (three P2s) fixed in `04e35b6` (RED `fee5bfd`): failing open, "Purchase a bag of rice" and "Supplied a cap to Ada" now count their goods, and a receipt from the customer the message corrects away from ("it was Ada not Bola. I received the balance from Bola") is another record; failing closed, the held customer named as a receipt's source ("I received 40k from Bola") is the sale's own payment. `@rekoda/core`: 5,411 tests pass locally. Threads answered and resolved. CI on `44d3808` failed the linear-time test again (170 ms on a warm run): a real quadratic, not noise. The customer-name readers ran before whitespace was collapsed, and under V8's regexp interpreter the cost grew fourfold per doubling (1,900 spaces: 32.7 ms). Whitespace is now read once before every reader (1.2 ms interpreted); the existing test is the regression. Codex at `44d3808` (two P2s) fixed in `c056aea` (RED `78a31af`): "Supply a cap to Ada" (failing open; "supply" and "supplying" are record verbs, "supplies" stays a noun) is another record; "I received 40k from Bola yesterday" or "via transfer" (failing closed) is the sale's own receipt, and "from Ada via transfer" is still another record. `@rekoda/core`: 5,417 tests pass locally. Threads answered and resolved. CI on `b5ee0fd` timed out at 20 minutes in the staging-deploy script tests after the core tests passed (runner time, not this change); its failed job was re-run once and is superseded by the next head. Codex at `b5ee0fd` (three P2s, all failing closed) fixed in `ec2bc6a` (RED `84c479a`): the own payment "to me" or "into my account", a denied payment ("Bola hasn't paid 50k yet") and a three-word customer's discount are one correction. An independent review of `3ddaa41..ec2bc6a` found 1 BLOCKING (failing open, from `ec2bc6a`): the merchant's destination was accepted beside an expense or a purchase ("I paid 6k into my bank" beside fuel). Fixed in `33ec2af` (RED `d4b07a8`): the destination counts only beside a record whose payment comes in. Everything else in that delta probed safe; MINORs kept: an ungrammatical "from Bola transfer Ada", and `fromReplaced` scans once per replaced name (about 4 ms at the 2,000-character cap). `@rekoda/core`: 5,429 tests pass locally. Threads answered and resolved. Exact-head CI on `c311a6d` all green. Codex at `c311a6d` (three P2s, all failing open) fixed in `5d8e522` (RED `48bd707`): "Collected a bag of rice from Musa" counts its goods; a discount given to the customer the message corrects away from ("it was Ada not Bola. I gave Bola 4k discount") is another record; a corrected receipt "from my wallet" is money from the merchant, another record ("into my account" stays the sale's own). `@rekoda/core`: 5,434 tests pass locally. Threads answered and resolved. Exact-head CI on `7bdfd2d` all green. Codex at `7bdfd2d` (three P2s, all failing closed): fixed in `2c6342c` (RED `a869a9d`). An independent review of `2c6342c` found 1 BLOCKING and 1 IMPORTANT, both failing open: reading written amounts at their value and blanking held names before additive words each exposed an OLDER gap, which the digit forms already fail open on at `7bdfd2d`: a verbless record after a restated correction head ("No, sold 3 caps at 50k not 40k. 2 caps for Ada", "3 hats for Ada", "50k on diesel"). In `2a83fc4` (RED `0ba0228`): that gap is closed for a count of goods "for"/"to" someone other than the draft's customer or of goods the draft does not hold, and for an amount "on"/"for" something the draft does not name (`countedOtherRecord`); the written-amount and additive-word changes are reverted, so "sold three caps at 50k not 40k" and "3 plus size shirts" stay asked about (deferred MINOR, failing closed; their threads stay open for the owner). Kept: a numbered held customer as a receipt's source ("from Shop 3"). Still open, failing open and older than this round (reviewer list): an item-first or name-first verbless record ("Hats 2 for Ada 10k", "Ada 3 caps"), and a restated record followed by a verbless repeat ("Sorry, sold 3 caps at 5k. Transport 5k", "Sorry, 3 caps at 40k. 3 caps at 40k for Ada"). `@rekoda/core`: 5,453 tests pass locally; api `src/ai` 309 pass. Two fail-closed threads held for the owner. Exact-head CI on `f19205c` all green. Codex at `f19205c` (three P2s, all failing closed: a hyphenated or apostrophised corrected name, "I was paying 6k not 5k" beside an expense, the sale's own payment after a discount clause in the same sentence) deferred as MINOR; five fail-closed threads are now open for the owner. No fail-open finding is open. The owner merges; the stopping rule for Codex wording variants is still unanswered.
  - 3 Dec 2026, about 22:00 UTC (MVP Autopilot): five fail-closed Codex threads (three at `f19205c`, two at `c5f075f`) fixed in `dd996f0` (RED `0f89ea8`, `gates-correction-round-c5f075f.test.ts`): a progressive payment verb, a weekday on the payment, the sale's own delivery fee, a hyphenated or apostrophised corrected name, the sale's own payment after a discount clause. Fail-open neighbours pinned beside each. An independent review of `71f7c7b` found 3 IMPORTANT fail-open regressions from `dd996f0`: a denied payment read as no record let another party's, another kind's or an amount-first record after it through ("No, I didn't pay 5k. I paid 6k. 3k diesel", "No, she didn't pay 40k. Ada paid 40k"), and two delivery clauses were each set aside ("Delivery 5k, shipping 3k"). Fixed in `1e9100a` (RED `a4707e9`): the denied-payment change is reverted (that Codex thread stays open, failing closed) and only one delivery clause is the sale's own fee. Three threads stay open for the owner, failing closed (written amounts, additive words in a held name, a denied payment then its correction; see the OD-79 row). `@rekoda/core`: 5,491 tests pass locally. CI and Codex requested on the new head; the owner's stopping rule for Codex wording variants is still unanswered.
  - 3 Dec 2026, about 22:30 UTC (MVP Autopilot): exact-head CI on `a372066` all green. Codex at `a372066` (four P2s, each failing open) fixed in `c17da67` (RED `e62e7fe`, `gates-correction-round-a372066.test.ts`): a hyphenated or apostrophised corrected name beside the replaced customer paying ("customer is Bola-Marie. Bola Ade paid 40k"), a progressive transfer to someone else ("I was transferring 6k to Musa"), an amount-first item ("6k diesel") and a share given or lent ("Gave Musa the balance") are now another record and asked about; the single corrections beside each are pinned. `@rekoda/core`: 5,512 tests pass locally; api `src/ai` 309 pass. The three fail-closed MINOR threads stay open for the owner; the owner's stopping rule for Codex wording variants is still unanswered, and the owner merges (OWN-99). CI and Codex requested on the new head.
  - 3 Dec 2026, about 23:55 UTC (MVP Autopilot): exact-head CI on `7c1e6f0` all green. Codex at `7c1e6f0` (two P2s, both failing open) fixed in `c5d2e29` (RED `297880b`, `gates-correction-round-7c1e6f0.test.ts`): a verbless record after a correction that restates its own record ("No, sold 4 caps at 40k to Bola. Diesel 40k") is now checked, one delivery clause still being the restated sale's own field; and a qualifier the held goods share ("Red shoes 40k" beside held red caps) no longer makes other goods the draft's, only the held name's goods word does ("Ankara fabric 40k" beside ankara stays one correction). Both changes only widen what is asked about. `@rekoda/core`: 5,527 tests pass locally. The three fail-closed MINOR threads stay open for the owner; the owner's stopping rule for Codex wording variants is still unanswered, and the owner merges (OWN-99). CI and Codex requested on the new head.
  - 4 Dec 2026, about 00:10 UTC (MVP Autopilot): exact-head CI on `6e5b8b1` all green. Codex at `6e5b8b1` (four P2s) fixed in `62fa436` (RED `3ce2c52`, `gates-correction-round-6e5b8b1.test.ts`), each failing open: an amount-first item sharing a held qualifier ("40k red shoes" beside red caps), a verbless record in a clause before the first correcting phrase ("No, diesel 40k. Bola bought 4 caps not 3"), a progressive outgoing share ("I am refunding/giving/lending Musa the balance"), and a restated sale's customer read without its digits ("to Shop3. Shop paid 40k" beside Shop). Deferred MINOR, failing closed, held for the owner: a restated customer whose name has a digit ("to Shop 3. Shop 3 paid 40k") is still asked about, because the figure readers take the digit as a figure. `@rekoda/core`: 5,542 tests pass locally; api `src/ai` unit tests that load locally (261) pass. Each Codex round still finds new phrasings; the owner's stopping rule is unanswered, and the owner merges (OWN-99). CI and Codex requested on the new head.
  - 4 Dec 2026, about 00:30 UTC (MVP Autopilot): exact-head CI on `a5aff5e` FAILED one test, a real regression from `62fa436`: `meta-correction-customer.integration.test.ts` › "No, 4 for Ada, not 3" was asked about, because the new check of clauses before the first correcting phrase read "4 for Ada" (the clause the trailing "not 3" corrects) as an amount spent on Ada. Fixed in `6d6ed44` (RED `69a9375`): a phrase opened by "not" right after a comma keeps the clause before that comma as the correction's own; a verbless record in an earlier clause is still asked about. `@rekoda/core`: 5,545 tests pass locally (the api integration suite needs Postgres, not available here; CI runs it). Codex at `a5aff5e` posted five more P2s (name-only corrections, conjunctions, relative time in payer names, decimal amounts in restated sales, remaining verb inflections): NOT yet triaged; the next run handles them. Codex is not re-requested until they are fixed. The owner's stopping rule for Codex wording variants is still unanswered, and the owner merges (OWN-99).
  - 4 Dec 2026 (MVP Autopilot): exact-head CI on `9adb29c` all green. The five Codex P2s at `a5aff5e` and two at `9adb29c` are triaged and fixed in `f1aea85` (RED `5e8bb73`, `gates-correction-round-a5aff5e.test.ts`): six failing open (a verbless record after a name-only correction or an "and"-joined clause, a decimal restated price, missing verb inflections, held goods for another recipient, a "by transfer" suffix) and one failing closed (a relative time after a payment source). `@rekoda/core`: 5,564 tests pass locally; typecheck, lint, Prettier, test-layout and UI-copy guards pass. The api integration suites need Postgres and run in CI. The owner's stopping rule for Codex wording variants is still unanswered; the owner merges (OWN-99). CI and Codex requested on the new head.
  - Details: the OD-79 row of `REKODA_LAUNCH_READINESS.md`. The owner merges.

## OD-79 PR, 29 Nov 2026 (history)

- **main:** `3bb138f` (#447, issue #439, merged by the owner 28 Nov 2026 23:19 UTC; not deployed, OWN-104(2) hold; STAGING ACCEPTANCE PENDING).
- **Active PR:** OD-79 (a correction that also states another record is asked about, OWN-102(2)), branch `angelo/magical-bell-lo667y`, base `3bb138f`. CODE COMPLETE, PR OPEN, not merged, not deployed. No migration. Details and evidence: the OD-79 row of `REKODA_LAUNCH_READINESS.md`.
- **29 Nov 2026 autopilot run:** the Codex P2 finding (two fields of one sale corrected together, "No, price 60k not 50k, she paid 50k not 40k") is fixed in `4c67040` (RED `38e45a3`, `fd8f418`). A read-only independent review at `f7445d1` found 0 BLOCKING; two of its IMPORTANT findings are fixed in `8c99ad9` (RED `fbf20bf`): a purpose written with "on" or "to", and a record earlier in the correction's own sentence. A third IMPORTANT is a known limit reported to the owner: a second record with no listed verb ("No, 6k not 5k. Diesel 6k"). The OD-79 readiness row has the details.
- **Two sessions on one PR (29 Nov 2026, about 01:50 UTC):** two autopilot sessions fixed the same review round at once. The second merged the first's commits (`fbf20bf`..`ac271a9`) instead of overwriting them, kept its stricter rule for a correction's head, and added: more record verbs (got, used, refunded, lent, borrowed, returned), "received" and "collected" as the sale's own payment (Codex at `f7445d1`), the bare-payment rule after a correction (so "No, price 50k not 40k, she paid 50k" stays one correction, as OD-76 reads it), and a named payee or payer as another record. Before pushing, check that no other session is running this routine.
- **29 Nov 2026 autopilot run (about 02:50 to 03:40 UTC):** Codex's two held MINOR findings at `a4fe7a4` ("she paid 50k by transfer", "she paid 50k cash, balance 100k") are fixed in `03fa92c` (RED `d5d2b88`), and both threads are resolved. A read-only independent review of `a4fe7a4..d1734bc` found 1 IMPORTANT (a method word with no record verb before it, "No, 4 not 3, by transfer 20k to Ada", had stopped counting as a record) and 1 MINOR (a payment after a stated balance). Both are fixed in `51b9f56` (RED `b194bb8`). One thread stays open for the owner by design: "No, sold 3 caps at 50k not 40k" is asked about once (fail closed). After that: exact-head CI and Codex on the final head, then the owner's merge.
- **29 Nov 2026 autopilot run (about 03:37 UTC):** Codex's P2 at `3b30f3a` ("she paid 50k for the order" counted the noun "order" as a second record; fail closed, asked once) is fixed in `6558ed6` (RED `276f392`), thread resolved. A real order ("Ada ordered 2 bags at 10k") and a record after "for the order" stay pinned as another record. A read-only independent review of `3b30f3a..a8932dc` found 0 BLOCKING / 0 IMPORTANT and 2 MINOR, both fixed: figures straight after "for the order" ("waiting for the order 5 caps at 50k") count as a record again (RED `ce85d6c`, fix `60ac4c1`; CI green on `60ac4c1`), and the stale "I paid 50k" comment on `correctionCarriesAnotherRecord` now matches the tests. Codex at `60ac4c1`: a balance after "for the order" failed closed; fixed in `6724386` (RED `8619781`), thread resolved. The one open thread remains the owner's ("No, sold 3 caps at 50k not 40k", fail closed).
- **29 Nov 2026 autopilot run (about 04:00 to 04:35 UTC):** Codex at `6724386` raised two fail-closed P2s ("she has paid 50k cash"; "not fully paid, balance 50k"), fixed in `154f570` (RED `ded845b`), threads resolved. A transient Deployment (Docker) failure at `e77514e` passed on the next head. **At `154f570`: all 10 CI checks green (run 46224047005), Codex completed with no findings, and a final read-only independent review of `60ac4c1..154f570` found 0 BLOCKING / 0 IMPORTANT.** Its MINORs are deferred because each sits inside the known no-verb limit already reported to the owner: "not paid yet, 2 bags at 10k to Ada" now relies on the same no-verb detection as the message without "not paid yet" (false before and after); "Ada and Bola have paid 50k" reads only the last name, as before; "No, 4 not 3. has paid 50k" asks once. The only open thread is the owner's ("No, sold 3 caps at 50k not 40k", fail closed). **Status: READY FOR OWNER MERGE** once CI is green on this docs-only head.
- **Merge authority:** the owner merges (OWN-99 to OWN-107; the 19 Nov freeze suspended OWN-26 and no later ruling restores it). The autopilot opens and drives the PR to READY FOR OWNER MERGE only.
- **Queue after OD-79:** G-59 is already MERGED (#274, 20 Oct 2026), so the routine prompt's G-59 step is done. Next: #438 and OD-59 stay owner-sequenced; OD-80 is an OPEN OWNER DECISION (recommendation A); then the playbook queue (subscription lifecycle certification, G-96, G-98, G-92(5), G-87, G-99, G-53), each re-verified against main first.

## PR #448 OD-81 fix, 1 Dec 2026 (history; merged as `d9e87dc`)

- **main:** `3bb138f` (unchanged). **Active PR:** #448 (issue #438), branch `angelo/magical-bell-nsp27i`. On the owner's instruction (1 Dec 2026: fix the open comment and make the PR approval-ready), OD-81 is fixed rather than accepted: RED `2d0ae05`, fix `6b10197`. An unattributed `failed` receipt takes a wamid-keyed lock that the second DELETE MY DATA also takes, and the erasure's delivery evidence reads that receipt through the app role's existing unattributed-ingress policy (0130), so no new cross-tenant read. No migration. Details: the OD-81 row of `REKODA_LAUNCH_READINESS.md`. CODE COMPLETE, PR OPEN, not merged, not deployed; WhatsApp erasure stays off until the owner sets `WHATSAPP_DATA_ERASURE_ENABLED=1`.
- **Still open elsewhere:** #449 (OD-79), READY FOR OWNER MERGE with one thread held for the owner; OD-80 (recommendation A); draft #435 (G-13) held by the owner.

## PR #448 (issue #438), 28 Nov 2026 (history)

- **main:** `3bb138f` (#447, issue #439, merged by the owner 28 Nov 2026 23:19 UTC; not deployed, STAGING ACCEPTANCE PENDING; OD-80 still OPEN, recommendation A). Before it `061d4d1` (#445, OD-57).
- **Active PR:** #448 for issue #438 (OD-68 race fix, OD-71 flag, the undelivered-prompt refusal), branch `angelo/magical-bell-nsp27i`, base `3bb138f`. CODE COMPLETE, PR OPEN, not merged, not deployed. No migration. Details: the OD-68 and OD-71 rows of `REKODA_LAUNCH_READINESS.md`.
- **Deployment hold (OWN-104(2)):** still in force until this PR is merged, reviewed and deployed; WhatsApp erasure then stays off until the owner sets `WHATSAPP_DATA_ERASURE_ENABLED=1`.
- **Queue:** OD-79 needs a ruling first (its fix is design: which correction words name a record); G-59 is already merged (#274, 20 Oct 2026); OD-59 and draft #435 (G-13) are the owner's.

## PR #447 (issue #439), 28 Nov 2026 (history)

- **main:** `061d4d1` (#445, OD-57, merged by the owner 28 Nov 2026 10:20 UTC; not deployed, OWN-104(2) hold; STAGING ACCEPTANCE PENDING). A post-merge independent review of its last delta (`d988944..bf11cf3`) found 0 BLOCKING / 0 IMPORTANT; its MINOR that `paymentPreviewOutOfDate` also answers a draft with no recorded invoice, where nothing "moved", is cosmetic and left as it is.
- **Active PR:** #447 for issue #439 (a held purchase follows its latest identity question), branch `angelo/magical-bell-nsp27i`, base `061d4d1`. CODE COMPLETE, PR OPEN, not merged, not deployed. Migration `0249_held_purchase_question_message` (additive). OD-80 (issue #439 item 5) is an OPEN OWNER DECISION, recommendation A. Details: the OD-70 row of `REKODA_LAUNCH_READINESS.md`.
- **Next after #447 (OWN-101, OWN-104):** OD-79 (recommendation B); then G-59 and the playbook queue. #438 (erasure flag, deployment hold) and OD-59 stay owner-sequenced; draft #435 (G-13) is held by the owner.

## OD-57 PR, 28 Nov 2026 (history)

- **main:** `21c92df` (#437 merged by the owner; deployment hold OWN-104(2) until #438 still applies to real merchants). **Active PR:** OD-57 (payment preview bound to the invoice it showed), branch `angelo/magical-bell-nsp27i`, base `21c92df`. CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING. The owner merges (OWN-99 to OWN-107 repeat it; the 19 Nov staging acceptance freeze on #435 also suspended the autopilot's OWN-26 merge authority, and no later ruling restores it).
- **What changed:** migrations `0247_payment_preview_invoice` and `0248_validate_payment_preview_invoice` (a second `confirmation_context` kind, additive); preview stores the invoice shown; `confirmPayment` reads it back by id and refuses rather than redirects; the balance shown is checked again under the row lock. Details and evidence: the OD-57 row of `REKODA_LAUNCH_READINESS.md`.
- **Migration numbers:** this PR took 0247 (constraint added NOT VALID) and 0248 (validated); #439 (held-question message id, OD-70) takes 0249.
- **Still open, in order (OWN-101, OWN-104, OWN-107):** #439 after OD-57; OD-79 (recommendation B, after OD-57); #438 (WhatsApp erasure flag; deployment hold); OD-59 paid-launch item; deferred #440, #441, #442. Draft #435 (G-13) is engineering-complete and held by the owner's freeze.

## PR #437 closeout, 28 Nov 2026 (read first)

- **main:** `dbe99b7`. **Active PR:** #437 (owner merges, OWN-99). The remediation branch `angelo/magical-bell-5r9wet` (`b51fc0c`) was fast-forwarded into the PR branch on the owner's instruction, with these commits on top:
  - `a9b955a`: the three new test files folded into existing #437 test files, every case kept (the owner's limit of 100 changed files; the PR is at 100). The retry cases and the anonymous mixed correction are in `meta-correction-item-word.integration.test.ts`; the core correction-scope cases are a table in `gates-correction.test.ts`.
  - `c2fcd82` (RED), `f39710b` (fix), from an independent review of `a9b955a`: an anonymous sale's correction whose other sale reuses the draft's figures is asked about; a price binds to the item its clause names before or after it ("No, wigs price 60k not 50k"); a purchase's arrival product is matched as whole words ("rice" is not in "price").
  - `8a9cab4` (RED), `ea1fe66` (fix), from a review of `f39710b`: a plain anonymous-sale correction with a spoken particle or "it's" still replaces the draft.
- **Open:** OD-79 (a correction mixed with another record outside the anonymous-sale path; pre-existing at `156621f`; recommendation B, after OD-57), and the two owner-deferred threads (#440, #441).
- **Next:** exact-head CI, one Codex and one CodeRabbit review on the final head, the 19 threads answered and resolved, then the owner's merge decision. After merge: staging deployment and acceptance testing (OWN-104(2) hold until #438 still applies to real merchants).

## Current state at a glance

| Field                       | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Current date**            | 25 November 2026: PR #437 final owner rulings OWN-104 (OD-70 Option B: 0247 taken out, issue #439; OD-71 Option A: the erasure flag goes in #438 and a deployment hold applies until then; `/data-deletion` wording; legal pages dated 25 November 2026) implemented, PR OPEN for the owner's merge, not merged, not deployed; see the 25 Nov note below. Earlier: 22 November 2026 (22 November 2026 (PR #437, G-135, G-136 and G-137, OPEN for owner merge, not merged, not deployed; OWN-103 dispositions implemented, see the closeout note below; OWN-102 ruled OD-60 (A with A+), OD-63(a) (B), OD-63(b) (B), OD-65 (A) and photo buyers, all implemented, see the 22 Nov note below; OD-61, OD-63(c) and OD-64 still open; OWN-103 ruled OD-66 (C), OD-67 (B), OD-69 (A, and the classifier inside the exception), the "Sorry, …" opener (kept), the OD-59 production gate and OD-68 (split to #438, gating WhatsApp DELETE MY DATA); one engineering follow-up: the erasure second ask's delivery check and a failed receipt committing in the same milliseconds, which needs a lock shared with the receipt webhook, its own PR). 21 November 2026: ADR 0005 Amendment 1 ACCEPTED under OWN-100 (layer 3 kept as history); OD-57 deferred and OD-58 accepted under OWN-101; OD-59, OD-61, OD-63 and OD-64 OPEN OWNER DECISIONS; OD-60 Option A implemented (ruled 22 Nov, OWN-102); OD-62(n) and (o) fixed; production refuses the high-value verifier until OD-63(c) is ruled; see the 21 Nov notes below). Earlier: 20 November 2026 (owner review of `3a60b0f`: a question never creates a customer; a phone or email becomes one only as the customer of a sale, payment or order). Earlier: 19 November 2026 (final engineering verification of PR B #432, see the 19 Nov note below; earlier: PR A merged as #431 on 8 Nov; PR B #432 open, OD-50 and OD-51 closed in it on 12 Nov, migrations 0222 and 0223 added on 13 Nov, OWN-92 and the OWN-93 template-configuration round on 14 Nov, the OWN-94 final remediation (0227 to 0230) on 15 Nov, the second independent review's remediation (0231 to 0237) on 17 Nov, the review of that remediation (0238 to 0240), the final closeout review (0241) and closeout round F (0242, 0243) on 18 Nov, not merged; PR #432's head is still moving; the older rows below are history and the notes under this table are dated)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Current `main` SHA**      | `dbe99b7` (20 Nov 2026, #436, G-134, merged; deployed to staging and the Anthropic tool-choice probes passed, owner-reported; broader STAGING ACCEPTANCE PENDING). Before it: `bb961f8` (PR B, #432, merged) and `58e6834` (PR A, #431). The text that follows predates those merges: `58e6834` (8 Nov 2026, PR A #431; PR B #432 is open and not merged). Before it: `a43675c` (7 Nov 2026, #428, squash of head `68fb90a`; all 12 checks green on that head; Deploy staging run #183 succeeded: migration 0190 applied, api, worker, web and edge-check recreated and healthy, `/health` reports `staging-a43675c`; STAGING ACCEPTANCE PENDING). Before it: `b8baf24` (4 Nov 2026, #427, squash; `main` CI run 41888917354 green; Deploy staging run 41890201057 green, its "Staging answers with this commit" step passed; host health, images and applied migrations NOT verified by an operator). Before it: `5a3608c` (#426), `be68ec5` (#425), `2f7bd3a` (#424), `41eacf6` (#423), `fcbe1dd` (#422), `60c8358` (#421), `963332b` (#420), `75ad210` (#419), `d96d87e` (#418, OWN-70 key-kind gate), `c3e66aa` (#417), `317a2ac` (#416), `131282f` (#415, REM-06). Earlier: `d11ed34` (3 Nov 2026, #413 REM-05, squash; `main` CI run 41565201861 green; Deploy staging run 41565857377), after `7b37e26` (#412 REM-03) and `90c369e` (#409 REM-04), after `60cfee8` (2 Nov 2026, #406 REM-02, squash; `main` CI run 41502231198 green; Deploy staging run 41503379820 green), after `e4f58a0` (#403, docs) and `79f9968` (#405, REM-01), after `def64c3` (2 Nov 2026, #404 SUB-05), after `920f2ac` (2 Nov 2026, #402 SUB-02a; `main` CI run 41437735933 green), after `f31e89d` (2 Nov 2026, #401 docs; CI run 41416757779 and Deploy staging run 41417864421 green), after `cefb6ee` (#400, SUB-03r), `4bea81e` (#399), `cc369c5` (2 Nov 2026, #398 CI integration sharding; Deploy staging run 41378727482 green), after `7f1adec` (2 Nov 2026, #396 G-62 static guard), after `283ae06` (2 Nov 2026, #397 Anthropic SDK 1.3.0). Earlier: `baefd3e` (#395), `c868cce` (29 Oct 2026, #384)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Open branches**           | Docs closeout #319 MERGED (`22a572d`, 23 Oct 2026). #317 (design skills at project scope, with the Taste preview servers and the Impeccable launcher patched shut under OWN-38; independent security review 0 BLOCKING / 0 IMPORTANT at `b2d5609`) merges with this text; no implementation PR was open after it at the 23 October snapshot (since then #344 to #349 have been opened; see the 24 October note below). G-67 MERGED (#322, `b8dbd0b`, 23 Oct 2026): 24-hour window check and `META_DOCUMENT_TEMPLATE` fallback for owner documents; deployed to staging, template not yet submitted or approved, STAGING ACCEPTANCE PENDING; OPEN OWNER DECISION on the `resend` entitlement for Integrate-only and lapsed owners (G-67 row). Deployed to staging: everything up to `22a572d` (#319; Deploy staging succeeded for `b8dbd0b` (#322, G-67) and then `22a572d`, 23 Oct 2026), which includes G-10, G-12, G-18, G-20, G-26, G-63 and G-67; none is staging-accepted. Backlog row 6 (G-40, G-58) MERGED as #324 (`f831557`, 23 Oct 2026); its docs closeout is in #323 and #325. Next engineering step: the first NOT STARTED priority-A backlog row, row 8 (G-116); rows 5 and 7 are priority B. G-20 draft clearing MERGED (#320, `50fc6ba`, 23 Oct 2026, OWN-37; deployed to staging, STAGING ACCEPTANCE PENDING); G-10 MERGED (#314, `75521f4`, 22 Oct 2026): sweep first pass at boot, wall-clock reclaim, lease heartbeat, per-claim fencing; deployed to staging, STAGING ACCEPTANCE PENDING; OPEN RESIDUAL: outbound provider calls stay at-least-once (owner decision on per-job idempotency keys). G-12 and G-20 (part) MERGED (#310, `eded30e`, 22 Oct 2026): OTP send outcomes and Meta `status.failed` receipts are counted on `/v1/ops/health` (`otpSends`, per process, reset on restart; `meta.deliveryFailures`, database-backed, 24 h) and delivery receipts are attributed by `phoneNumberId`, never by recipient; the alert (G-26, #318) and clearing previewed drafts on a failed status (#320, OWN-37) have since merged; residual OWN-37 risks are listed in G-20; STAGING ACCEPTANCE PENDING. G-02 logical backup and restore-drill scripts MERGED (#308, `9761e5a`, 22 Oct 2026): CODE COMPLETE, NOT enabled, no off-box drill yet, STAGING ACCEPTANCE PENDING (batched staging acceptance follows the remaining hardening train; G-02 off-box acceptance additionally awaits the owner's destination); OD-7 open; G-115 merged (#307, `dc0541c`; OWN-33 as revised by OWN-34 Option B, migration 0167); G-87 merged (#306, `5c6ecd5`, OWN-31, migration 0166). Merged: G-92(5) (`a78d5ff`, #302, OWN-32), docs #300 (`5762ba7`, playbook v4, OWN-30 to OWN-33). Merged: G-44 (`e4b9b05`, #301), G-99 (`9cc0a96`, #299), G-78 (`9890e74`, #298), G-104/G-112 (`177d050`, #283: a payment for an old subscription decision never overwrites a newer one; migration 0162; OD-30 ruled as OWN-29, Option A), G-62 (`4e64d5b`, #281). Merged: G-62 (`4e64d5b`, #281, operator plan change through one subscription-state writer; no migration), G-69 (`ecc6ff8`, #279), the 14-day trial (`4074afe`, #278), G-103 fix-forward (`0485562`, #277), G-106 (`8fe9522`, #276), G-103 (`0eae7aa`, #275), G-59 (`5087f95`, #274), G-07 (`044eb40`, #273), G-60 (`c5b2c8a`, #271) and earlier; the old G-80 WIP stays local as `backup/g80-wip-c9f2059` (never pushed) |
| **Product version / state** | 0.1.0. Build plan complete (138 rows, PR-001…PR-132; PR-006–009 and PR-115 gated); 193 migration files on `main` at `58e6834` (0000 to 0192); PR B #432 added 0193 to 0246 (merged as `bb961f8`); PR #437 (open) adds **no** migration: 0247 (`0247_held_purchase_question_message`) was taken out on 25 Nov 2026 (OD-70 Option B, OWN-104(1)) and is issue #439, so `main` stays at 247 files, 0000 to 0246, when #437 merges. As of 29 Oct 2026 there were 185 (0000 to 0184; 0184 is N1 slice A, #368). The detail that follows is the 23 Oct snapshot: then 171 files (0000 to 0170; 0170 was the G-20 draft retired reason and 0169 the reply-to link, both merged as #320, `50fc6ba`; 0168 is G-18, merged as #312, `68c5169`; 0167 is G-115, 0166 is G-87, 0165 is G-22; 0160 is G-103, 0161 its retention-locking fix-forward); deployed to staging (automatic after CI on main since #249); never to production (the production stack boots on a clean CI runner since G-01); the Meta WhatsApp transport has been live-exercised on staging (real webhook ingress, outbound text and media); production Meta App Review and templates remain open; payment-provider live verification remains pending                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Launch verdict**          | **NOT READY** (`REKODA_LAUNCH_READINESS.md` §1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Engineering model**       | Simple: Angelo assigns, Claude reads `CLAUDE.md` and the canonical docs, implements with tests, normal CI, Angelo reviews and merges. Exception (OWN-26, 20 Oct 2026): the MVP closeout autopilot may merge the closeout PRs it drives once exact-head CI is green, threads are 0, every known Codex finding is fixed and a final Claude fan-out finds 0 BLOCKING / 0 IMPORTANT; Codex is preferred, but its quota is never a merge dependency. The multi-agent control plane (PR #233) was removed by PR #237 (merged 11 Sep 2026) and PR #234 closed unmerged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**PR #437, 25 Nov 2026 (closeout), owner rulings OWN-107 (no merge, no deploy, PR OPEN; the owner merges, OWN-99).** CodeRabbit's full review and Codex at `1ec5a22`: 22 threads, 15 fixed earlier in this round. OWN-107: OD-74 A (the Anthropic document classifier may read a first-mentioned unrecorded name on a photographed record, under OWN-106; spec C.3, ADR 0005, compliance records; coverage in `meta-photo-buyer-fields`); OD-75 A (a question whose answer and pointer both failed still stands, either order; RED `meta-preview-expiry-3`); OD-76 A (a correction that would change a financial figure the merchant did not name is asked about, `unnamedFiguresChanged`; RED `meta-correction-item-word`); OD-78 clarified (an unvaulted name may be processed again under the same restrictions). Deferred, not implemented: OD-77 dashboard unavailable total (#440), identity-path job transactions (#441), month-end comparison design (#442). Still not changed: #438, OD-57, #439, OD-59 and OWN-104(2).

**PR #437, 25 Nov 2026 (after the CodeRabbit CHANGES_REQUESTED review of `477e4b7`), remediation round and OD-73 ruling (no merge, no deploy, PR OPEN; the owner merges, OWN-99).** CodeRabbit's 12 threads and its outside-diff finding were each checked against source; 11 threads fixed and resolved; the 12th became OD-73, now **ruled Option A by the owner (OWN-106)**: a first-mentioned unrecorded name in a record intent may reach the approved Anthropic interpreter as typed until tokenised, under case 3's limits; recorded in spec C.3 (pointer), ADR 0005, the compliance records and the registers; regression coverage of the permitted and forbidden cases is in `meta-stored-body` (record-name block). Fixed RED first, no migration, 96 changed files (OWN-101(3)): (1) **Financial.** A repeated yes queued before a stored failed receipt for the pointer in front of the preview, past a retired question or past the member's own refusal, booked it. It is now answered with the pointer again and books nothing (`hasLivePointerReceipt`); the receipt then puts the guard back. Answered, not deferred: a deferral made a spoken yes transcribe and meter again every half second (independent review of `f605c98`, RED: two transcriptions; the refusal route RED: an invoice). Tests in `meta-preview-expiry-3` (pointer-race, refusal-pointer and spoken-yes blocks). **Residual, not claimable as closed:** a failed receipt whose webhook commits after the yes has read state cannot be seen; WhatsApp reports failure only through that receipt. (2) The lost-message reason survives a late failed receipt, with an `undelivered` mark read by `hasDraftsAfterBy` (`meta-preview-expiry-3`). (3) "cancel" never reopens a cancelled refusal after a failed acknowledgement; a bare "no" keeps its recovery (`meta-refusal-late-receipt`). (4) A photographed buyer returned as a mention is judged by the issued customer's observed facets (`meta-photo-buyer-fields`). (5) `draftFigures` includes `computeMoney`'s total (₦0.44 for 1.5 at ₦0.29). (6) Debtor and customer-balance totals come back as exact text, so an out-of-range total is refused in code (`open-invoices-for-customer`). (7) Two weak tests strengthened; ADR 0005, the G-136 plan and the invoice-discovery plan corrected (I6 marked UNAVAILABLE, credit applications only, never credit notes). Not changed: #438, OD-57, #439, OD-59 and OWN-104(2) (no real-merchant deployment carries #437 until #438 is deployed).

**PR #437, 25 Nov 2026 (final), owner rulings OWN-105 implemented (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** OD-72 Option A: a photographed sale read with no customer whose caption carries a customer token this message was issued (a recorded customer's name, phone or email, or a new phone or email), outside a clause naming another party or ruling the person out, is asked about, never previewed as anonymous; nobody is created or attached (`captionNamesIssuedCustomer`; RED `f34f341`, 5 cases previewing an anonymous sale (the page-contradiction case was already refused and is kept as coverage); GREEN `b2cc5ea`). An independent read-only review of `74bf8ac..42a2422` found 2 IMPORTANT, both fixed RED first (`66dee3a`, GREEN `4667766`): an unrelated negation ("Not paid yet Ada Obi") hid the buyer, so only a negation that rules a buyer out ("Not sold to", "not for") is taken out now; and the phone match was cubic in the caption's digit groups, now linear (a 4,000-group caption timed out past 60 s before the fix). A verification review of `42a2422..20a95c4` confirmed both fixes and found one fail-open MINOR ("Not for credit Ada Obi" still hid Ada), fixed RED first (`15ff30e`, GREEN `2891348`): a bare "not for" no longer rules a buyer out, so "Not for Ada" is asked about (fail-safe). The earlier review's MINOR on punctuated emails (`email:ada@…`, a quoted address) is fixed in the same commits; its MINOR on rider or own-number phones in a caption (now asked about, fail-safe) is recorded, not changed. `meta-photo-buyer-fields` OD-72 block: 18 cases including anonymous walk-ins, supplier and delivery captions, a negated clause, `+234` and spaced phones, and the clarified resend booked to the right customer. No capitalised-name detector. "Days to get paid" (OWN-105(2)): only invoices settled by actual payment allocations count, dated by the final allocation; customer-credit settlement, whole or completing, is excluded; no qualifying invoice gives "No qualifying payment data" (assessment §7, design only). No migration (still 0000 to 0246), no new file. Next: exact-head CI; the owner merges #437; then OD-57; then #439; then G-59. #438 gates real-merchant WhatsApp erasure (OWN-104(2)).

**PR #437, 25 Nov 2026 (later), autopilot: CodeRabbit's review of `400ca58` (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** 6 new threads. Five fixed RED first, in files already in the diff (still 96 changed files, no migration): (1) a pointer back at a preview behind a question ("a preview is waiting") that never reached the merchant, whether it failed at send or by a late failed receipt, left that question retired, so the repeated yes booked the preview. **This predates #437 (Build 6 on `main`); the stale refusal in CodeRabbit's trigger is incidental.** The retired Query now carries `retiredBy`, and `reopenReadsRetiredBy` and `markPreviewUndelivered` put it back, as OD-62(o) does for a refusal's answer (`meta-refusal-late-receipt`, 4 cases). (2) A caption clause that rules a name out ("Not sold to Ada Obi", "Not for Ada Obi") is no buyer evidence, while "Sold to Ada Obi, not paid yet" still is (`meta-photo-buyer-fields`). (3) "change the quantity to 2.5 kg": a decimal before a measuring unit is one figure, so the message reaches the correction checks. The units are the measuring units already in `UNIT_WORDS`, so no new product rule. (4) A part-paid sale's displayed Balance is a replaceable figure, computed with the preview's own `computeMoney`. (5) The field a correction names ("quantity") classifies an unmarked decimal; an explicit ₦ still conflicts. Tests for (3) to (5) are in `gates-correction.test.ts`. The sixth thread (a "days to get paid" median for an invoice settled by customer credit) is a plan-document question, recorded OPEN in `docs/plans/INVOICE-DISCOVERY-assessment.md`. OD-72 remains open. Next: CI and reviews on the new head; the owner merges #437; then OD-57.

**PR #437, 25 Nov 2026, autopilot: independent review of the caption fix (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** A parallel session fixed CodeRabbit's `600a155` threads in `4e8c50b` and `9b6cdb1`. An independent read-only review of the same caption change (done on an equivalent local fix) found 2 IMPORTANT: a same-line empty contact heading with its value below (`Buyer: Tel:` then `0803…`) dropped the field, so a sale read with nobody became anonymous (also already true of `Buyer:\nTel:\n0803…`); and a buyer the caption labels was never checked against the page's. Both are fixed on top, RED first (`8ff6b45`, 6 cases failing at `9b6cdb1`), GREEN in `a4ba72d`, with the caption's labelled buyer also counted by the customer-none guard and delivery or shipping contacts in the caption treated as another party; OD-72 now covers only an unlabelled caption name. No migration, no new file. Next: CI and reviews on the new head; the owner merges #437; then OD-57.

**PR #437, 25 Nov 2026, owner rulings OWN-104 implemented (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** OD-70 Option B: migration 0247 and everything that depends on it are taken out (`f92cc29`): the migration, the journal, the schema column, `setHeldQuestionMessage`, the handler's `heldQuestion`, the 0247 branch of `markPreviewUndelivered`, the 0247 entries in `deploy-staging.sh` and the upgrade suites, and the four 0247 test cases. No SQL or TypeScript reference to `held_question_message_id` remains. Held purchases are back at `2109bee` behaviour, which fails safe. A new test pins that a late failure of either identity question books nothing unconfirmed (`cbba01a`). The fix is issue #439, after OD-57. OD-71 Option A: the `WHATSAPP_DATA_ERASURE_ENABLED` flag (off by default, fail-closed) is added to #438's scope. It does not exist in #437. **Deployment hold:** nothing that reaches real merchants deploys #437 until #438 is merged, reviewed and deployed. CI deploys only to staging (isolated test mode); production deployment is the owner's manual step. Copy: `/data-deletion`, `/privacy` and `/ai-privacy` no longer promise WhatsApp deletion; the three pages show 25 November 2026 (`64e0183`). Fixes, RED first: `replacedFiguresFit` refuses mixed explicit kinds (`bef04be`); a contact heading after an empty buyer label is not read as the buyer, while its value still is, so a labelled page is never booked as anonymous (`12b9ab0` and its correction after the independent review). The refusal late-receipt test asserts the retired Query (`b368522`), and the compliance records list a record request's first-mentioned name. CodeRabbit's final review of `600a155` raised 6 threads: five are fixed (the seller-labelled caption, the same-line contact heading, the part-paid purchase balance as a correction figure, the stock assertion, a test header), RED first where code; the caption-only buyer read as nobody (Major, pre-existing) is OPEN OWNER DECISION OD-72. Next: the owner merges #437; then OD-57; then #439; then G-59. #438 gates real-merchant WhatsApp erasure.

**PR #437, 24 to 25 Nov 2026, autopilot verification of `2109bee..992f0cf` (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** The 23 Nov commits `42f9505`, `d8e52a0` and `992f0cf` fix CodeRabbit's 8 findings at `2109bee` and Codex's 2 at `d8e52a0` (Anthropic gate unless NODE_ENV is explicitly development/test; per-facet buyer fields; whole leading phone run; `1.6m` corrections; purchase quantity as previewed; migration **0247** `held_question_message_id` so only the latest accepted identity question can withdraw a hold; section headings after an empty buyer label; three-identity link cardinality). Each was RED-verified locally by reverting the production files (20 cases fail before, pass at `992f0cf`); CI green on `992f0cf` (run 45095799042); all 10 threads replied and resolved (0 open). Independent read-only review of the delta: 0 BLOCKING, 0 IMPORTANT, 6 MINOR; M6 (migration ranges) fixed in HANDOFF (CLAUDE.md's `0000`–`0246` is left for the merge so #437 stays at 100 files), M1 to M5 recorded as follow-ups in the G-137 row of `REKODA_LAUNCH_READINESS.md`. **Scope breach found (OD-70, OPEN OWNER DECISION):** the 23 Nov round added migration 0247 to close a review thread and took #437 to 100 changed files; OWN-101(3) says "no migration … to close review threads" and "never at 100". CodeRabbit's review of `6b3fc05` (9 findings) raised it, plus an erasure release-control question (OD-71). Both wait for the owner; nothing was removed. Next: the owner merges #437; then OD-57 (first PR after #437, ahead of G-59).

**PR #437, 22 Nov 2026, final closeout under OWN-103 (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** The owner disposed of the last seven threads. The apology opener is kept, with integration evidence for the same item, an adding word, another kind and no cue. OD-66 Option C: every business-wide total says it is the whole business's (`replies.wholeBusiness`), and interpreter eval cases `scope-*` were added. OD-67 Option B: a replaced figure must be in the draft, as money or as a quantity (`replacedFiguresFit`). OD-69(a) Option A is verified: an anonymous photo sale attaches nobody. OD-69(b): the classifier wording is identical in OWN-102(5), ADR 0005 Amendment 1, spec C.3 and the compliance records. OD-59: a production boot gate holds the interpreter to Anthropic on its own host; the provider rework stays its own item. OD-68 is split to issue #438, and **WhatsApp DELETE MY DATA is not enabled for real merchants until it lands**. Next after the merge: OD-57, then G-59. The PR is at 93 changed files (the eval dataset and its oracle fixture, a production config test that pinned a third-party `AI_BASE_URL`, and the anonymous photo-sale test), under the hard limit of 100 and reported to the owner as a scope decision.

**PR #437, 22 Nov 2026, owner rulings OWN-102 implemented (no merge, no deploy; PR OPEN; the owner merges, OWN-99).** CodeRabbit at `b497318`: a name split by a removed email or link is no longer "typed" (`55da3dd`, RED first), the named-debtors test exercises linked and snapshot-only invoices (`55da3dd`, `e9445f2`), and the invoice-search design keeps combining marks inside words (checked on PostgreSQL 16; design only). The erasure tests now assert the data kept and erased (`99c5be4`). OWN-102 (22 Nov): OD-60 Option A approved, with A+ (a message whose only cue is a hesitation, "Wait, I also sold…", is asked about and changes nothing; explicit corrections such as "no, it was Bola not Ada" follow the approved contract; "…, not paid yet" is a new record); OD-63(a) Option B (a bare item word never keeps a customer); OD-63(b) Option B (a failed purchase replacement restores nothing, rebuilds included); photo buyers, and phones printed beside them, count only when labelled on the page or typed in the caption; in `a81aa8d` and the commit after `ccdcc8e`, RED first. OD-65 Option A recorded: a narrow pointer under spec Appendix C.3, ADR 0005, and the record of processing and subprocessor register. **Still open:** OD-61, OD-63(c) (production refuses to start with `AI_MODEL_VISION_VERIFIER` set; confirm staging's `.env` leaves it unset), OD-64. **Paid-launch blockers, unchanged:** OD-57 (the first PR after #437, ahead of G-59) and OD-59 (until it lands, the interpreter must stay Anthropic for OD-65's exception to hold as ruled). **Staging acceptance:** pending for all of #437.

**PR #437, 21 Nov 2026 night, final review round (`1db1a0a`..current head; no merge, no deploy; PR OPEN).** Fixed, each RED first: a late failed first DELETE MY DATA prompt is retired so the next phrase only asks again, and only what reached the merchant closes their refusal (`e40b95d`); an eligible correction while an earlier message is retrying withdraws its preview, an ineligible one leaves it (`d089f78`); **production-mode processes refuse to start with `AI_MODEL_VISION_VERIFIER` set until OD-63(c) is ruled (`cc90596`) - before the next staging deploy, confirm the staging host's `.env` leaves it unset, or the API and worker will not boot**; the clarification replies now say what is still waiting and give steps that work (`correctionCustomerNotClear`, `correctionWithdrawn`). The parallel session's `922049f` fixed CodeRabbit's review of `0e12742` (another member's guard, the questioned yes, the purchase supplier). New owner decision OD-64 (retention without its template) and an older retention defect beside it: a warning Meta accepted but never delivered still leads to deletion (fix before the sweep runs on real merchants). Later the same night (CodeRabbit at `ce75a9e`): the erasure consent check now uses the second ask's arrival time, so a queued second DELETE MY DATA can never erase under a consequence the merchant was not shown; a G-61 purchase question keeps another member's refusal; a supplier left as punctuation names nobody. Owner decisions still open: OD-60 (record A, and the A+ sub-question), OD-61, OD-63(a)(b)(c), OD-64, OD-65 (ADR 0005 Amendment 1 against the frozen spec's C.3); paid-launch blockers OD-57 and OD-59.

**PR #437, 21 Nov 2026 evening, review remediation of `0e12742` (no merge, no deploy; PR OPEN).** Fixed, each RED first: OD-62(o) `bcff716` (a late `failed` receipt for the answer to a member's own refusal puts the refusal and the questions it retired back; before, the repeated yes booked the older sale); OD-62(n) `f3a450a` (a non-photo customer name the merchant never typed is refused even when nobody recorded it); OD-60 `ce3e5b0` and `6c327e1` (supersession and inheritance share `correctionMayChange`; a correction of another kind, another member's, with two waiting or after something else is asked about and supersedes nothing, with a reply per reason (`correctionNotClearSeveral`, `correctionForAnotherMember`, `correctionNotClear`) whose steps are tested; `ce3e5b0` also made a retrying earlier message block supersession, which the full run caught and `6c327e1` reverted, so a yes retried after a correction books nothing). OD-60 is Option A in code; the owner still records the ruling. Still OPEN for the owner: OD-61, OD-63(a) (only an unrecorded person sharing an item name can still inherit), OD-63(b) (send-time failure restores the replaced purchase preview, a late failure does not), OD-63(c) (verifier off by default; redaction alone breaks its comparison), OD-59 and OD-57 (paid-launch blockers). Next: CI and reviews on the new head, then the owner merges (OWN-99).

**PR #437, 21 Nov 2026, review of `ebeeadb` (no merge, no deploy; PR OPEN).** OWN-101 governs the closeout: OD-57 (a chat payment preview not bound to the invoice it showed) is deferred, NOT FIXED, and is the **first PR after #437, ahead of G-59** (GATE 8, before paid launch); OD-58 fail-closed is accepted; the PR stays under 90 files. CodeRabbit's full review of `ebeeadb` and four independent read-only reviews found, and this round fixed, each with a RED test: a correction naming someone ("4 for Bola, not 3", "make it 5 Tunde") inheriting the waiting draft's customer; a payment correction carrying an invoice number the draft did not; a recorded customer the model named but the message never typed; another member's refusal hiding a member's own retired question from their yes or no, or being claimed by a yes behind a question; the unsupported-media refusal recorded after its send (a retry answered twice); an `Unclear` draft keeping the model's question, which may name someone nobody recorded; the DELETE MY DATA prompt not saying it also erases stored chat copies. The review rounds at `4480bc2` and `96b1b52` also fixed: the refusal look-past filter not NULL-safe (it hid another member's clarification); two more refusals sent before being recorded; a refusal reply promising a yes that only retired a question; a questioned yes not member-aware; the erasure prompt and `/ai-privacy` wording. Still OPEN for the owner: OD-59 (blocks paid launch), OD-60, OD-61 and OD-63 (an item named like a person; purchase-preview restoration against OWN-101(2); an unrecorded name reaching the OpenAI verifier on a high-value document). The OD-60 and three OD-63 CodeRabbit threads stay open until ruled. The round at `3d66867` fixed: an undelivered answer to a refusal now puts the refusal back; a bare no keeps another member's refusal; a question naming a recorded customer the message never named is answered as unknown; an email's local part is not a typed name; an erasure first asked under an older consequence is asked again before anything is erased. The PR description carries the exact head and its evidence. Next: exact-head CI, CodeRabbit and Codex on the new head, then the owner merges (OWN-99). Do not start G-59 before the OD-57 PR.

**PR #437, 21 Nov 2026, owner final rulings OWN-100 on `755d0ef` (no merge, no deploy; PR OPEN).** (1) CG5: a correction that names nobody keeps the customer of the trusted pending draft (`correctionInheritance` in the inbound handler, `answerableDraftCount` in the conversations repo), only when it is the member's own, the only one waiting, live, previewed, same kind, with no refusal or question since; anything else is asked about (`customerNotRecognised`) and changes nothing; a model-written token is still refused (G-137). RED on `755d0ef`: 12 of 17 cases in `meta-correction-customer.integration.test.ts` (7 on `755d0ef`, 5 more against the earlier fixes after the independent review) plus the restored name-free case in `meta-plan-example`. (2) ADR 0005 Amendment 1 ACCEPTED (layer 3 kept as history); `/ai-privacy` updated. (3) R2 Option A: `/privacy` restated to the existing deletions, `RETENTION.conversationDays` removed; `/data-deletion` separates DELETE MY DATA from full deletion. (4) R1: execution NOT approved (go/no-go package in `docs/plans/G-136-conversation-privacy-design.md` §5). (5) R3: 30-day target approved in principle; the migration is NOT approved and not built; the proposal and an open-exception sub-decision are in §5. Next: exact-head CI, Codex and CodeRabbit on the new head, independent review, then the owner merges (OWN-99). Do not start G-59 until #437 is resolved.

**PR #437, 20 Nov 2026, owner review of `3a60b0f` (no merge, no deploy; PR OPEN; ADR 0005 Amendment 1 PROPOSED; `/ai-privacy` unchanged).** Each fixed RED first:

- **Customer creation follows the record (G-135):** only a sale's, payment's or order's `customer` (and the PR #77 second facet asked about in the preview) becomes a customer; other phones and emails in a record's words read `[phone]`/`[email]`; an unissued customer token in its words reads `[customer]`.
- **A yes after a refusal (G-137; older for model, voice and photo failures):** every refusal or failed reading stands as the sender's pending refusal draft, so their "yes" saves nothing and says the older preview is still waiting; the next "yes" confirms it. Another member's refusal is passed over.
- **Suppliers:** a supplier given only as a phone is no supplier, never one shared supplier called "[phone]" (found by the independent review of these fixes).
- **R4 erasure (G-136):** keyset passes (the old batch was 17.7 s at 12,345 rows and could never finish on a large business); finished customer messages erased whatever note their handler wrote; labels exempt only in their own direction.
- **Combined journey** with the whole database footprint after each message: `meta-identity-journey.integration.test.ts`.

Owner gates unchanged in kind (R1 run, R2 "closed", R3 migration, Amendment 1 and `/ai-privacy` text), with exact proposals in `docs/plans/G-136-conversation-privacy-design.md` §5 and §6.

**PR #437, 20 Nov 2026, second owner directive "consolidate all necessary fixes into the existing PR" (no merge, no deploy; PR OPEN; ADR 0005 Amendment 1 still PROPOSED; no public copy changed).**

- **G-136:** placeholder-only storage of message bodies, plus erasure reach for DELETE MY DATA.
- **G-137:** a record must carry a customer token issued to this message.
- **G-135 part 2:** provisional phone and email tokens.
- **Balance overflow:** a figure too large to state gets an honest reply.

Commits are `8c6e929`, `b98174f` and `66f7d51`, plus docs. Owner gates are R1 (historical run), R2 (define "closed") and R3 (payload purge, needs a grant), and the exact Amendment 1 text and `/ai-privacy` wording: `docs/plans/G-136-conversation-privacy-design.md` §5 and §6.

**PR #437, 20 Nov 2026, owner directive "consolidated owner directive, privacy corrections and final merge readiness" (no merge, no deploy; PR OPEN; ADR 0005 Amendment 1 PROPOSED; `/ai-privacy` unchanged).** `a821999`: the customer balance lists invoices with the same timestamp by number (RED), refuses a total past the safe-integer range instead of rounding it (RED), and calls the remainder "additional outstanding invoices". A new db test covers partial payment, payment, void, a credit note on a part-paid invoice, another customer and another business. Decision package `docs/plans/G-136-conversation-privacy-design.md`: the verified storage lifecycle, the final proposed Amendment 1 (now in the ADR, still PROPOSED), the proposed `/ai-privacy` wording, the G-136 store-side design and the R1 to R4 lifecycle rules, all awaiting owner approval. New register rows: G-136 rewritten as a P1 defect (it records the `/data-deletion` and 90-day retention claims the code does not keep); G-137 (write commands accept an unissued customer token; it predates #437). Next, after the owner rules: apply the approved text in #437, then the G-136 PR, then G-137.

**PR B, 19 Nov 2026, final engineering verification (owner instruction "Final Engineering Verification and Merge Closeout"; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING; P12 NOT APPROVED).** Eight independent reviewers covered all 460 changed files (manifests in `docs/audits/pr-432/final-review/`): 0 BLOCKING, 2 IMPORTANT (both fixed), 39 MINOR. Fixed with RED then GREEN: **0246** (a pack credited before 0193 is refused by the refund, B-1); the retention sweep's notice claim stamped on the database clock (A-I1); a stale "You are on {plan} now" (C-1); refunded duplicates no longer say "reviewing" (C-3); the base-URL refusal text (E2-M1); `job-payload-reads` in CI (F-1); a redacted web-tier log line for an unreachable API. The Playwright failure on `198d37a` (run 44422614518) is NOT reproduced (552 + 210 + 92 runs green) and its root cause is not determined: the artifact store is unreachable from the session; candidates ruled out are listed in the record. OWN-97 records P7 complete (migration count an evidence limitation), P9a done, legacy settings removed, Mono retained. Migrations now 0000 to 0246 (247).

**PR B, 18 Nov 2026, owner host evidence and decisions OWN-96 (docs only; no code change; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING; P12 NOT APPROVED; deployment approval NOT GIVEN).** The owner reported the staging host checks: P1 skipped and P2 not rescaled by decision (4 GB + 2 GB swap kept, memory safeguards preserved); P3, P6 (one pending first purchase `RKD-SUB-20261114-ZVQQTA`), P8, P10 and P11 done; P5 and P9 done as reported; P3a, P4 and P7 PARTIAL; P7 off-box R2 backup and restore drill of `staging-58e6834` PASS (`rekoda-20261118T223639Z-1783012.dump.enc`, 746800 bytes, restore 14s, 1 business, 77 ledger entries, 15 invoices, 0 unbalanced); nightly timer on at 01:00 UTC. OUTSTANDING and not inferred: restored migration count, off-server secret custody, `backup.env`/`backup.pass` 0600 root, the P3a lane-setting line, the first unattended nightly run, P9a (document and trial templates), removing `REKODA_OPERATOR_SECRET` and `REKODA_LOCAL_STORAGE` (compatibility checked in code), the owner-reported API/worker image inconsistency. Mono keeps `MONO_BASE_URL=https://api.withmono.com` (canonical value boots) and both keys. Eight separate workstreams G-126 to G-133 recorded (not #432 scope). Record: `docs/audits/pr-432/pre-merge-host-evidence.md`; OWN-96 in `REKODA_OWNER_DECISIONS.md`.

**PR B, 18 Nov 2026, owner decisions OWN-95 (brief "Final Owner Decisions, Architecture Acceptance and Controlled Merge Closeout"; docs only, no code change; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING).** ADR 0035 Amendment 6 is ACCEPTED FOR ISOLATED TEST-MODE STAGING ONLY; paid-production acceptance PENDING. The ADR's sentence tying it to P12 is corrected: P12 authorises merging one exact candidate and is not architectural acceptance; the database privileges apply wherever the migrations are applied. Initial staging keeps worker lanes 4 and settlement lanes 2. The P11 deployment approval gate is to be enabled for the first deploy (the merge is not deploy approval). OD-53 to OD-56 and C1 to C6 unchanged; OD-53 (4) and (5) remain paid-launch blockers. Recorded in `REKODA_OWNER_DECISIONS.md` OWN-95, ADR 0035 Amendment 6, the runbook's §5 and P11/P12, `paid-launch-plan.md` G1, the PR #432 audit README and `final-closeout-g.md` §7. **P12 NOT given.** Next: the owner's P1 to P11 on the host (P7 the off-box R2 drill of `58e6834`), then the P12 request on the new exact head named in the PR description.

**PR B, 18 Nov 2026, closeout round G (owner instruction "Consolidated Final Engineering Remediation, Verification and Merge Approval Closeout"; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING).** On top of `bfa00cf`: 0244 (a pack refund refuses across a time boundary of the allowance; round F's stated residual reproduced as a real over-refund, RED then GREEN), the pool sizing proven at runtime with ten real lanes and the worker lane setting capped at 16 (connection budget in `deploy.md`), two three-connection paths fixed (catalogue refusal give-backs; standalone customer-text tokenisation), and 0245 (Qodo 12 and 13: a reservation binds only to its event's own metering job). Runbooks name 0000 to 0245 (246 migrations, 45 smoke tags); P3a (PostgreSQL connection budget) added to the pre-merge checklist. Evidence and the finding register: `docs/audits/pr-432/final-closeout-g.md`; final head and its CI run in the PR description. **P12 NOT given; ADR 0035 Amendment 6 PROPOSED, NOT ACCEPTED.** Next: owner review of the exact final head, P1 to P11 on the host, then P12.

**PR B, 18 Nov 2026, final closeout round F (owner instructions "Final Action Instructions and Merge Readiness Closeout" and "Reconcile PR #432 Closeout Routine"; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING).** The PR branch was fast-forwarded `0b4956a..d976b21` (the engineering branch `angelo/magical-bell-2ht8ys` with 0241; owner-authorised, no force), then this round's commits were added on top: 0242 (S-1, settlement job transitions), E-F4 (the `jobs.stuck_running` alert), F-2 (the billing overview's `noChargeUpgrade`; a ₦0 charge is never offered as a payment), F-3 (forced-interleaving refund tests; the round's independent review A found a real race, a downgrade plus consumption spending the pack while the refund waited, fixed in 0243: the allowance is judged after the counter lock), the exact actor-constraint smoke and 0242 pins, migration classification (E-F8), the drill's database revokes (E-F5) and the runbooks to 0242 (P7 the current schema, D8 the new one). Paid-launch sequence: `docs/plans/paid-launch-plan.md` (plan only). The playbook now requires the routine to verify the designated release candidate, other engineering branches, exact-head CI and an approval naming that SHA before any merge recommendation. Evidence: `docs/audits/pr-432/final-closeout-f.md`; final head, CI and review in the PR description. **P12 NOT given; ADR 0035 Amendment 6 PROPOSED, NOT ACCEPTED.**

**PR B, 18 Nov 2026, CI run 44209538852 follow-up (no merge, no deploy).** API shard 2/2 failed on `51fe416`: (1) a harness order dependence (a key fingerprint left enrolled by the settlement suite since 0237 made the next files fail at boot); fixed at the root in both packages' per-file setup (`resetKeyEnrolment`), commit `df1319d`; (2) the open-ended operator plan's upgrade answers `support_review` per OWN-34 (no OD-50 record can exist there), R03's `support_review_unavailable` kept for a refused review, commit `39ad27d`. Evidence and results: `docs/audits/pr-432/README.md`; `REKODA_LAUNCH_READINESS.md` OD-41 (xxx). P12 not given; ADR 0035 Amendment 6 not accepted.

**PR B, 18 Nov 2026, CI run 44211911106 follow-up (no merge, no deploy).** On `cb07772` (which predated `df1319d`): API shard 2/2 was the same key-enrolment failure, fixed by `df1319d`; db shard 2/2 found a real defect: two overlapping dead-job enrolment passes could both lock one candidate (the second's snapshot predated the first's commit and the jobs row was unchanged, so its `NOT dead_job_has_record` was not re-checked), its insert-only record was a no-op, and it was counted as enrolled. No duplicate record was ever written; the count was wrong. `recordDeath` now reports whether it wrote, commit `91de525`, RED in `dead-job-enrolment-settled`. Playwright failed in the runner's Chromium install step (5-minute action timeout), not in a test.

**PR B, 18 Nov 2026, final closeout review (owner brief "Final Independent Review, Remediation and Merge Readiness Assessment"; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING; P12 NOT APPROVED; ADR 0035 Amendment 6 still PROPOSED).** Five fresh read-only reviews of the whole PR at `0b4956a` (audit coverage, database security, financial, release engineering, owner-decision paper). One IMPORTANT and four MINOR defects fixed RED-first in `692fbb5`, migration **0241** (242 files, 0000 to 0241): the 0238 worker guard named the role, so a role inheriting `rekoda_worker` could revive a done job and read its payload; a trial's expiry moved past and back left no allowance history, so a consumed pack was refundable as unused; the history time could move backwards; the smoke checked the actor constraints by name only; the retention coverage guard was circular. The other findings are recorded in OD-41 (xxxi) and OD-54 (E-F4, no alert for a reclaimed job whose death cannot be recorded, is IMPORTANT before paid launch). Evidence, the findings table, the exact-head verification, the owner questions and P1 to P12: `docs/audits/pr-432/final-review-e-closeout.md`. Next: the owner's rulings on the consolidated questions there, then P1 to P12 and P12 on the exact head.

**PR B, 18 Nov 2026, review of the second-review remediation (no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING).** Commits `4d2df58` to `69d2065`. 0238 (B-1): the worker moves a job only through its own transitions (`jobs_worker_transition_guard`), so it cannot revive a finished job to read its payload; it can still claim any tenant's pending job (inherent). I1 (`8e263c5`): a reclaimed job's death and its record commit together, per job. 0239 (B-2): CHECK constraints on seven operator-actor columns; a well-formed forged actor stays possible (OD-54). 0240 (A-1): `business_allowance_changes` history; a pack refund is refused for OD-55 after any plan, version or add-on change since the credit. A-3 (`22645f3`): a withdrawn zero-priced upgrade answers `upgrade_withdrawn`. The smoke pins 40 tags, 0196 to 0240 (`69d2065`). OD-54 extended (B-2, B-3), OD-55 gains (iv) (refund-order race, A-2), new OD-56 (annual upgrade comparison interval, A-4); MINORs B-3 to B-6, A-5 to A-9 and reviewer C's M1 to M9 recorded in the OD-41 row. **P12 is NOT given; ADR 0035 Amendment 6 is PROPOSED, NOT ACCEPTED.**

**PR B, 17 Nov 2026, second independent review remediation (owner brief; no merge, no deploy; CODE COMPLETE, PR OPEN, not merged, not deployed, STAGING ACCEPTANCE PENDING).** The head of #432 is moving (the remediation's last code commit is `1376d7e`; later commits add tests and the audit record); review the head on GitHub, not a SHA written here. Migrations now run 0193 to 0240 (241 files, `0000` to `0240`; updated 18 Nov 2026, see the next note). Fixed, each RED first: R01 BLOCKING (0231: settlement no longer executes `job_payload()`; it reads payloads only through its own SELECT, limited by 0217 to `billing.process` and `billing.apply_no_charge`); R02 (0232: `review_plan_price` prices a support review as the billing resolver does; residual under the `constants` pricing source); R03 (`support_review_unavailable` when the database refuses to record a review); R05 (0233: the requeue actor contract); R07 (0234: `job_payload` returns only running and dying jobs; the bulk and per-row re-pin residual is stated in ADR 0035 Amendment 6 and the rls-exemption register and pinned by "RESIDUAL" tests); R04, R06, R09, G1-1 (0235, a compatibility break: one refund record per Paystack refund id, `providerRefundId` required on `POST /v1/ops/refund`, a replay answers `replayed: true`; a credited pack judged against the allowance recorded at credit, otherwise refused for OD-55); R08, G2-1 (0236: the enrolment keyset cursor; the reclaim is no longer aborted by one unwritable record: since `8e263c5` each stalled job moves in its own savepoint with its record, and one whose record cannot be written stays running and is retried next pass); R10 (retention test for every PR #432 tenant table); G3-1 (a zero-priced upgrade that can no longer apply is withdrawn and audited); G4a-1 (`OpsRefundController`: 404 before identity); G4b-2 (0237: settlement refuses an unenrolled vault key); G5-1 (the smoke pins 37 tags, 0196 to 0237, since `69d2065` 40 tags to 0240, and runs for any compatibility-breaking release). Finding without a code change: R11, app-plane operator audit integrity rests on the application's OIDC check, not the database. New OPEN OWNER DECISIONS: OD-54 (R11, G1-2) and OD-55 (pack refunds the automatic rule cannot decide). OD-53 (1) to (5) still open; (4) and (5) are PAID-LAUNCH BLOCKERS NOT BUILT (they do not block test-mode staging). MINOR findings deferred are listed in the OD-41 row. **P12 owner approval is NOT given; ADR 0035 Amendment 6 is PROPOSED, NOT ACCEPTED.** Review evidence: `docs/audits/pr-432/`. Final-head CI and the final-head serial suites (OWN-94 (3)) are to be recorded in the PR description on the head the owner reviews.

**PR B, 15 Nov 2026, final remediation before MVP testing (owner brief; OWN-94 records the approved decisions; no merge, no deploy).** 0227 is the OWN-92 paid-launch gate: the application cannot reschedule or retry-budget a job, or insert one that is not new pending work, and a usage reservation binds only to its own business's event whose job is running (Qodo 11 and 12). 0228: the worker holds no SELECT on `jobs.payload` and reads payloads only through `job_payload()`, which checks the pin at each call (corrected 17 Nov 2026: one statement can still read many payloads under one pin, or across tenants by re-pinning per row; narrowed by 0231 and 0234; residual stated in ADR 0035 Amendment 6, PROPOSED). 0229: poison enrolment candidates back off (5, 10, 20, 40 min) and are dead-lettered; `GET /v1/ops/dead-jobs/enrolment-failures`, `POST /v1/ops/dead-jobs/:jobId/enrolment-requeue`. 0230: refunds only through `subscription_record_refund` on the billing operator (operator process, `POST /v1/ops/refund`, routed by Caddy); a credited pack only in full, unused, within seven days, its units revoked. Production refuses to start the API, worker or settlement without a recognised `PAYSTACK_SECRET_KEY`. Paid-launch blockers verified not built (owner OD-53 choices needed): pending-charge reconciliation, same-charge duplicate payments. P12 owner approval and ADR 0035 Amendment 6 acceptance PENDING. Migrations 0000 to 0230.

**PR B, 14 Nov 2026, security fixes round (owner brief: superseded-charge credit, dead-job enrolment tenant boundary, reconcile every automated finding; no merge, no deploy).** 0224 now refuses before any write: a superseded pack charge unless it was a withdrawn link and its purchase is not credited (OD-51.7 kept), a paid charge with no recorded amount, and a currency other than the pack's. 0225: the cutover enrolment of unrecorded dead jobs discovers ids only through a worker-only definer function and records each job under its own business's pin; the reclaim reads a dying job's payload pinned; a boundary rule (`scripts/lib/job-payload-reads.mjs`) refuses an unpinned job-payload read in the repositories (ADR 0035 Amendment 6, PROPOSED). 0226: settlement can no longer hold an add-on (Qodo 10). The restore bootstrap keeps BYPASSRLS (Qodo 45). The OWN-92 paid-launch gate migration now takes the next free number (0227). Open owner questions: crediting a payment on a retired pack link (recommendation: keep OD-51.7), the 15-minute and 45-day refund windows, a refunded pack's units, and the settlement boot without a Paystack key (OD-41 row). P12 owner approval PENDING.

**PR B, 14 Nov 2026, final review round (owner brief: resolve the outstanding findings; no merge, no deploy, no host or provider change).** Migration **0224** (`0224_pack_credit_derives_from_the_charge`): `usage_credit_pack` now derives the unit, quantity and meter row a pack charge bought (catalogue-priced charges), binds them to the charge's amount and payment, and refuses anything else; settlement moves a status only out of pending and can no longer put a set-aside paid charge back; a constants-priced charge's quantity stays a recorded trust boundary. Because 0224 is taken, OWN-92's paid-launch gate migration (called 0224 in that ruling) takes the next free number (written as 0227 on 15 Nov 2026, OWN-94; 0225 and 0226 hold the final-review fixes); the ruling is otherwise unchanged. `CLAUDE.md` describes the eight database roles and the OWN-85 class; the staging runbook's P12 reads PENDING (the owner has NOT approved the merge); the deploy refuses a `COMPOSE_` line in `.env` and asks Compose for the resolved project and settlement key class; the restore drill compares every function owner with the archive. NOT merged, NOT deployed, STAGING ACCEPTANCE PENDING.

**PR B, 14 Nov 2026, OWN-93 round: WhatsApp template names and languages from `.env` only (owner brief: no merge, no deploy, no host, Meta, Paystack, Resend or Cloudflare change).** `template-slots.ts` no longer names any template or language (`agreedName`, `agreedLocale` and `DEFAULT_TEMPLATE_LOCALE` removed); `ApiConfig.metaTemplates` carries each slot's name and language exactly as configured; a template without its `_LOCALE` refuses to boot (no `en` default); `MetaSender` takes that object. `dist/template-check.js` (`channels/template-report.ts`) classifies a container's own settings: the read-only staging check runs it in the api and worker (no slot list in bash; no value printed; api and worker compared by digest), and `deploy-staging.sh` runs it in the freshly built image before anything is stopped. `.env.example` ships every `_LOCALE` empty. Mono: no code change; `MONO_BASE_URL` stays absent because Mono's sandbox is `https://api.withmono.com` too (the test key selects it), and staging's `NODE_ENV=production` refuses any other value; the runbook now lists the two Mono keys staging does use. The owner's local stash `WIP WhatsApp utility trial template` was not available to this cloud session (no stash in the container, no pushed branch); the round implements its file list from the branch, and the stash should be compared with this round before it is dropped. Before the first deploy: P9a (`runbooks/staging-first-deploy-pr-b.md`), every configured template has its `_LOCALE`. NOT merged, NOT deployed, STAGING ACCEPTANCE PENDING.

**PR B, 14 Nov 2026, final-review fixes (owner brief: no merge, no deploy).** From the independent review of `ba458d4`: I1 fixed, `dc()` in `deploy-staging.sh` names `--env-file .env`, so an exported `COMPOSE_ENV_FILES` can no longer replace `.env` as compose's source (RED first with real Compose: through the old `dc()` settlement resolved the live-shaped key; `scripts/deploy-staging-envfile.test.mjs`, harness moved to `scripts/deploy-staging.fixtures.mjs`); M1 and M2 hardened (each Paystack name at most one plain line; the interpolation clear skips compose-file comments); M5 to M7 fixed in `docs/runbooks/staging-first-deploy-pr-b.md` (step references, a rollback that restores the previous release before anything starts against the restored database, P5 as code blocks). **OWN-92:** the two Qodo privilege weaknesses (job postponement by `rekoda_app`; `usage_bind_event` accepting an event id with no event) go to staging open under Option B, not fixed and not accepted for production; migration 0224 is a paid-launch security gate (`REKODA_LAUNCH_READINESS.md` GATE 8, §14). Staging stays test-data only.

**PR B, 14 Nov 2026, staging preparation round (owner brief: no merge, no deploy, no host changes).** Pushed to
#432: `deploy-staging.sh` refuses, on every staging deploy and before anything is built or stopped, a `.env` whose
`PAYSTACK_SECRET_KEY` is not an `sk_test_` key or that sets `REKODA_PAYSTACK_PLATFORM_CONFIRMED=1`; the read-only
check asks the settlement container for its own key; a trial's exhaustion messages (chat and report downloads) name
the free trial instead of "this month" (and converting a quote, whose API outcome now carries the allowance window). After
the independent review and Qodo: the deploy clears compose-interpolated names from its own shell, so `.env` is the only
source, and refuses `export`, indented or spaced spellings of the Paystack names. Each RED first. Follow-up: the dashboard
and billing meters are still headed "this month" for a trial (UI change, own design pass). Owner decision recorded: staging application values are
entered by hand on the Hetzner host and never stored in GitHub; the automatic deploy stays. New runbook
`docs/runbooks/staging-first-deploy-pr-b.md` (R2 backups, networking, 8 GB sizing, environment per process, who checks
what, pre-merge P1 to P12, post-merge D1 to D13, acceptance gaps); `deploy.md` gains "Docker cleanup by hand
(staging)". The dead-job failure injection stays BLOCKED / PENDING the owner's written approval. Status: PR OPEN, NOT
MERGED, NOT DEPLOYED; the owner merges after the pre-merge steps, including the first R2 backup and restore drill.

**PR B, 13 Nov 2026, final independent review of `75a8002` (owner brief: fresh review, fix genuine issues, go/no-go; no merge, no deploy): migration 0223; still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING.**

- **Five fresh read-only reviewers** (financial; database privileges; metering; jobs, settlement and operator; tests and docs): 0 BLOCKING, 2 IMPORTANT, both fixed.
  - **IMPORTANT, fixed in 0223:** settlement could read any business's provider events, WhatsApp messages included, and mark them processed. It holds the vault key. Reproduced as `rekoda_settlement`. A RESTRICTIVE policy now limits it to the Paystack events its own `billing.process` jobs name.
  - **IMPORTANT, fixed:** no test upgraded a seeded database from `main`'s 0192, the path staging takes. `upgrade-from-main.integration.test.ts` now covers it.
- **MINORs fixed:**
  - settlement can touch only `billing.process` dead-job records;
  - a settlement job is enqueued with its full retry budget, and any application dead requeue is due now with one more attempt;
  - a job due now uses the database's clock;
  - the deploy script's restart advice names the four services;
  - two test assertions pinned to the guard's own message;
  - OD-53 (4) and (5) added to the paid-launch gates (GATE 8, GATE 9, §14);
  - the duplicate-payment runbook uses a verified email only.
- **Recorded, not fixed:** nine MINOR or INFORMATIONAL items, listed in the OD-51 paragraph of `REKODA_LAUNCH_READINESS.md` (independent review of `75a8002`).
- **Verification evidence:** the PR #432 description.
- **Next actions (owner):**
  - review and approve the merge of #432;
  - add `OPERATOR_BILLING_OIDC_AUDIENCE` to the staging `.env`;
  - confirm a fresh off-box backup;
  - run the stopped-window deploy ("Deploy a release carrying 0213 to 0246");
  - run the acceptance walkthrough;
  - rule OD-53 before paid launch.

**PR B, 13 Nov 2026, MVP readiness review (owner instruction in the session: close the real gaps before first users; no merge, no deploy; not recorded as a separate OWN entry): migration 0222; still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING.**

- **CONFIRMED and fixed:** `usage_reserve` trusted the caller's allowance and period (reproduced as `rekoda_app`: 5,000 units granted on a 50-unit trial; a fresh allowance on `2099-12`). The database now computes the ceiling itself (`usage_entitlement`) and chooses the meter row; the argument can only lower the ceiling. The application could also rewrite `provider_reference` on a paid charge, and could withhold a settlement job (mark it done, reschedule it, enqueue it finished, squat its key); both refused now.
- **The three MINOR residuals of `ece0e14` are closed:** guards follow role inheritance (11), a recovered dead job clears its lease (10), the smoke checks guard text (9). An unbound reservation is refundable for 15 minutes only.
- **Not closed, recorded in OD-51 (residuals a to d) and OD-53 (five owner decisions):** the tenant pin is not an authentication of the caller; the application decides what is metered; it can still delete the Paystack event a settlement job reads (no reconciliation of Rekoda's own pending charges exists); the meter ceiling is always the catalogue's.
- **Autopilot, 13 Nov 2026 (second independent review of `ece0e14..10ef5c9`):** IMPORTANT, fixed in 0222 (never on main or staging): the application's dead->pending requeue of a settlement job was unbounded (reproduced as `rekoda_app`: a 50-year `run_at` was accepted), which would take a verified payment out of dead-job enrolment and the operator's recovery path. The requeue must now be due within a minute with exactly one more attempt, as `deadJobs.startRecovery` writes it; the pre-start smoke checks the clause. RED first: `ATTACK: requeueing a dead settlement job far in the future, or with no attempt left, is refused` (`usage-refund-and-job-guards`). MINORs from the same review, not fixed: an app clock more than 60 s ahead of the database would refuse the Paystack pump's enqueue; `rekoda_usage_writer` reads every `businesses` column; an unknown plan value meters 0 in the database but the trial allowance in core; pre-existing (0220) the application can push a pending non-settlement job's `run_at` out.
- **New runbook:** `docs/runbooks/billing-duplicate-payments.md` (two steps await OD-53 decisions). Deploy section renamed "Deploy a release carrying 0213 to 0230".

**PR B, 12 Nov 2026, independent reviews of `208c919` (three fresh read-only contexts: database boundary; financial and runtime; process, deployment and documentation): 0 BLOCKING, 3 IMPORTANT, all fixed; still OPEN as #432, not merged, not deployed.**

- **A delta review of `6a432ca` found two BLOCKING regressions from 0221, both fixed before this note:** an existing suite still expected the operator to write the cycle columns (now reversed), and 0221 had widened a reservation policy to `USING (true)`, which the RLS invariant refuses; the trigger now pins the job's own business for its one statement instead, so no policy is widened.
- **IMPORTANT, fixed:** the billing operator could write twelve cycle columns directly (0221: the writer records the cycle itself, the operator holds only `updated_at`); a token naming both audiences was accepted by the operator process (now refused); Caddy waited for the operator to be healthy, so an operator that would not boot kept the whole public edge down on a deploy (Caddy no longer waits; `check-deploy` pins it).
- **Minors fixed:** the reservation trigger no longer depends on the session pin; the worker can no longer requeue a dead settlement job; the 0220 smoke check could not fail; settlement's shutdown is bounded at every step (runner, health server, pool); several documentation statements corrected (the 51.5 wording, the Caddy route, test counts, what a dead job's unit does).
- **Minors recorded, not fixed:** the end of the OD-51 row, items (vii) to (xiv).

**PR B, 12 Nov 2026, autopilot review of migration 0220 (heads `208c919` to `b689c07`): one IMPORTANT finding, fixed in 0220 itself; still OPEN as #432, not merged, not deployed; the merge is the owner's.**

- **Finding (independent read-only review of `cfa7b3b..208c919`, 0 BLOCKING, 1 IMPORTANT):** 0220 left `rekoda_app` able to write a job's lease (`locked_by`, `locked_at`), and its guard fired only when `state` changed. Rewriting the lease of a running job made the handler's fenced `markDone` match no row after the reply had gone out, so the job stayed `running` and its unit stayed refundable: OD-52's third vector without touching `state`. 0221 did not cover it.
- **Fix:** the guard in 0220 now fires on every application update and refuses a lease change unless the same statement moves the job from running to done or from dead to pending (the application's only two job writes; the heartbeat, claim, retry and reclaim are the worker's). `run_at` and `max_attempts` stay writable: on their own they neither break the fenced completion nor reopen a finished job. 0220 is edited in place because no database outside CI has applied it. RED first on PostgreSQL 16: `usage-reservation-closure-tamper.integration.test.ts`, "cannot take a running job's lease away" (the lease rewrite read `allowed` before the change).
- **Minors from that review, not fixed:** the guard recognises the application by the role name `rekoda_app`, so a login role that only inherits it would skip the guard (an owner-side misconfiguration; the boot check does not pin the application's login name); the staging smoke checks that the removed `jobs` grants are absent, not that the six kept ones are present; the grace-clock boundary assumes the application clock is not ahead of the database's (a delay of one sweep pass, never a business left out of grace).
- **Verified locally on PostgreSQL 16 before the push (this fix on `7a36dfd`):** db integration 150 files, 2018 of 2018; api integration 187 files, 2794 of 2794; both serial on a fresh database. `b689c07` (a 0221 follow-up and the staging smoke) arrived after those runs and was not re-run locally; CI covers it.
- **CI on `208c919`:** End-to-end (Playwright) failed on two mobile sign-up navigations timing out at 5 s within one 14 s window (`onboarding.spec.ts:365`, `overpayment.spec.ts:156`); the PostgreSQL log had no error and the suite runs no job runner, so it is not 0220. Root cause of the stall not found. The purchase-journey and reminder steps were skipped in that run.

**PR B, 12 Nov 2026, engineering session after the autopilot run: OD-52 CLOSED in code by migration 0220; still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING; the merge is the owner's.**

- **0220:** the reservation-closing trigger casts the event id; `rekoda_app` keeps only the `jobs` writes of `markDone` and the recovery requeue (no DELETE, no payload, kind or business change); a guard allows the application only running→done and dead→pending; `subscription_start_grace` refuses a cycle that has not ended. RED first for each vector (`usage-reservation-closure-tamper`, `settlement-isolation`).
- **Code:** operator tokens must carry `exp`; settlement's `/health` checks its database (503 when it stops answering) and its shutdown is bounded; the operator router uses own-property lookup.
- **Found, not fixed (pre-existing):** postgres 3.4.9 can crash a process with an uncaught `TypeError` when a socket is destroyed mid-write; compose restarts it.
- **Still open from the autopilot review's minors:** the `deploy-staging.sh` failure text names only the api and worker; no test runs `reclaimStalled` on the settlement credential; settlement's `enrolUnrecordedDeaths` re-selects legacy dead rows; 0219 keeps the first request time when an upgrade is asked again (refuses on the safe side).
- The two IMPORTANT findings of the autopilot review are closed: OD-52 (above) and the staging read-only check (`a18430d`).

**PR B, 12 Nov 2026, autopilot run on head `5654ee2`: still OPEN as #432, not merged, not deployed; the merge is the owner's. OD-52 was NOT closed at that point (closed since by 0220, above).**

- **CI:** the secret scan failed on `5654ee2` (a key-shaped placeholder in `apps/api/src/settlement/config.test.ts`, never a credential). Fixed in `0e898c6`: the line builds the string at run time and the historical finding is pinned in `.gitleaksignore`.
- **Three independent read-only reviews of `4d5f1cd..5654ee2`** (0217 to 0219 and the two new processes, which had none): 0 BLOCKING, 2 IMPORTANT, minors.
  - **IMPORTANT 1, OPEN OWNER DECISION (OD-52 reopened):** the application credential can still keep a delivered unit refundable, because 0218 closes a reservation from the job row and `rekoda_app` can write and delete job rows. Vectors, options and a recommendation are in the OD-52 row of `REKODA_LAUNCH_READINESS.md`. Not fixed here. Where the notes below say OD-52 or limit 51.4 is closed, read "narrowed".
  - **IMPORTANT 2, fixed:** `scripts/staging-readonly-check.sh` did not look at `settlement` or `operator`, so a staging with settlement down read healthy. Both are now required running and healthy (RED first in `staging-readonly-check.services.test.mjs`).
  - **Minors, not fixed:** three are in the OD-52 row. Also: `deploy-staging.sh` failure text still names only the api and worker though four services are stopped; settlement's `/health` stays 200 after its database access is lost; no test runs `reclaimStalled` on the settlement credential; settlement's `enrolUnrecordedDeaths` cannot see events, so it re-selects legacy dead rows each pass (the worker's pass still enrols them); 0219 compares only `plan_decided_at > requested_at`, so a re-asked upgrade keeps its old request time.
- **Qodo's open items triaged against `3dbc77e` (read from source):** 0 BLOCKING, 1 IMPORTANT, minors.
  - **IMPORTANT, fixed:** the by-hand restore in `docs/runbooks/backup-restore.md` created seven roles and left out `rekoda_settlement` and `rekoda_billing_operator`, so a restore typed from the runbook would skip their grants and policies. The runbook now creates all nine, and `backup-scripts.test.mjs` keeps it equal to the migrations (RED first).
  - **Minors, not fixed:** two 15 ms sleeps order prices in `pack-purchase-identity.integration.test.ts`; `docs/runbooks/deploy.md` says an `expired` post clears a future trial start from the preflight, and 0212 still reports that row as active; `deploy-staging.sh` does not run `preflight-subscriptions` (OD-49 records it as a release-only step); `usage_credit_pack` trusts the unit and quantity settlement passes; `openPlanReview` in `repos/subscriptions.ts` is unused. The rest are fixed at head, already recorded in `docs/plans/PR-B-plan.md`, or need a stolen credential and end on the safe side.
- **Codex:** UNAVAILABLE (usage quota), not asked again in this run; not approval. CodeRabbit: skipped (file limit).

**PR B, 12 Nov 2026: OD-50 and OD-51 closed (owner instruction OWN-91): still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING; the owner reviews the readiness report and explicitly approves the merge.**

- Migrations 0213 to 0221 and two new processes (0220 and 0221 are in the notes above):
  - **OD-50 (0213, 0219):** `POST /v1/businesses/plan/support-review` moves a support-reviewed upgrade and keeps the paid-through date; no caller date exists; a schedule the merchant made after asking is never overridden.
  - **OD-51.7 (0214):** one credited charge per pack purchase; a second payment is set aside.
  - **OD-51.6 (0215):** the pricing source is a database fact, checked at boot and kept on each charge.
  - **OD-51.4 (0216, 0218):** usage counters change only through database functions, and a reservation is closed when its event's job is done (OD-52 was closed in full only by 0220, see the newest note).
  - **OD-51.2 and 51.3 (0217):** settlement is its own process (`settlement`) on a role with exact grants; the worker cannot run settlement jobs.
  - **OD-51.1:** plan changes are served by their own process (`operator`) with its own token audience; the API and the worker refuse the credential in production.
  - **OD-51.5:** the database-administrator boundary is documented (runbook, ADR 0035 Amendment 5).
- **Two sessions worked on this branch on 12 Nov.** The engineering session holding the owner's instruction wrote 0213 to 0219 (and later 0220); the scheduled autopilot run, working from `2b602b0`, fixed CI, a web copy defect and the runbook, and reviewed 0213 to 0216 (its note is kept below). Its two IMPORTANT findings are both closed here (the runbook section, and OD-52, by 0218 and then 0220), and its OD-50 minor about a later cancellation is fixed by 0219.
- **Before a deploy (owner):**
  - add `OPERATOR_BILLING_OIDC_AUDIENCE` to the staging `.env`, different from `OPERATOR_OIDC_AUDIENCE`, and have the identity provider issue plan-change tokens for it; the staging deploy refuses to start without it, with nothing changed;
  - follow `docs/runbooks/deploy.md`, "Deploy a release carrying 0213 to 0246" (two new services; every writing process is stopped);
  - run the OD-49 preflight as before.
- **Not done, on purpose:** no merge, no deploy, no staging change, no live Paystack or Meta call. `REKODA_USER_JOURNEYS.md` and the acceptance documents do not yet describe the support-review route or the `duplicate_purchase` record.
- **Honest limits:** the end of the OD-51 row in `REKODA_LAUNCH_READINESS.md`.

**PR B, 12 Nov 2026 (head `2b602b0` plus the autopilot follow-up): still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING; the merge is the owner's.**

- **Four commits after `edf747d` add migrations 0213 to 0216.** Their commit messages and the 0215 header cite an owner instruction of 12 Nov 2026. That instruction is now recorded as OWN-91 (it was not when this note was written).
  - **0213 (OD-50):** a support-review upgrade keeps the paid-through date (`POST /v1/businesses/plan/support-review`).
  - **0214 (OD-51 limit 7):** one pack purchase is credited once across replaced payment links; a second payment is set aside (`duplicate_purchase`).
  - **0215 (OD-51 limit 6):** one pricing source in the database, recorded on every charge; the api and worker refuse to start on a different setting.
  - **0216 (OD-51 limit 4):** the usage meter is written only through `usage_reserve`, `usage_refund` and `usage_credit_pack`. Compatibility break: deploy with the api and worker stopped.
- **Autopilot follow-up on that head (12 Nov 2026):**
  - CI on `2b602b0` failed one repository guard (the webhooks suite grew past the layout limit). Fixed by splitting it (`e8fe3a5`): `webhooks.fixtures.ts` and `webhook-delivery-meter.integration.test.ts`, the same 16 tests.
  - A reviewed payment record no longer also says it is being reviewed, and the "switching your plan on" notice is not shown beside a processing problem (`ce659eb`; RED first in `payment-record-copy.test.ts`).
  - Three independent read-only reviews of `edf747d..2b602b0` (financial; security and migrations; concurrency and tests): 0 BLOCKING, 2 IMPORTANT, minors.
    - IMPORTANT 1, fixed in docs: the boot error and 0215 pointed to a "Pricing source" runbook section that did not exist, and the runbook still advised changing `REKODA_PLAN_CATALOGUE_READS` alone, which now stops both processes. `docs/runbooks/deploy.md` has "Deploy a release carrying 0213 to 0216" and "Pricing source".
    - IMPORTANT 2, not fixed at the time and since CLOSED by migration 0218 (see the note above), recorded then as **OPEN OWNER DECISION OD-52**: a completed reservation stays refundable for 45 days, so a stolen application credential can still return used units. OD-51 limit (4) is narrowed, not closed.
    - Minors are recorded in the OD-50 and OD-51 rows of `REKODA_LAUNCH_READINESS.md`.
  - Codex: UNAVAILABLE (usage quota), last asked 11 Nov 19:37 UTC for `edf747d`; not approval. CodeRabbit: skipped (file limit).
- **Not done:** `REKODA_USER_JOURNEYS.md` and the acceptance documents do not yet mention the support-review route or the `duplicate_purchase` record.
- **Before a deploy, in addition to the list below:** `docs/runbooks/deploy.md`, "Deploy a release carrying 0213 to 0216".

**PR B, 11 Nov 2026 closeout round (owner instruction OWN-90): still OPEN as #432, not merged, not deployed; STAGING ACCEPTANCE PENDING; the owner reviews the readiness report before any merge.**

- Migrations 0207 to 0212:
  - **OD-44:** fresh payment initiation for a renewal blocked before initiation, once the gate opens (`billing.renewal_initiate`).
  - **OD-50 (0207):** standard operator periods; the trial start is fixed.
  - **OD-49 (0208):** read-only release preflight and audited correction. The staging and production counts are NOT checked yet.
  - **OD-51 (0209):** settlement re-prices every charge; the API holds no settlement credential; zero-priced upgrades are applied by the worker.
  - **0210:** worker least privilege (G-125), with its external-event writes limited, the retention policy enforced in its function, and the migration ledger and entitlement grants read-only.
  - **0211:** the operator principal is narrowed.
- **Web:** fixed the cause of the desktop reminders Playwright flake.
- **Before a deploy:**
  - remove nothing from `.env`, since compose blanks `SETTLEMENT_DATABASE_URL` for the api;
  - run `deploy/migrate.sh preflight-subscriptions` after migrate (`docs/runbooks/deploy.md`, "Deploy a release carrying 0207 to 0212").
- **Open for the owner at the time (both closed 12 Nov 2026, OWN-91):**
  - the OD-50 support-review consequence;
  - the OD-51 known limitations (the operator credential in the API; settlement in the worker; settlement still inheriting `rekoda_app`; the application credential's metering and identity writes; the owner boundary).

**PR B, 11 Nov 2026 autopilot follow-up (`a278bb8`): still OPEN as #432, not merged, not deployed (OWN-89 item 6 keeps it unmerged until the owner rules).** Qodo item 6 on `5772e92` was real: a close-pass heartbeat that threw (a database error, not a lost lease) released the lease with the batch's failed closes uncounted, so no stopped-pass `ALERT` fired and `last_pass_failed` left them out. Fixed in `apps/api/src/billing/renewal-sweep.ts`; RED then GREEN: `renewal-gate-lease.integration.test.ts`, "a heartbeat that errors mid-batch still reports the closes that batch already failed". Qodo items 12, 29 and 31 are already recorded as post-MVP rows in `docs/plans/PR-B-plan.md`. Item 25 is not a defect: the operator contract takes an explicit `expiresAt: null` for the rule's default date. Items 1 and 3 (PR description) are answered on the PR. Codex: UNAVAILABLE (usage quota).

**PR B, 11 Nov 2026 owner review round (OWN-89): still OPEN as #432, not merged, not deployed; the owner reviews the implementation report before any merge.** Migrations 0201 (close-pass lease heartbeat), 0202 and 0205 (settlement and billing-operator database principals: only `rekoda_settlement` opens a charge, changes its terms or status (apart from a refund), records a payment, credits pack units, holds an add-on or applies a paid plan; only `rekoda_billing_operator` runs the operator writer), 0203 (Rekoda's real plan durations in both writers; the operator route takes `billingInterval`), 0204 (the worker's event access is a read; the generic exception resolve is pinned and audited), 0206 (security re-review B3: a paid renewal or upgrade is bound to its charge's frozen period in the provider writer; the subscription's cycle and pricing inputs change only as settlement or the billing operator; trial end counted in hours). New REQUIRED deployment secrets: `SETTLEMENT_DATABASE_URL`, `OPERATOR_DATABASE_URL` (must be in the staging `.env` before deploying; `docs/runbooks/deploy.md`, "Deploy a release carrying 0202 to 0206"). Minors fixed (OIDC subject 400, SQL privilege test, exact-set smoke). Open for the owner: OD-49 (pre-existing nonconforming rows, not rewritten), OD-50 (shorter operator periods allowed), OD-51 (residual limits of the principal separation).

**PR B, 11 Nov 2026 update (owner direction OWN-88): still OPEN as #432, not merged, not deployed; the owner reviews the readiness report before any merge.** Migration 0199 gives the blocked-renewal close pass a durable keyset cursor (saved after every batch, database lease, wrap-around; the restart-starvation tests fail on the old in-memory offset), and migration 0200 replaces the general plan writer with `subscription_apply_paid_charge` (plan from a paid, unapplied charge) and `subscription_operator_set_plan` (validated plan, date window and `operator:` actor; it writes its own audit row), refuses clearing an applied charge period (one charge, one cycle), and guards the INSERT (future trial, at most 15 days); a pass that stops without recording its end is recorded on takeover and raises `billing.renewal_block_close_stalled`, and the close alert holds until a whole cycle runs clean; the deploy script lists 0200 as compatibility-breaking and its pre-start smoke checks the new boundary (signatures, owner, pinned search_path, EXECUTE grants, triggers) and the absence of the removed and test-only writers. Open for the owner (OD-37, an integrity boundary, not an authorisation boundary against a stolen application credential): a forged `paid` charge, or an operator-writer call, by a holder of the application credential (proposed fix: dedicated settlement and operator database roles; `docs/REKODA_LAUNCH_READINESS.md`, OD-37).

**PR B, 8 Nov 2026: OPEN as #432 on branch `angelo/magical-bell-s81mqc` (not merged, not deployed). PR A MERGED as #431 (`58e6834`, 8 Nov 2026; main CI green).** All six PR B items are code complete with RED/GREEN integration tests (`docs/plans/PR-B-plan.md`, "As built"): **Review round on #432 (8 Nov 2026, after head `9b13d97`):** seven CodeRabbit threads were verified against the code. Fixed with a RED test each: case-insensitive event-id compare in the cutover enrolment (`jobs.ts`); the public sale route's customer check now locks the row `FOR KEY SHARE` (`merchant-api.ts`); statement routes answer a malformed, unknown or foreign id with one identical 404 and check before spending an export unit (`reports.controller.ts`, `party-statements.ts`); stricter assertions in the records, members and staging-marker tests. The blocked-renewal close pass, bounded at 20 pages of 200 per sweep, was first left as a post-MVP deferral; on the owner's ruling OWN-87 (10 Nov 2026; an earlier "8 Nov direction" claim could not be verified) it is now fixed in this PR with a persisted cursor (migration 0198, `blocked_close_failed_at`; `renewal-gate-cursor.integration.test.ts`), and its thread stays open until the final head is verified. OWN-87 (10 Nov 2026) also keeps the IDOR hardening in PR B and confirms OWN-85 and OWN-86; the deploy script now enforces OWN-86's pre-start database smoke. The security finding on `subscription_write_plan` is documented as accident prevention, not authorisation (`PR-B-plan.md` §5), with options A, B and C awaiting the owner. The plan's stale note that the IDOR hardening awaited an A/B ruling is withdrawn. Nothing here is deployed, merged or staging accepted.

- OD-40: charge times, 0193.
- OWN-73 and OWN-76: dead-job record, merchant exception or billing notice, operator item, and verified one-attempt recovery, 0194.
- OWN-70: blocked renewals recorded, listed and alerted on, 0195.
- OD-37: plan-field trigger and the `rekoda_plan_writer` definer writers, 0196.
- G-119 / OWN-77: staging tools and runbook, 0197.

Next steps: CI on the final head, CodeRabbit, an independent review, then owner merge. After deploy, staging setup per `docs/runbooks/staging-test-business-tools.md` §2, then the owner's SUB-ACC 17/18/19/22 and ACCEPT-01 2/3/9/10 runs.

Still open:

- **OD-44** (owner); since implemented in the closeout round (OWN-90, `billing.renewal_initiate`).
- **Rollback:** none past 0196 (OWN-86): stop api and worker before migrating, never restart the previous release against a database that holds 0196, fix forward or escalate (`docs/runbooks/deploy.md`, "Deploy a release carrying 0196").
- **OD-47 and OD-48 RULED 8 Nov 2026 (OWN-85, OWN-86):** operator work lists are worker-only fixed-column definer functions (ADR 0035 Amendment 2); 0196 is an accepted compatibility break enforced by `deploy-staging.sh`.
- **Dependabot:** #429 and #430 await the owner.

**PR A, 7 Nov 2026 (HISTORY: since MERGED as #431, `58e6834`, 8 Nov 2026; deployed state not confirmed, staging acceptance PENDING): was OPEN on branch `angelo/magical-bell-1djjc3`.** Owner rulings OWN-78 to OWN-84 (`REKODA_OWNER_DECISIONS.md`; OWN-83 supersedes OWN-81). OD-41(b): the five WhatsApp template slots are mapped (`apps/api/src/channels/template-slots.ts`), the grace and trial templates carry the billing link from `REKODA_WEB_URL`, the read-only staging check validates the five slots in api and worker. OD-42(b) under OWN-83: a reminder email's Reply-To is the business's own verified email; without one the email is not sent (`business_email_unverified`) and WhatsApp may still go; the owner can give the email on WhatsApp ("my email is ...", which mails the existing single-use confirmation link and never verifies by itself); `REKODA_SUPPORT_EMAIL` is optional and unused for reminders; a customer's WhatsApp reply to a recent reminder is told to the business once per reminder (migration 0192), but Rekoda has no inbox to read or answer it (G-124). The notice is sent only while Rekoda's 24-hour window for the business is open; a message from any member counts, so with only a delegate's message Meta may refuse the owner's notice or report it failed. A withheld, refused or failed notice is tried again on the customer's next message, which may never come, only while that reminder is still the newest WhatsApp reminder to the customer within its seven days (a later message, or one after a newer reminder, matches a different reminder or none); a notice reported failed is not retried for an owner who belongs to more than one business, because the receipt cannot be tied to the business (G-124). Within that, it is at-least-once (OD-46, OWN-84): a crash after Meta accepted it and before it was recorded can send one duplicate. OD-44 (a renewal blocked before it was initiated) is deferred to PR B (OWN-76), not ruled. OD-39: `POST /v1/ops/privacy/email-erasure` (`ops:privacy`, migration 0191). OD-38: documentation only (no private-beta mechanism). OD-43 unchanged. Owner actions before staging can use it: set the staging `.env` values in `docs/runbooks/meta-whatsapp-templates.md` §3, confirm the test business's own email before testing email reminders, and check each template in WhatsApp Manager (§2). The PR #428 threads on `jobs.ts` (OWN-76) stay open for PR B.

**#428 FOUR OUTSTANDING GAPS, 7 Nov 2026: owner ruled (A) on each; fixes pushed to PR #428 (still OPEN, not merged, not deployed).** (1) The ingress fence's 120 s now runs from each message's OWN first failure (it ran from the business's first failure, so a message failing late got only the remainder of the window), and a stored message whose redelivery is refused, times out or fails its duplicate write is acknowledged instead of fencing the business. (2) A held purchase withdrawn by a lost message stays withdrawn: tests for late "separate" / "same" / "cash" / "yes", the redelivery, and the purchase sent again booking once, both death paths. (3) A message skipped behind an unattributed failure is now held in its own business's lane until Meta redelivers the body (a later webhook of that business was stored ahead of it), and the failed message's order is reserved so the redelivery stores it first (independent review of `0c5501e`). (4) Admission order is the stated guarantee; tests for sender resolution finishing out of order and simultaneous webhooks with one Meta timestamp. Exact guarantee and limits: `REKODA_LAUNCH_READINESS.md` G-122 item 9. OWN-76 (`billing.process`, PR B) and OD-41 (templates, PR A) are out of scope; the staging check stays `RESULT: ATTENTION` until the template slots exist.

**#428 CONSOLIDATED REVIEW, 7 Nov 2026: fixes pushed to PR #428 (still OPEN, not merged, not deployed).** On the owner's consolidated list: (1) ingress is admitted per business by an in-process lane in front of the database ingress lock (`apps/api/src/channels/ingress-sequencer.ts`): waiting webhooks hold no pool connection, and a message that fails to be stored is kept outstanding, so every later message of its business (already waiting, in the same body or in later webhooks) is refused until the earlier ones are stored, in the order they first came, whatever order Meta redelivers them in (at most 120 s from the first failure, not extended by repeat failures; other businesses in the same body are stored), which closes the "later yes overtakes a timed-out cancel" residual and the cross-business body-skip for attributed failures; (2) a bare "cash", "bank", "same" or "separate" waits behind an earlier retrying message even with no question open (a held purchase's "separate" could overtake a lost cancel); (3) the batch-ordering test releases the lock on the first message's observed failure, not on a timer; (4) the held-purchase scope of OWN-74 is recorded for the owner to confirm; (5) staging-check tests for an uninspectable Paystack key and a non-ok `/health`; deploy and handoff runbooks corrected (migration count at least the journal count; OWN-69 journey per opt-out and per merchant; journey 14 preview; journey 17(b) BLOCKED on an owner-confirmed retry procedure). Still open on #428: OWN-76 (PR B), the unset-template-slot verdict (OD-41), the body-skip for a failure before attribution (narrowed, not removed), the journey 17(b) procedure. G-122 item 9 has the detail.

**G-122 ITEM 7, 4 Nov 2026: DECIDED as OWN-73, NOT IMPLEMENTED.** The owner ruled that a dead `payment.process` job must leave both a merchant exception and an operations queue item. #428 records the ruling and the acceptance criteria (`REKODA_LAUNCH_READINESS.md` G-122 item 7); the implementation is an approved follow-up, not in #428.

**STAGING READINESS, 4 Nov 2026 (updated 6 Nov with the OWN-75 to OWN-77 rulings): in PR #428 (the single engineering closeout PR, with the Step 5 work below), OPEN, NOT MERGED, ON HOLD pending explicit owner approval.** A final development audit (migrations, deploy, billing, tenancy, notifications, worker, config, acceptance docs) found no BLOCKING defect; it fixed the job reclaim that could loop a crashing job for ever (one run past the last attempt, then dead), corrected the acceptance docs (the mock email provider cannot run on staging; an ACCEPT-01 plan and result table; steps needing date moves are BLOCKED until the OWN-77 procedure is merged and deployed to staging), and recorded G-119 to G-122. `main` `b8baf24` is deployed to staging (Deploy staging run 41890201057 green); the api and worker images, host health and the applied migration list are NEEDS OPERATOR EVIDENCE; nothing is STAGING ACCEPTED. `scripts/staging-readonly-check.sh` now checks the checkout and the served commit against `EXPECT_SHA`, api/worker image parity, migrations 0187 to 0189 and the full expected-against-applied ledger by tag, and the effective `REKODA_CUSTOMER_REMINDERS`, ending with an attention list. The operator's order and prerequisites are in `docs/runbooks/staging-acceptance-handoff.md`. Docs corrected: the walkthrough no longer tells the operator to set `REKODA_PAYSTACK_PLATFORM_CONFIRMED` (OWN-70); G-05's key gate is recorded as merged (#418 `d96d87e`); Meta template slots, approval and delivery are recorded as separate facts (ledger, 4 Nov block). Owner rulings on #428 (4 Nov 2026): OWN-74, an inbound message whose job died (by `markFailed` or `reclaimStalled`) now withdraws the drafts that were pending behind it before any later "yes" is read, and the merchant is told to record it again (G-122 item 9; migration 0190); OWN-75, a job that dies through `reclaimStalled` records fixed error text, never an earlier error, with a sanitised `failure_category` beside it. G-119 was ruled on 5 Nov 2026 as OWN-77 (route A: a staging-only, test-business-only, audited date-move and forced-failure procedure). It is NOT IMPLEMENTED (planned for PR B), so those steps and journeys stay BLOCKED until that procedure is merged and deployed to staging. OWN-73 (dead `payment.process`) and OWN-76 (dead `billing.process`) are approved and NOT IMPLEMENTED (PR B); the OWN-76 review thread on #428 stays open deliberately. The 5 Nov independent review of #428 fixed, RED first: a typed "yes", "no" or "cancel" that answered a newer request (or returned before reaching the withdrawn one) left a withdrawal behind a lost message untold, so the notice now follows such an answer (`apps/api/src/channels/meta-lost-message.integration.test.ts`); and six staging-check branches that a test could not fail, plus a quoted-empty `.env` value read as SET (`scripts/staging-readonly-check.services.test.mjs`).

**TEST YEARS AND TEST LAYOUT PHASE 4, 4 Nov 2026: #427 MERGED (`b8baf24`, squash of head `1bef603`); the Step 5 follow-up (config split, api-root rule, quote/PO/bill year boundary) is PR #428 (branch `angelo/magical-bell-yuy70g`), OPEN, NOT MERGED (the owner asked for it inside #427, which merged before it was pushed; the owner approved the follow-up PR on 4 Nov 2026).** Two integration tests asserted a document number with a literal year (`meta-plan-example`, `reports.integration.test.ts`). They now assert the number they issued, so they keep passing from 1 January 2027. A db test pins the Lagos year boundary (22:59:59.999Z and 23:00Z on 31 December) for every document writer: invoice, receipt, credit note, journal, and now quote, purchase order and supplier bill. For the last three this needed a small product change: `createQuote` and `createPurchaseOrder` take an optional `issuedAt`, and `recordPurchase` an optional `recordedAt` (the name `recordExpense` already uses, driving the posting date, the expense row, and the bill's number year, `billed_on` and `created_at`). Unset, which is every live caller, each keeps the clock exactly as before; no public request schema carries the field; no migration. `scripts/check-test-years.mjs` (a CI step) fails a new unannotated document-year literal in an integration test or fixture. Phase 4 moves the rate-limit module and its tests, and (on the owner's instruction that the approved plan included it) `client-address.ts` and its unit test, into `apps/api/src/http/`; imports only. `config.test.ts` (850 lines) is split by concern into eight files in `apps/api/src/config/` with `config.production.test.ts` moved beside them as `config/production.test.ts` (168 + 191 tests, names identical; `config.ts` stays at the root; its baseline entry removed, layout debt 40 to 39). `check-test-layout` now fails a test directly in `apps/api/src/` unless `API_ROOT_TESTS` names it with a reason; the list is the edge pair only (`edge-check.ts` and `edge-proxies.ts` stay at the root, owner decision D2, recorded as OWN-71). The web layout stays as it is (D5, recorded as OWN-72). Nothing from Step 5 is deferred. The original Phase 4 plan text is not in the repository, so the client-address scope rests on the owner's statement. Not deployed to staging; not staging accepted.

**SUBSCRIPTION CERTIFICATION, AUTOMATED HALF (P1-3), 4 Nov 2026: #426 MERGED (`5a3608c`, 4 Nov 2026; deployed by Deploy staging run 41841049324, since superseded by run 41890201057 on `b8baf24`; STAGING ACCEPTANCE PENDING).** A SUB-03 gap check, done requirement by requirement, found every lifecycle item covered at integration level. Three browser journeys were missing, and #426 adds them: a renewal paid in grace, a yearly renewal paid, and a cancellation that is kept or left to run. The acceptance matrix, the subscription audit, P1-3 and the staging walkthrough now name the specs. #426 also fixes `trial-notice-sweep.integration.test.ts`, which would have failed from 2026-11-14T09:30Z with no code change. Its pinned sweep clock was compared with the database `now()` claim stamp. A clock-drift audit of the 43 integration files that both read the clock and carry 2026 dates found no other time-bomb. This is CI evidence on a stand-in Paystack, not staging acceptance: SUB-ACC still needs the owner on staging (`docs/runbooks/billing-staging-walkthrough.md`). The year-literal and test-layout Phase 4 cleanup is authorised and comes next, as its own PR.

**REM-06 (merchant reminder screens) MERGED (#415, `131282f`, 3 Nov 2026, squash of final head `09854ab`; exact-head CI green 12 of 12; independent review 0 BLOCKING / 0 IMPORTANT; Codex at its usage limit). DEPLOYED TO STAGING (Deploy staging run 41676936858 on `131282f`, green); staging acceptance pending. Next: SUB-ACC and ACCEPT-01, which need a person on staging. #414 closed as superseded (its content is already on main).**

**REM-05 (scheduled and bulk reminders) MERGED (#413, `d11ed34`, 3 Nov 2026, squash of final head `14138bc`; exact-head CI green 12 of 12; CodeRabbit APPROVED `14138bc`, 14 of 14 pre-merge checks; 0 unresolved threads; independent reviews 0 BLOCKING / 0 IMPORTANT after two IMPORTANT findings were fixed; Codex at its usage limit). DEPLOYED TO STAGING (`main` CI run 41565201861, Deploy staging run 41565857377); STAGING ACCEPTANCE PENDING.** Migration 0189. Limits are engineering defaults recorded as OPEN OWNER DECISION OD-43. **(Historical: before #415 merged, REM-06 was in review; see the MERGED entry above.)**

**REM-03 MERGED, 3 Nov 2026, as #412 (`7b37e26`, squash of final head `bf5a86a`).** Exact-head CI green on all 11 workflow checks; 0 unresolved threads; independent read-only reviews 0 BLOCKING / 0 IMPORTANT on every head; the two CodeRabbit code findings (a WhatsApp STOP landing after the unit reservation; the refund on a failed STOP re-read, spec §4.3 rule 4) were fixed RED first. CodeRabbit's last formal state on `bf5a86a` was CHANGES_REQUESTED from a PR-description pre-merge check (the metering invariant was not named in the description); the description was corrected before the merge, which happened before CodeRabbit re-reviewed it. Codex at its usage limit (OWN-35). The superseded #410 was closed unmerged. Post-merge `main` CI run 41554267854 and Deploy staging run 41555019810 green: DEPLOYED TO STAGING; STAGING ACCEPTANCE PENDING. The whole-MVP remaining-work view is the last section of `REKODA_MVP_DELIVERY_LEDGER.md`.

**OD-34 RULED (OWN-69, 2 Nov 2026): customer opt-outs are channel-specific.** An email unsubscribe stops reminder email for that merchant and address only; WhatsApp STOP stops WhatsApp only; neither unsubscribes the other; both are per merchant. **REM-03 IN REVIEW** on `angelo/magical-bell-k057yd`: the email opt-out is now re-read immediately before the provider call (WhatsApp STOP is now re-read inside `sendCustomerText` after the unit reservation commits and before Meta is called, refunding the unit when the customer has opted out: a CodeRabbit finding on `746299b`, reproduced RED by `a WhatsApp STOP that commits after the gateway reserved the unit…`), so an unsubscribe that lands after the attempt opened still stops that email; `reminder-channel-optout.integration.test.ts` proves each channel honours only its own opt-out, per merchant, through the real WhatsApp gateway (RED first on the dispatch-time email case). Scheduled and bulk reminders (REM-05) dispatch each recipient through `ReminderService.send`, which calls `sendOne`, so they inherit the check. REM-03 has since merged (#412); see its entry above for the current status.

**REM-04 (merchant payment instructions) MERGED, 2 Nov 2026, as #409 (`90c369e`, squash; final head `c51593b`: exact-head CI run 41523473937 green, CodeRabbit check success and 0 unresolved threads, independent read-only review 0 BLOCKING / 0 IMPORTANT with its three important items fixed, Codex at its usage limit and never reviewed it, OWN-35). Migrations 0187 and 0188. DEPLOYED TO STAGING (`main` CI run 41525376326 and Deploy staging run 41526342374 green on `90c369e`; the deploy's "Staging answers with this commit" step passed); STAGING ACCEPTANCE PENDING.** REM-04 (OWN-64 Slice D, backend): owner-approved payment instructions (bank name, account name, ten-digit NUBAN; only the owner can save or clear them, the owner and delegate can read them), migrations 0187 and 0188 (all-or-nothing CHECK added NOT VALID, then validated), `GET/PUT/DELETE /v1/reminders/payment-instruction`; email and in-window WhatsApp reminders carry the approved account, the current balance and the invoice reference, and fall back to the public phone when none is approved (never invented). Out-of-window WhatsApp reminders are blocked (`window_closed_no_template`; no reminder template is configured or sent), so only email and in-window WhatsApp carry the account; the unused template parameters are unchanged. OWN-43 and OWN-64 stay OPEN until a reminder template exists; the merchant screen is in REM-06 (#415, `131282f`), merged; deployed to staging; staging acceptance pending. Merged (#409, `90c369e`); deployed to staging, not staging accepted, STAGING ACCEPTANCE PENDING. Next after this merge (historical): REM-05 and REM-03, both since merged; the current next step is SUB-ACC and ACCEPT-01 (each needs a person on staging).

**REM-02 (invoice reminder reliability) MERGED, 2 Nov 2026, as #406 (`60cfee8`, squash; final head `9bf96c4`: exact-head CI run 41499699429 green, CodeRabbit APPROVED on that head, independent review 0 BLOCKING / 0 IMPORTANT, 0 unresolved threads; the overlapping PR #407 was closed in favour of it). No migration; DEPLOYED TO STAGING (`main` CI run 41502231198 and Deploy staging run 41503379820 green); STAGING ACCEPTANCE PENDING. Next in sequence: REM-03, in review under OWN-69 (OD-34 ruled 2 Nov 2026: opt-outs are channel-specific).** RED-first tests: the dispatch balance re-read locks the invoice `FOR SHARE`; one reminder IN FLIGHT per invoice and channel whatever the idempotency key (advisory lock plus the `reminder_in_flight` refusal while another attempt is `sending`); **no cooldown or minimum interval exists** (the owner rejected the proposed 60-minute figure and has not approved 24 hours; when to remind again is the reminder cadence, REM-05, not REM-02); standalone `sendCustomerText` (no caller transaction: invoice reminders and the payment-link job) holds no transaction during the Meta call, refunds only a definite non-send (`SendFailed` with `notSent`) and keeps the unit after a timeout or any other error that does not prove the message was not sent; when Meta accepted the message but returned no message id, or writing its provider id fails, that standalone outcome stays `sent` with `providerIdUnrecorded` (never a failure, never resent, the unit stays spent; a 2xx with no id is flagged the same way on the `outerTx` path) and the reminder history records reason `provider_id_unrecorded`, with the outbound row id in the log. Callers that pass their own transaction (`outerTx`: the customer-message and inbound-message jobs) keep the single-transaction shape. For a `SendFailed` there, only `notSent` refunds the unit and an unknown `SendFailed` keeps it spent; a non-`SendFailed` error or a failed provider-id write after Meta accepted is rethrown into the caller's transaction, which can roll the reservation and outbound row back (an existing residual, not changed here; follow-up: a SAVEPOINT around the settle writes). Email `replyTo` is the merchant's billing email only when it is verified and can be decrypted; otherwise no reply-to is set (no fallback is approved; OD-42(b) open); the public opt-out route is limited to 10 requests per minute per visitor; void, credit, reversal and real-payment tests use the supported posting paths. Remaining: callback after timeout, the Slice B worker, REM-03 (OWN-69).

**REM-01 (trial reminders) MERGED, 2 Nov 2026, #405 as `79f9968` (migration 0186; NOT STAGING ACCEPTED). Post-merge CI on `main` was first blocked by a GitHub Actions billing failure (jobs not started); after billing recovered, CI run 41461494325 attempt 2 passed and staging was deployed by hand (Deploy staging run 41468489977, `e4f58a0`, which includes #405). DEPLOYED TO STAGING; staging acceptance pending.** SUB-05 MERGED as #404 (`def64c3`, 2 Nov 2026; staging acceptance pending). REM-01 gap check on `def64c3`: 7/2/1 reminders met with tests; a Meta delivery failure after acceptance was never applied, now fixed (#405): the `delivery.status` job marks the reminder `undelivered` (matched on business id and the recorded wamid; idempotent; never resent; the next stage still sends). Day 0 and trial-ended messages, and which approved template is the trial template, are OPEN OWNER DECISION OD-41. `scripts/staging-readonly-check.sh` now reports SET/UNSET for all five `META_*_TEMPLATE` slots (no values). Next: verify the trial template slot on staging, then the owner rules OD-41. OD-41 stays open and is not a merge gate: Day 0 and trial-ended messages need an approved template first, so if ruled in they follow in their own PR; the template mapping must be verified on staging.

**SUB-02a (OWN-58) MERGED, 2 Nov 2026 (#402, `920f2ac`; migration 0185; STAGING ACCEPTANCE PENDING).** Per-address billing-email confirmation limit across businesses (OWN-66): 5 an hour, 60 s apart; an unknown send outcome counts, only a definite refusal reverses. Final head `97f105c`: CI run 41435072069 green, final independent review 0 BLOCKING / 0 IMPORTANT, CodeRabbit review complete with 0 pre-merge errors (its stale change request from `509e68c` is superseded by the disposition comment on the PR; this autopilot cannot dismiss reviews). New OPEN owner decisions: OD-39 (allowance exhaustion) and OD-40 (month a top-up pack counts toward). ADR 0036 added. **SUB-04** gap check done on `920f2ac`: all requirements met in code; its only gap (dashboard meter ceiling computed in the browser) ships in the SUB-05 PR. **SUB-05** gap PR in progress on `angelo/magical-bell-n5xlq6`. **Blocked on a person with staging access:** SUB-03r and SUB-02a staging acceptance (`docs/runbooks/billing-staging-walkthrough.md` steps 17 to 21); this autopilot has no staging access.

**SUB-03r MERGED, 2 Nov 2026 (#400, `cefb6ee`; no migration; STAGING ACCEPTANCE PENDING).** The grace-reminder sweep no longer resends after an unknown send outcome (the claim is kept, OWN-47), claims and re-reads eligibility (including STOP/START) in one transaction, treats a missing billing template or sender as definite non-delivery (retried), and a failed claim release no longer aborts the pass. Known residual (accepted under OWN-47): a reminder day is not retried after an unknown outcome, so the day-5 reminder can be lost before the day-7 expiry; softening it is an owner product decision. Codex was unavailable (usage limit) and never reviewed this PR; it merged on OWN-35. Next in the owner's order: SUB-02a, still blocked until the owner confirms the per-address figures and whether an unknown-outcome send counts against the limit. Details: `REKODA_MVP_DELIVERY_LEDGER.md`.

**COMPLETION AUDIT AND TWO MERGES, 2 Nov 2026.** (1) #397 MERGED (`283ae06`): `@anthropic-ai/sdk` 0.135 to 1.3.0 with one credential per request (`X-Api-Key`, the SDK's Bearer header removed), `anthropic-version` pinned to `2026-10-21`, no sampling parameters, `ANTHROPIC_CUSTOM_HEADERS` refused, SDK logger off; it supersedes Dependabot #379 (closed; CodeRabbit cannot review bot-authored PRs). Not verified against the live API: the owner-run G-07 evaluation should confirm it. (2) #396 MERGED (`7f1adec`): a static file-and-assignment guard for who writes `businesses.plan` and `plan_expires_at` (G-62); the stronger database trigger is OPEN OWNER DECISION OD-37. (3) Codex was at its usage limit on every head of both PRs (recorded, not approval); independent read-only reviews and CodeRabbit gated them. (4) The completion audit is in `REKODA_PRODUCT_FEATURE_INVENTORY.md`, `REKODA_E2E_ACCEPTANCE_MATRIX.md`, `REKODA_SUBSCRIPTION_COMPLETION_AUDIT.md` and `REKODA_PRODUCTION_ROADMAP.md`; verdict unchanged (NOT READY); subscriptions NOT 100%; nothing staging-accepted since mid-October. **Next actions:** `cc369c5` is already deployed to staging (run 41378727482; deployed, not accepted); run the batched staging acceptance campaign (roadmap P0-6), the owner-run live AI evaluation (P0-7), owner calls on OD-37 and OD-38, and the external long poles (Meta templates and App Review, Paystack §47 answers, tax advice, production host and off-box backup destination). No production deployment was made.

**LIVE STATE, 29 Oct 2026 (verified on GitHub, not inferred).** (1) **GitHub Actions is blocked by billing:** jobs on `main` `25c4aaa` (CI run 40839824216) and the staging deploy of `3ac0a4f` (run 40839321249) failed in about 3 seconds with "The job was not started because recent account payments have failed or your spending limit needs to be increased". The same error stopped PR #379 on 28 Oct. Account action needed: fix the payment method or raise the Actions spending limit (Settings, Billing and plans). No required check was bypassed. (2) **Staging runs `262b883` at best:** the last successful Deploy staging run is 40835266714 on `262b883` (29 Oct 07:24 UTC). `311990d`, `3ac0a4f` and `25c4aaa` are merged but NOT confirmed deployed. Staging was not reachable from the engineering sandbox (proxy 403), so no health, migration or browser evidence was gathered and NOTHING is STAGING ACCEPTED. (3) **Subscription staging acceptance:** the walkthrough result table in `docs/runbooks/billing-staging-walkthrough.md` is empty; all 18 steps are MERGED with automated tests and STAGING ACCEPTANCE PENDING. (4) **Open PRs:** #387 (G-62 guard), #390 (walkthrough evidence docs), #388 (G-28 row metadata), #384 (G-118, two owner-decision threads open), #379 (Anthropic SDK 1.3.0, held). (5) **Open owner decisions:** G-118 net versus gross wording; N2 product ranking (A, B or C); G-116 fully refunded payment fee; G-110 yearly/monthly switch while overdue; OD-34 email opt-out scope; OD-2 (VAT) narrowed. OD-32 is RULED (OWN-58), not open. (6) **Scheduled routine:** its stored prompt could not be read or edited from the engineering sandbox (no routine tool, no scheduled jobs in session); a replacement prompt is attached to the 29 Oct report and must be pasted by the owner.

**N1 customer debt reminders, slice A MERGED (29 Oct 2026, #368, `311990d`; migration 0184; STAGING ACCEPTANCE PENDING; NOT LIVE).** `POST /v1/reminders/send` sends an immediate payment reminder for one unpaid invoice on WhatsApp and email (`channels: 'auto'` tries WhatsApp first and email as well when the customer has an address; each channel is its own attempt, key `<key>:<channel>` and history row). Balance, contact, opt-out and merchant attestation are re-read in the transaction that writes the `sending` row; the provider is called after it commits; an unknown outcome is `uncertain` and never resent; a `sending` row older than 10 minutes reads as uncertain. Migration 0184; reusable channel policy `packages/core/src/notification-policy.ts`; public opt-out page `/reminders/opt-out`. Refused on every channel (`reminders_not_released`) until the owner sets `REKODA_CUSTOMER_REMINDERS=1` (default off, after legal sign-off); email also needs `REKODA_EMAIL_PROVIDER`, a verified sender and `REKODA_WEB_URL`; WhatsApp only inside the 24-hour window (no reminder template is configured; nothing is substituted). No real Resend, Meta or customer message has been sent; legal sign-off on customer email is not given (OWN-62). Known minor follow-ups from the independent review of #368: prepare decrypts both contact facets whatever the channel (a corrupt unused facet turns a request into a 500); a failure before the provider call is recorded as uncertain; a send over 10 minutes stays uncertain after the stale sweep. Not built: slices B (scheduled), C (bulk), D (web and WhatsApp controls, public-phone and customer-email entry screens), business-email onboarding collection and routing other notification flows through the policy.

**G-28 stock journey MERGED (29 Oct 2026, #394, `2e3425b`; no migration; test only; STAGING ACCEPTANCE PENDING): `apps/web/e2e/stock.spec.ts` shows an empty shelf, that sending a purchase order does not count stock, and that marking it received puts 10 on the shelf at ₦5,000 each (default desktop-size browser, not phone width), shows the product in the stock CSV export (only the product name is asserted, not quantity or cost), with one +10 inventory movement and a balanced Dr 1200 / Cr 2000 ledger. CI was green on the PR head `015b5c5` (run 40859117608), Codex and CodeRabbit clean there. The push CI on main `2e3425b` (run 40888023014) FAILED in about 4 seconds with no job body run (Actions failed instantly on and off between 28 Oct 22:44 and 29 Oct 00:28 UTC and again from 29 Oct 14:05 until 1 Nov 2026; runs are green again from 1 Nov), so main `2e3425b` has no green CI of its own and its staging deploy was skipped; main `c868cce` (#384) was likewise unrun until its re-run on 1 Nov (attempt 2; confirm its result before relying on it). Still NOT started under G-28: the other export journeys, desktop width, a part-paid receipt, stock after a sale, the stocktake form and the paid-checkout path.**

**G-28 team roles journey MERGED (29 Oct 2026, #391, `561a9c7`; no migration; test only; STAGING ACCEPTANCE PENDING): `apps/web/e2e/team.spec.ts` invites an accountant, shows the trial seat-limit refusal, signs the accountant and a helper in on separate phone-width contexts and asserts the screens each role gets, and shows removal ends the accountant's already-open session. Exact-head CI green, Codex and CodeRabbit clean. Still NOT started under G-28: the other export journeys, desktop width, the paid-checkout path (the stock journey is merged in #394).**

**G-28 catalogue-to-storefront journey MERGED (29 Oct 2026, #376, `3ac0a4f`; no migration; STAGING ACCEPTANCE PENDING): `apps/web/e2e/storefront.spec.ts` drives catalogue to shop as the owner and reads the shop as an anonymous customer at phone width (only a priced, listed product appears; a closed or never-made shop is not-found; no sideways scroll; the business id is not in the HTML), and a customer order becomes one confirmed order and one unpaid invoice with a balanced ledger (order, invoice and ledger links asserted). It also fixes a dashboard dead end: an empty catalogue now offers the Add a product form to roles that can record trade. Exact-head CI green (run 40830803825), Codex and CodeRabbit clean on the final head. Still NOT started under G-28 at that point: stock, team and export journeys, desktop width, and the paid-checkout path on the shop (team is merged in #391, stock in #394). GitHub Actions failed instantly on every job for about a day (26 to 29 Oct 2026) and then recovered; cause not shown to the engineering session.**

**N2 slice 1 MERGED (26 Oct 2026, #372, `6e10e5b`; no migration; STAGING ACCEPTANCE PENDING): period comparison engine in `@rekoda/core` (`period-compare.ts`, `resolveCustomRange`) and `GET /v1/reports/compare?from&to` (Lagos days; neither given means the month so far; an unfinished range is stopped at today and says so; percentages only where the earlier base is positive; no profit field; cash movement read from the ledger's cash accounts, recorded spending kept separate). It also fixed `summaryFor`, which feeds the chat sales and spending answers: withdrawn expenses were counted as spending, reversed, failed or pending payments as money in, and credit notes and refunds were invisible (RED tests in `packages/db/src/reports.integration.test.ts`). Independent review 0 BLOCKING / 0 IMPORTANT; Codex and CodeRabbit clean on the final head. OPEN GAP G-118: `summaryFor` still computes sales, credit notes, collected cash, refunds and spending from the operational tables, while the spec says reports read the ledger (only cash in and out are ledger-based); `summaryFor` is therefore NOT complete against the spec. Not started: trends, PDF and Excel, web charts, natural-language custom ranges. Product rankings (slice 2) wait on an OPEN OWNER DECISION recorded in the backlog N2 row: chat sale lines are free text with no product link. #367 and #368 remain with their own sessions; G-28 slices are being merged by another session (#371).**

**N3 MERGED (26 Oct 2026, #369, `f456a5e`; no migration; STAGING ACCEPTANCE PENDING once deployed): the deterministic `resend` command works on every plan, lapsed and Integrate-only included (OWN-45, OWN-60), with the view-only role guard kept. Residuals (readiness G-67): purged stored objects are not filtered before the resend job (OWN-60), a delegate's resend carries the owner STOP override, and retrieving a specific older document has no path. Independent review 0 BLOCKING / 0 IMPORTANT; Codex and CodeRabbit clean on the final head. Open interactive PRs at the time: #367 (G-109 milestone strip) and #368 (N1 slice A), owned by other sessions. Next: G-28 populated browser journeys, then N2; N1 slices B to D only after #368 merges.**

**Billing Slice A MERGED (25 Oct 2026, #364, `485b915`; migration 0182; main CI green on the PR head; STAGING ACCEPTANCE PENDING).** A merchant opens any payment from the billing history as a neutral payment record (states, applied period, print or PDF; never a tax document). **Slices B and C are MERGED (#365, `f85501a`, 25 Oct 2026; migration 0183; main CI green on the PR head e17f891; STAGING ACCEPTANCE PENDING):** four browser journeys (declined card then retry, late payment on a replaced checkout, refund, lapsed plan restarted by paying; mobile and desktop, against a Paystack stand-in) and uncertain-email-delivery handling (one retry under the same Resend idempotency key, link kept and counted, the page says the mail may or may not arrive). **Staging infrastructure recovered (25 Oct 2026, owner-reported):** the Hetzner host had lost its GitHub read credential (Deploy staging runs 118 and 119 failed at `git fetch`: no username). The owner configured a dedicated read-only SSH deploy key, switched the checkout's origin to SSH, and verified `git ls-remote` and `git fetch --prune`. Deploy staging run 120 (workflow_dispatch) then deployed `485b915` through the unmodified deploy script: health `{status ok, database up, migrations 183, release staging-485b915}`, api, web, worker and postgres healthy. The owner also cleared Docker build cache (19.79 GB to 4.13 GB; 15.66 GB recovered; free disk about 13 GB to 28 GB; utilisation 65% to 24%), keeping the current and rollback images; no further cleanup is needed. Those figures are owner-reported, not read from the host by Claude. Known minor imprecision in `scripts/staging-readonly-check.sh`: its recent-error count reads a failed `dc logs` with no matching text as `0`; read the count as unreliable if the services section shows a service down. The disk and memory preflight, release retention and sequential api-then-web builds are unchanged. #365 (`f85501a`) is merged but NOT yet deployed at the time of writing. Next: real Paystack test-mode acceptance on staging (`docs/runbooks/billing-staging-walkthrough.md`, `scripts/staging-readonly-check.sh`), which needs the owner to run the read-only check and to supply the Paystack, Resend and Meta dashboard settings.

**G-109 trial reminders (25 Oct 2026): MERGED as #362 (`e2c3675`, squash, 25 Oct 2026 21:13Z; migrations 0180 and 0181). Main CI green; Deploy staging run 117 succeeded and its "Staging answers with this commit" step passed. CODE MERGED, DEPLOYED TO STAGING, NOT PROVIDER-VERIFIED, NOT STAGING ACCEPTED: the Meta template is not approved (`docs/runbooks/meta-trial-template.md`), so nothing has been sent to a real owner. The merge was made through GitHub's web merge under the owner's account; the audit trail available to the engineering session cannot say whether a person or an automation pressed it. The pre-merge final read-only review of the delta after `cbc5ce7` did not happen before the merge; a retrospective read-only review of the merged code found 0 BLOCKING and 0 IMPORTANT (one stale comment and an undocumented dependency on the migrating role bypassing RLS, now documented). Billing Slice A (payment record page) follows.** (Note: `docs/runbooks/meta-trial-template.md`, named above, was superseded by `docs/runbooks/meta-whatsapp-templates.md` in PR A and no longer exists.)

Design of the sweep: an hourly worker sweep sends a Meta utility template at 7, 2 and 1 days of trial left (`META_TRIAL_TEMPLATE`, inert while unset; the template is not approved and nothing has been sent to a real owner). Owner ruling 25 Oct 2026: no lock across the Meta call, a final eligibility check (plan, trial end, consent) immediately before dispatch (`suppressed` when it fails), no automatic resend of an unknown outcome, the in-flight race stated honestly, transactional reminders only. Migrations 0180 and 0181 (0181 is the OD-33 discovery function `sweep_trial_candidates`, OWN-57). Next billing slices: the merchant payment record page (PR #364, neutral wording; not a VAT or tax invoice), browser journeys for expiry, reactivation, failed payment and refund, uncertain-send handling for billing-email verification, then real Paystack test-mode staging acceptance.

**G-116 MERGED (24 Oct 2026, #347, `cdee03e`; no migration): an order's processing fee resolves from ESTIMATED to ACTUAL when its invoice balance is zero, every included verified provider payment is settled and each included provider fee is non-null and greater than zero; fully refunded and merchant-recorded payments are excluded from that set (`markSettlements`, `recordMerchantPayment`). An order with no invoice link resolves instead when its linked verified provider payments together cover the order total. STAGING ACCEPTANCE PENDING. Open residuals are in the G-116 readiness row.**

**G-102 (24 Oct 2026): slice 1 (API) MERGED as #344; owner rulings OWN-50 to OWN-53 recorded in #346 (`13d4124`);
slice 2a, lost-checkout-link recovery, is MERGED as #349 (`f62e6d5`, migration 0173; test-mode only; staging acceptance pending).** Slice 2b (billing-email mailbox
verification, OWN-51; migration 0174; mock/none email sender until Cloudflare email is configured; a LIVE Paystack key refuses to start a
checkout until the mailbox is proven, a test key does not; `REKODA_EMAIL_PROVIDER`) is MERGED as #351 (`2f84410`, migration 0174; backend only; staging acceptance pending; its request limits are open owner decision OD-32). Remaining G-102
order: 2c the billing
page (and the page the emailed link opens, `/app/billing/confirm-email`), 2d billing-email erasure in the account-deletion work (OWN-52, backlog rows 19/20/N4). The slice-2a design
(per-attempt provider references, verify-before-replace, a late duplicate payment flagged for an operator refund) is
Claude's proposal and awaits the owner's confirmation. Provenance note: #347 (G-116) was opened and merged under the
owner's GitHub account during this run without this run's involvement, and commit `811baa5` has no identified author;
ask the owner whether another session is driving this repository.

**G-102 slice 2c (24 Oct 2026): the merchant billing page is CODE COMPLETE and its PR is OPEN (web, plus one additive field on the billing overview: `superseded` per charge in `packages/contracts` and `apps/api/src/billing/billing.service.ts`; no migration; staging acceptance pending).** `/app/billing` shows trial days left, the billing email card, a Pay with Paystack action and the lost-link recovery for the newest waiting charge; `/app/billing/confirm-email` spends the fragment token. Next: 2d (billing-email erasure, OWN-52). Local verification used a Paystack test double on a throwaway Postgres; the pay journey is not in CI e2e. UI verified: light theme at 1280 and 390 pixel widths, the pay, lost-link, confirm-page and email states by screenshot, first keyboard focus ("Skip to content"), and `billing.spec.ts` 9 of 9 on the first commit. NOT verified: 360, 375, 768 and 1440 widths, dark theme, screen readers, full keyboard order through the pay and recovery forms, and the recovery journey after a rejected address (no component-test setup, and no Paystack double in CI e2e). The overview now carries `superseded` per charge (additive contract field), so the page never offers a replaced charge for payment and history reads it as "Replaced by a newer choice".

**Autopilot playbook v4 installed (22 Oct 2026, #300); OWN-30 to OWN-33 recorded.**
`docs/REKODA_MVP_AUTOPILOT_PLAYBOOK.md` is now the routine's operating playbook (summary in
`CLAUDE.md` §7a). Priority order: finish the in-flight PR; operational safety before the Admin UI
(G-02 off-box encrypted backups and isolated restore proof, G-12/G-20 OTP and WhatsApp failure
alerts, G-18 outbox backoff, G-10 sweeps, CI and deploy stability); then Chat, hosted-storefront
Integrate and Complete acceptance; then the minimal Central Admin; then external gates and
production readiness. OWN-30 (VAT is a SaaS-scope decision, not a legal exemption; Rekoda's own
subscription VAT needs professional review) is in `REKODA_OWNER_DECISIONS.md`; the G-11 code
audit has NOT started. Main merges are serialized so each push run the staging deploy needs finishes
and deploys before the next merge (CI no longer cancels a `main` run once #331 is merged). Compact state at merge: `main` `e4b9b05` (#301, G-44; before it #299,
G-99 and #298, G-78). OWN-31 (G-87), OWN-32 (G-92(5), revises OD-23 D3) and OWN-33 (G-115) were
ruled on 22 Oct 2026 and are recorded in `REKODA_OWNER_DECISIONS.md`. Owner-held: off-box backup
destination, G-09 branch protection, G-05 live Paystack, G-03 Meta, tax and legal review. Next safe
step: G-87 with G-92(5) and G-115 are merged; G-02 is merged as #308 (code complete, not enabled, no off-box drill yet). G-12/G-20 are partly merged as #310 (counters on ops health; the alert G-26 merged as #318 and draft clearing as #320). G-18 (outbox backoff, migration 0168) is MERGED as #312 (`68c5169`, 22 Oct 2026): deployed to staging, staging acceptance pending. G-10 (sweep first pass at boot, wall-clock reclaim, lease heartbeat, per-claim fencing) is MERGED as #314 (`75521f4`, 22 Oct 2026): deployed to staging, staging acceptance pending. G-67 is merged (#322, `b8dbd0b`); next engineering step: `REKODA_LAUNCH_BACKLOG.md` row 6 (G-40, G-58). The alert path (G-26, #318) and G-20 draft clearing (#320) are merged and on staging. The alert path polls a process that holds `WORKER_DATABASE_URL` (`meta` is `null` without it) and alerts on dead, overdue or backlogged jobs, flagged or unprocessed Paystack and Meta webhooks, and WhatsApp delivery failures (`packages/core/src/ops-alerts.ts`); there is no OTP-failure or backup alert yet (G-12, G-02), and nothing pages anyone until the owner sets `REKODA_ALERT_WEBHOOK_URL` (G-26).

**Review policy (OWN-35, 22 Oct 2026): CodeRabbit is the primary AI PR reviewer; Codex is optional.** A Codex quota limit is `UNAVAILABLE — QUOTA`, not approval or failure, and never blocks CodeRabbit or eligible work. Playbook section "Reviewer hierarchy" has the procedure. **G-115 Option B (OWN-34):** operator-defined subscription arrangements of ANY length are never auto-prorated; origin is stored in `businesses.subscription_origin` (migration 0167).

**G-81 (owner-prioritised interstitial, OD-23 / OWN-21): MERGED 7 Oct 2026 (#262,
`88b577c`, migration 0158); staging acceptance pending.** A purchase that may be one
already waiting or booked in the last 24 hours is held and asked "same or separate";
the purchase work refuses a booked duplicate under a lock before any posting. G-81
closes Chat purchase collision handling and protects Chat against booked purchase
facts, including bookings from a PO that committed before the chat yes (a receive
still in flight was not seen until G-89). G-89 (dashboard PO receive compared with
Chat bookings, SAME links the PO to the Chat purchase, SEPARATE receives it) is
merged (#263 as `3d462c1`, migration 0159) and deployed to staging (`staging-3d462c1`), staging acceptance pending, NOT closed
and required pre-public-launch, so the system-wide invariant is not certified until G-89 closes. G-88 (purchases carry no `posting_purpose`)
recorded, not fixed. G-90 (purchase-identity copy issues) and G-92 (reference parser and held-question
residuals) recorded, not fixed. G-92(5) books one real purchase twice with no
model error under OD-23 D3 as ruled (two different same-kind documents for one
purchase), for the owner to revisit.

**Build 1 (G-48) accepted (26 Sep 2026):**

- G-48: STAGING ACCEPTED (#252, merged as `b9c9562`, deployed to staging).
- J2 real-handset acceptance: PASS.

**Build 3 (G-77) accepted (27 Sep 2026, reported by the owner):**

- G-77: STAGING ACCEPTED (#254, merged as `ce4755a`).
- Physical staging evidence (reported by the owner, recorded 8 Oct 2026, staging at
  `88b577c`): the public API was exercised on the Safe Deal test business through one
  application ("G77 Staging Test"). Two keyed paid sales of ₦10,000 each (`INV-2026-000014`,
  `INV-2026-000015`) each added exactly one invoice, payment, allocation, merchant
  verification, claim, receipt and ledger transaction, with distinct `sale-k-…` /
  `api:sale-k-…` identities (never the application id, never the raw key). A replay
  returned the original response and the same key with another body answered 400; both
  left the seven financial tables unchanged (zero new financial records). They still
  write operational state (the rate limit, an `API_REQUEST_UNITS` unit for the live
  key), so this proves financial idempotency, not the absence of every write. Details in the G-77 row of
  `REKODA_LAUNCH_READINESS.md`.
- To run it, the `developer_api_starter` add-on had to be granted directly in staging
  data: nothing in the product grants it (G-17), and API applications and keys have no
  dashboard UI (G-94).

**Build 2 (G-49) accepted (reported by the owner):**

- G-49: STAGING ACCEPTED (#253 merged as `ea7c7db`; the dashboard
  confirmation form fixed by #256, merged as `2abb8a1`, after staging found
  it resetting the amount to the balance on 28 Sep 2026).
- Physical staging evidence (reported by the owner, recorded 8 Oct 2026): a ₦120,000
  transfer against a ₦100,000 invoice, in WhatsApp (previewed ₦100,000 applied and ₦20,000
  customer credit) and on the dashboard (a confirmation step first); after the yes, one ₦120,000 payment, a
  ₦100,000 allocation, ₦20,000 customer credit, a ₦120,000 receipt and ₦0 owing. On the
  dashboard the first submit created no financial records (row counts checked), the invoice ended `paid`,
  and the posting was DR 1020 Bank ₦120,000, CR 1100 Accounts Receivable ₦100,000, CR 2300
  Customer credits ₦20,000. A WhatsApp confirmation made stale by a balance change was
  refused and created no new financial records. Details in the G-49 row of
  `REKODA_LAUNCH_READINESS.md`.

**Status board (8 Oct 2026). Acceptance and engineering are separate lanes; each build
keeps its own status, and none is accepted because a related one passed.**

| Build                               | PR (merge)       | Status                                                      |
| ----------------------------------- | ---------------- | ----------------------------------------------------------- |
| G-48 receipt for a paid sale        | #252 (`b9c9562`) | STAGING ACCEPTED                                            |
| G-49 merchant overpayment           | #253, #256       | STAGING ACCEPTED                                            |
| G-77 public API sale identity       | #254 (`ce4755a`) | STAGING ACCEPTED                                            |
| G-61 purchase funding account       | #255 (`6df1b91`) | MERGED, staging acceptance pending                          |
| G-23 draft expiry                   | #258 (`f5fb1ce`) | MERGED, staging acceptance pending                          |
| Build 6 conversational continuation | #260 (`3612fcf`) | MERGED, staging acceptance pending                          |
| G-68 / G-24 routing, STOP/START     | #259 (`f5ef123`) | MERGED, staging acceptance pending                          |
| G-65 Chat entitlement on commands   | #261 (`29dc934`) | MERGED, staging acceptance pending                          |
| G-81 Chat purchase identity         | #262 (`88b577c`) | MERGED, staging acceptance pending                          |
| G-89 dashboard PO receive vs Chat   | #263 (`3d462c1`) | MERGED, DEPLOYED TO STAGING, acceptance pending             |
| G-80 natural Nigerian opt-outs      | #265 (`f2a155a`) | MERGED, DEPLOYED TO STAGING, acceptance pending             |
| G-85 marks on short answers         | #266 (`e539439`) | MERGED, staging acceptance pending                          |
| Build 9 command-bus enforcement     | #267 (`8b59d26`) | MERGED, staging acceptance pending                          |
| G-95 reverse released bank lines    | #268 (`c499d15`) | MERGED, DEPLOYED TO STAGING, acceptance pending             |
| G-97 forgotten statement day        | #269 (`072db70`) | MERGED, DEPLOYED TO STAGING, acceptance pending             |
| G-57 view-only AI authorisation     | #270 (`9752971`) | MERGED, staging acceptance pending                          |
| G-60 privacy-gateway identity       | #271 (`c5b2c8a`) | MERGED, DEPLOYED TO STAGING, acceptance pending             |
| G-07 AI launch evaluation harness   | #273 (`044eb40`) | MERGED; live real-model eval and staging acceptance pending |
| G-59 model-family pricing           | #274 (`5087f95`) | MERGED, staging acceptance pending                          |

**Staging acceptance queue (the owner, in this order; none accepted, and CI is not acceptance):** G-61, G-23, Build 6, G-68 / G-24,
G-65, G-81, G-89, G-80, G-85, Build 9, G-95, G-97, G-57, G-60, G-07 with G-30 (merged 20 Oct 2026 as `044eb40`; G-07's acceptance is the
owner-run live AI evaluation, now unblocked by G-59), G-59 (merged as `5087f95`). G-89, G-80 and G-85 may be tested first while they are fresh; that waives
nothing earlier.

**Acceptance is BATCHED (owner, 19 Oct 2026).** Physical staging acceptance is no longer run after each
hardening PR. Every PR still needs review and CI, and staging deployment continues normally, but
acceptance stays PENDING until the remaining hardening train is merged and deployed; then one coordinated
staging and end-to-end campaign covers the whole queue above, including the paid live AI evaluation
(G-07). CI or a deployment is never "STAGING ACCEPTED". Items already STAGING ACCEPTED keep that status
and are not retested.

**Launch-closeout engineering order (owner, 19 Oct 2026; supersedes the 8 Oct order below for
everything after G-60; changed only by a verified new financial, privacy or authorization blocker):**

1. **G-07**, AI launch evaluation harness (MERGED 20 Oct 2026, #273 as `044eb40`; HARNESS CODE COMPLETE; LIVE REAL-MODEL EVALUATION PENDING; STAGING ACCEPTANCE PENDING). Builds and
   proves the harness; the paid live evaluation is NOT run in the PR (owner-run, in the batched
   acceptance campaign, after G-59).
2. **G-59**, model-family pricing correctness (`modelFamily()` matches by substring). MERGED 20 Oct 2026 (#274, `5087f95`); staging acceptance pending.
   2a. **Subscription / trial / billing lifecycle hardening** (audit 20 Oct 2026 recorded as G-102 to G-110 and OD-25 to OD-27 in `REKODA_LAUNCH_READINESS.md`; G-103, a paying merchant's books deletable by retention, first) (owner, 20 Oct 2026, via the MVP autopilot routine): a full audit and certification of trial, plans, upgrades, downgrades, renewal, grace, packs and billing UI (G-62, G-69 and the renewal "payment did not go through" copy among the known items). The owner ruled the MVP free trial is **14 days**, superseding 30 (OWN-27; contradiction 14 in `REKODA_LAUNCH_READINESS.md` §15); the constant, copy and a retired-claim guard merged in PR #278 (`4074afe`, 21 Oct 2026). Trials begun before it keep their stored date, so the lapse reply names no length.
3. **G-96**, storefront concurrent-submit metering / in-flight order race.
4. **G-98**, a bank line from a closed accounting period must refuse cleanly (answers 500 today).
5. **G-92(5)**, one real purchase can still be booked twice in the documented reference edge.
6. **G-87**, a purchase re-read as an expense can bypass purchase identity protection (PR #306 open, not merged).
7. **G-99**, command-bus member-role context / enforcement architecture.
8. **G-53**, MERGED (#291, `187e7ca`; `out_of_stock`). The two-customer last-unit race now has an integration test (PR `test/g53-last-unit-race`: one `placed`, one `out_of_stock`, stock 0, one order, one order unit and one document unit; it fails with a 500 when the catch is removed). Staging acceptance is still pending.
9. The documented Paystack order-fee pricing mismatch.

**Immediate engineering order (owner, 8 Oct 2026; supersedes the earlier assumption that
Build 9 follows G-65 directly; the long-term roadmap is otherwise unchanged):**

1. **G-80, natural Nigerian opt-outs (MERGED, #265 as `f2a155a`; staging acceptance pending).** G-24 made STOP/START exact and
   deterministic, but natural opt-outs (`abeg stop`, `stop abeg`, `abeg stop am`,
   `no send me again`, `stop o`) went to the model, so protecting a merchant's consent
   depended on a model call. PR #265 made them a typed STOP from a closed list.
2. **G-85 (MERGED, #266 as `e539439`; staging acceptance pending)**, combining or overlay marks on short deterministic answers: the same safety
   boundary as G-80.
3. **Build 9 (MERGED, #267 as `8b59d26`; staging deployment to be confirmed by `/health`; staging acceptance pending)**, command-bus production enforcement: all fourteen flags default on,
   `0` the per-command rollback (PlaceOrder's `0` refuses orders instead), any other value
   invalid (OD-4, approved as OWN-22). Angelo ran the pre-merge staging check on 8 Oct 2026: no
   `REKODA_COMMAND_*` value in `.env`, in what Compose resolves, or in the running api or
   worker (SAFE). Its reviews recorded two pre-existing gaps: G-95 (releasing a classified bank line leaves
   its journal posted, so classifying it again posts a second journal; owner decision
   OD-24) and G-96 (two simultaneous submits of one storefront form meter two units for
   one order; a mid-flight price change answers 500).
4. **G-95 (MERGED, #268 as `c499d15`; DEPLOYED TO STAGING as `staging-c499d15`, `/health` ok;
   STAGING ACCEPTANCE PENDING)**, releasing a classified bank line reverses the journal Rekoda
   wrote for it (OD-24 approved as OWN-23, Option A; no migration). Found while fixing it:
   G-97 (below) and G-98 (classifying a line from a closed month answers 500; OPEN).
5. **G-97 (MERGED, #269 as `072db70`; DEPLOYED TO STAGING as `staging-072db70`, `/health` ok;
   STAGING ACCEPTANCE PENDING)**, forgetting a statement day reverses the classifications
   made on its lines in the same transaction, ordinary matched postings untouched (OWN-24,
   10 Oct 2026; no migration). Moved ahead of G-57 by the owner: it books one bank movement
   twice. G-96 and G-98 stay OPEN and separate.
6. **G-57 (MERGED, #270 as `9752971`; STAGING ACCEPTANCE PENDING)**, a view-only member's clear record or ambiguous text is
   refused or asked for a question before `AI_ACTIONS` and the model, and a view-only photo before
   any download or vision (OWN-25; no migration). Found while fixing it: G-99 (the command bus
   carries no member role; chat role enforcement lives in the handler; OPEN).
7. **G-60 (MERGED, #271 as `c5b2c8a`, 15 Oct 2026; deployed to staging; STAGING ACCEPTANCE PENDING)**, privacy-gateway identity correctness: one token per customer with a deterministic
   reply display composed from every facet typed (name first), tokens opaque to the known-name pass, a typed
   `IdentityConflict` from `addIdentityFacet`, and the storefront handling only that conflict (no migration).
8. **G-07** (the AI launch harness, then the owner's live eval) **and G-59** (model-family
   pricing matched by substring). The Nigerian evaluation corpus belongs with G-07; it has no
   gap ID of its own. Superseded for ordering by the 19 Oct launch-closeout order above.

**Build 4 (G-61): CODE COMPLETE and MERGED (#255 as `6df1b91`, 28 Sep
2026); deployed to staging (every staging release since #255 contains it); staging
acceptance pending (run by the owner), not yet accepted.** Was branch
`fix/g61-purchase-payment-method` off `main` at `ce4755a`. The paid part
of a stock purchase now leaves the account the merchant named (cash or transfer), the preview says which, and money paid
from an account nobody named is asked about, never defaulted; the ledger
builder and the repository refuse a paid amount with no method.
Purchase-order receive requires the method when anything is paid. No
migration. After merge: a transfer, a cash, a credit and a part-paid
purchase in chat, and a paid PO receive, on staging.

**Build 5 (G-23): MERGED as `f5fb1ce` (#258); staging acceptance pending. As
recorded while in review (1 Oct 2026):** branch `fix/g23-draft-expiry` off `main` at `2abb8a1`. A
preview is confirmable only inside its confirmation window:
`command_drafts.expires_at` (migration 0153) from `CONFIRMATION_TTL_SECONDS`
(300 seconds, the HIGH_RISK window), a claim that carries `expires_at > now`
itself, and a new `expired` state (separate from G-61's `abandoned`). A
"yes" to an expired preview records and meters nothing and says it expired.
After merge, on staging: a sale confirmed inside five minutes records
normally; a fresh sale answered "yes" after more than five minutes gets the
expiry sentence and zero financial rows. (G-23 has since MERGED as
`f5fb1ce`, #258.)

**Build 7 (G-68 Phases 1 and 2 and G-24): MERGED 2 Oct 2026 as `f5ef123` (#259);
staging acceptance pending. As recorded while in review (1 Oct 2026):** PR #259, branch
`fix/g68-g24-nigerian-chat-routing`, rebased onto `main` at `3612fcf`. Owner decision OWN-18: standard English, Nigerian
English, Nigerian Pidgin and code-switching are first-class merchant
registers. `na so` confirms like `yes` (a leading `na` is no longer stripped
as a filler), high-confidence Pidgin whole-message commands are free and
deterministic, a bare "no" with nothing waiting gets an honest reply instead
of silence, and STOP/START are read by one exact matcher on the raw message
for the merchant router, the customer thread and tapped replies, so a
padded keyword changes nobody's consent. REBASED onto Build 6 (`3612fcf`)
and Phase 2 added through its typed continuation state: Pidgin period
answers resume "Which period?", an uncountable window keeps it open, a
numbered list is consumed by a correct "2" (no production question shows a
numbered list yet, so this path is reachable only from tests), and the G-61 funding question
takes a short "bank" or "cash" (migration 0155, `expects = funding_source`;
0156 marks an undone rebuild and allows one continuation per message per
member; 0157 records which member drafted a preview and what a rebuild was built from)
with a FRESH preview, never executing the retired draft. After merge, on
staging: `na so` to a fresh preview records it; `no` with nothing waiting is
answered; J17 including the padded `start`; a POS purchase answered "bank"
shows a new preview and records only after yes.

Review rounds since added: a questioned yes ("na so?") confirms nothing;
the funding rebuild is one-shot (a resend closes the question too) and is
taken only within 1800 seconds of the first ask (OD-19); the two-ask
erasure breaks on ANY message between the asks (stricter than base for free
English commands); the STOP decoration cap is OD-20; more positive emoji do not confirm
(OD-21, owner ruling OWN-19); a question-shaped STOP opts out (OD-22, owner
ruling OWN-20).

**MERGED (1 Oct 2026, Build 6, conversational continuation state; #260 as
`3612fcf`; staging acceptance pending):** was branch
`feat/conversation-continuation-state` off `main` at `f5fb1ce` (G-23, #258).
"How much did I sell?" with no period is answered "Which period?", and a
short "last month" resumes it from SQL with no model call; "what about this
week" continues the read just answered. State is `conversation_continuations`
(migration 0154): typed, scoped to the business AND the member who was asked,
newest wins, one-shot clarifications claimed atomically, expiring after
`CONTINUATION_TTL_SECONDS` (600, an implementation value for the owner to
confirm, OD-14). It only ever resumes a read and never claims or revives a
command draft (G-23, G-61 unchanged). Numbered-option state is representable; number
routing, Pidgin answers and "send it as PDF" belong to later builds.
Answering the G-61 funding-source question ("bank", "cash") was NOT
representable in Build 6; Build 7 (#259) makes it so with migration 0155.
Build 6's note was: Build 7 must widen the `expects` CHECK in a new migration
and answer it through a separate write path that shows a FRESH purchase
preview, never by executing the retired draft. Resumed reads are free (no
`AI_ACTIONS` unit); as built in Build 6 they were not plan- or
entitlement-gated, which Build 8 (G-65) changed: they now follow `records`,
refused to a live plan without Chat and kept on a lapsed one. Each re-opens
the 600-second window. Retired rows persist (opaque
tokens and enums only) until the business is deleted. A Query's draft is no
longer what a "yes", "no" or correction is about (erasure, expiry and
supersession still count it), but a "yes" never reaches past a read: after a
question asked since the newest live preview, each "yes" retires the newest
such question's draft and points back at the preview ("There is still a
preview waiting from before the last question..."), and the yes after the
last question confirms it: exactly as many yeses as base took (one per
question, then one). The pointer fires only for a delivered financial
preview, and any other waiting draft gets base's answer.
A resumed read records a read-only Query draft, the footprint base left, so
it shields a preview and breaks an erasure pair like any question. A
single-yes confirmation past a read is an option the owner MAY choose later,
not implemented; whose reads interpose, and whose preview a member may
confirm, is OD-15. For Build 7: a correct answer to a numbered-choice list
currently retires the list as `superseded`, not `consumed`, because
`resumedRead` returns null for a choice; Build 7 must consume it when it
wires numbered choices. Also for Build 7: a reply to "Which period?" that
names a window core cannot count ("last week", "yesterday", "in March")
retires the question and goes to the model today; consider keeping the
question open with `periodNotCountable` instead. After
merge, on staging: ask "how much did I sell?", answer "last month", check the
figure; a delegate's "last month" must not answer the owner's question.

**Build 8 (G-65): MERGED 2 Oct 2026 as `29dc934` (#261); staging acceptance
pending. As recorded while in review (1 Oct 2026):** branch `fix/g65-deterministic-chat-entitlement`
on `main` at `f5ef123` (Build 7, #259; first cut off `3612fcf`). Router-served commands no longer skip
the plan: `packages/core/src/chat-access.ts` classifies every deterministic
intent, and the handler checks it after routing and before the command
runs, in the model path's order (lapsed plan, then `REKODA_CHAT`). STOP,
START, erasure, the dashboard link, help and upgrade work on every plan;
`who owes me`, `records`, `stock`, `payment details` and `remind` need Chat
on a live plan and stay open on a lapsed one; `resend` is refused on both;
a "yes" to a Chat draft is refused without Chat (the draft stays pending),
"no" and "cancel" never are, and a yes between two erasure asks still keeps
the data. This supersedes Build 6's "resumed reads are not plan- or
entitlement-gated": a resumed read now follows `records`. The matrix is in
`REKODA_CURRENT_STATE.md` §5.7. A refused "yes" opens "I did not save
that."; a lapsed paid plan is told its plan ended, never a free trial, on every
Chat surface (`usageRepo.lapseOf`); on a plan without Chat, help,
greetings, START, a stray number, an empty yes and a failed dashboard link
name only what works. OD-17 (open): whether a live Integrate
plan may use the three free reads by message, and with them a resumed read;
implemented as refused.
OD-18 (open): the lapse exception, where a lapsed plan keeps five fixed reads
its free-form equivalent is refused and `capabilities.ts` disagrees;
implemented as kept. G-82 to G-84 record the voice, timing and model-path
copy edges found in review (G-81 is the duplicate-purchase lane's). Rebased
onto Build 7 (#259, `f5ef123`) on 2 Oct 2026: its questioned yes (`unsure`) is
conversation control, and its funding answer, re-asked question and
closed-question replies meet the same draft boundary as a yes. After merge,
on staging: on an Integrate
plan `who owes me` and `resend` get the Chat-plan reply and nothing is sent;
on a lapsed trial `resend` gets the trial-ended reply while `who owes me`
still answers; STOP and erasure work on both.

**G-77 (#254), for the record:** every public API sale is its own financial
event (its `sourceId` is an opaque per-request id, never the application
id), and the retry fingerprint is unchanged across releases.

**G-49 (#253), for the record:** off `b9c9562`
(G-48, #252, CLOSED as above). Owner ruling OWN-16: a
merchant may deliberately confirm a genuine overpayment; the full amount is
real money, the invoice settles up to its balance, the excess is a
customer-credit liability, and a confirmation made stale by a balance change
is never turned into credit. Migration 0152 adds
`command_drafts.confirmation_context`.

**Last completed work (10–11 Sep 2026):** the repository reset. Removed
`AGENTS.md`, `GEMINI.md`, `docs/AUTONOMOUS-ENGINEERING.md`, `docs/agents/`,
`scripts/agents/`, the seven `agent-*.yml` workflows and the agent-task
issue form; archived `architecture.md`, `MASTER-PLAN.md`,
`engineering-plan.md`, `SYSTEM-PLAN.md`, `FIX-PLAN-2.md` under
`docs/archive/`; rewrote `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`,
`CODEOWNERS` and the PR template; rebuilt `REKODA_REFERENCE_MANIFEST.md`;
created `REKODA_CURRENT_STATE.md` (evidence-based inventory plus the build
plan reconciliation) and `REKODA_LAUNCH_READINESS.md` (verdict, gates,
70 gaps, 20 journeys, staging plan). Verified locally: install, typecheck,
lint, unit tests (1,274), build, guard scripts, migrations on an empty
database, db integration 1,258/1,260 and api integration 1,036/1,040 (the
six failures are Windows/timezone/`pg_dump`-on-PATH environment
differences; the two db ones pass with `pg_dump` on PATH and UTC; CI on
`main` is green).

**Last completed work (11 Sep 2026, G-06, merged as `8f07a6d`; CODE COMPLETE, NOT LIVE PROVIDER VERIFIED until G-05):** provider refunds, reversals
and chargebacks now reach the books. Events are dispatched by kind in the
payment-event handler; `verifyRefund` and `verifyDispute` join the provider
port (Paystack `GET /refund/:id`, `GET /dispute/:id`; the other adapters
answer `found: false`); `payment-adjustment-commands.ts` reuses
`recordRefund`, `recordPaymentReversal` and `recordChargeback`, unwinds
allocations through §14.2 full-reversal rows and re-derives the invoice
projection; migration 0150 lets a pre-settlement refund credit the
connection's clearing account; migration 0151 gives `payment_allocations`
an `insertion_seq` identity so "newest allocation first" is decided by the
database, not by a tied `created_at` and a random uuid (the first CI run
of #238 failed the two-invoice case on exactly that); the independent
review of 11 Sep then found, and this branch fixed, a dispute-opened
exception swallowed when the obligation already carried any exception
(`hasOpenException`: once per reason while open), a `refund.processed`
whose provider read lagged retired unflagged (now the attempt fails and
retries; a failed read is an exception) and a chargeback row written
before its posting account was resolved (account first); the reversal
trigger and the post-settlement refund credit side are recorded as
OD-10 for the G-05 drill; the third review found that a refund
fitting inside an overpaid payment's allocations reopened the invoice
while the customer credit stood (now every adjustment of an overpaid
payment is refused whole, `*_overpaid_payment`, under OD-8) and that a
refund read still pending on the last attempt died as a job (now an
exception, `refund_read_never_processed`); a Sonnet reviewer in the
model fan-out found `recordPaymentReversal` writing its row before
resolving the clearing account (now account first, as refunds and
chargebacks do), and an Opus reviewer found that a partial dispute
and the refund Paystack raises for it could post twice against one
payment (now a refund on a payment carrying a chargeback, and the
reverse, are refused to a human under OD-11); billing-domain refund
events are flagged and never booked. 58 api integration cases, 5 db
cases, plus contract and adapter unit tests. Open decisions OD-8
(overpayment-credit refunds), OD-9 (dispute lifecycle mapping and the
newest-first unwind order), OD-10 (reversal trigger, post-settlement
refund credit side, payout netting), OD-11 (one movement of money, two
provider facts) and OD-12 (gross processed volume) recorded in
`REKODA_LAUNCH_READINESS.md` §6. G-06 is CODE COMPLETE and NOT LIVE
PROVIDER VERIFIED until the G-05 drill.

**Last completed work (13 Sep 2026, G-75, on `fix/edge-private-ranges`):**
the owner ruled OD-13: `REKODA_EDGE_PROXIES=private_ranges` must not be
accepted for a real deployment (`REKODA_OWNER_DECISIONS.md` OWN-15). The
edge check now refuses it by name, and any range holding the edge
network's gateway (172.30.10.1, the address Docker hands Caddy every IPv6
visitor and hairpin connection from), which the compose file pins with the
network IPv4 only. The smoke's G-71 visitors are named by a container at a
fixed address on the edge network that plays Cloudflare, and the host's
own `CF-Connecting-IP` is shown to name nobody. Carried in from the final
G-74 review: the job runs `dist/edge-check.js`, an entry with no
entry-point test, so it cannot skip itself and exit 0; the guard refuses
any field on the job no rule reads (`scale: 0`, `deploy.replicas: 0`,
`provider`) and any YAML tag compose acts on (`!reset`, `!override`),
pins the edge network and keeps Caddy on it alone; a real
IPv6 aggregate test; `caddy adapt` failures print Caddy's own error.

**Previous work (13 Sep 2026, G-74, merged as `3cab9dd`; CODE COMPLETE):**
`REKODA_EDGE_PROXIES` is the one client-address trust list no Rekoda
process reads: Caddy takes it from the environment, so the G-72 boot
rules never saw it, and a universal value there would let Caddy believe
any browser's forwarding headers. A one-shot `edge-check` job in the app
image now reads the same value compose gives Caddy and refuses a
universal list by the same rule (`apps/api/src/edge-proxies.ts`, sharing
`client-address.ts`'s parser); Caddy waits for it
(`service_completed_successfully`), so a bad value fails the deployment
instead of serving. Cloudflare's ranges, `private_ranges` and the empty
no-edge-proxy mode still pass. `check-deploy.mjs` pins the wiring and the
smoke drives it in the production image.
Found in review: G-75 (`private_ranges` unsafe on this topology),
ruled by the owner and closed by the work above.

**Previous work (13 Sep 2026, G-72, merged as `1bbe1f1`; CODE COMPLETE):**
a production process now refuses to start on configuration that would
point it at non-production infrastructure or make client-address trust
meaningless, naming the variable; development and test keep their fakes.
Refused in production: a `PAYSTACK_BASE_URL` or `MONO_BASE_URL` other
than blank or the provider's own host; `REKODA_LOCAL_STORAGE`; an
`AI_BASE_URL` or operator OIDC URL that is not a public https host
(`apps/api/src/endpoints.ts`, judged after the URL parser normalises
alternate spellings of an address, and including the reserved `.invalid`,
`.test` and `.example` names); a `REKODA_TRUSTED_WEB` or
`REKODA_TRUSTED_PROXIES` entry that trusts effectively the whole
internet, an IPv6 range holding the IPv4-mapped block included. Refused everywhere: a malformed `R2_ACCOUNT_ID` (it becomes the
storage host) and a separator-only proxy list (the G-43 case). The proxy
list is now parsed in `config.ts` (`trustedProxies`) and strictly.
Proved by `config.production.test.ts` and a Docker smoke step where the
production images refuse seven such values while the compose values boot.
Found in review and recorded: G-74, closed by the work above.

**Previous work (13 Sep 2026, G-71, merged as `48ba9d5`; CODE COMPLETE):**
every visitor now has their own per-IP bucket on both roads to the API.
Caddy, still the only trust boundary, writes the address it decided to web
as `X-Rekoda-Client-IP` (replacing any browser copy) and removes that header
on the API host; web hands the one value on, in the same header, from all
five places it calls the API (`apps/web/src/server/client-address.ts`;
`visitor-forwarding.test.ts` runs all five against a stubbed `fetch` and
fails if one stops carrying the visitor, and a source scan catches a new
caller that never calls the helper); the API believes it only when the
TCP peer is web's fixed address `172.30.10.11` (`REKODA_TRUSTED_WEB`,
required in production) and otherwise keys on Fastify's proxy-derived address
as before (`apps/api/src/client-address.ts`). Keys are per IPv4 address and
per IPv6 /64. Proved by an API integration suite (seven cases, six of which
fail with the old key), and by `deploy-smoke.sh` driving two visitors and an
IPv6 /64 through the real Caddy, web's export route and the API (Caddy
trusting the runner as it would Cloudflare). Found in review and recorded,
not solved: G-73 (a page of many product photos spends its visitor's
minute) and a separator-only `REKODA_TRUSTED_PROXIES` booting (fixed by G-72). G-43's OTP half is met on both
roads; its replica half remains.

**Previous work (12 Sep 2026, G-01, merged as `c508709`; CODE COMPLETE, NOT YET ON A HOST):**
the production runtime. `Dockerfile` builds one app image (api, worker
and the migrate job) and one web image (public values baked in, refuses to
build without the legal facts), both non-root on the Node in `.nvmrc`;
`docker-compose.prod.yml` runs postgres (internal network, no port), a
one-off migrate job (the only holder of the owner password besides
postgres), api, worker (same image, `REKODA_WORKER=1`), web and Caddy;
`deploy/Caddyfile` serves the site and API over HTTPS and replaces
`X-Forwarded-For` with the address it resolved; `/health` now reports
`release` and `commit`; `packages/db/src/provision.ts` sets the runtime
roles' passwords as SCRAM verifiers from `.env`; the entrypoint guard
now compares real paths (`migrate.js` started through a pnpm symlink had
exited 0 applying nothing; the migrate job now calls the real path too). CI's new "Deployment
(Docker)" job boots and attacks the stack with `scripts/deploy-smoke.sh`;
`scripts/check-deploy.mjs` and rules 3 to 6 of `check-env-example.mjs`
(with fixtures) hold the files' shape and their agreement with the code.
`docs/runbooks/deploy.md` is rewritten to the shipped files. New gaps:
G-71 (web's server-side calls share one per-IP bucket, P1) and G-72
(production does not refuse `PAYSTACK_BASE_URL`, `MONO_BASE_URL`,
`REKODA_LOCAL_STORAGE`, P2).

**Next actions:**

1. Done: the staging host is live and deploys automatically after CI on
   `main` (since #249; `/health` reported `staging-3d462c1` on 8 Oct 2026).
   OD-4 is ruled (OWN-22, 8 Oct 2026; Build 9 implements it). Still with Angelo: delete the leftover GitHub
   environments `agents*` and the `builder:*`, `risk:*`, `status:*`,
   `agent-task` labels (gap G-45); turn on branch protection (G-09; `main`
   was still unprotected on 8 Oct 2026).
2. Rule on OD-1 to OD-7 in `REKODA_LAUNCH_READINESS.md` §6 (R0A-i on an
   empty database, VAT, which unwired modules ship, command-bus flags,
   renewal copy, erasure scope, backup design).
3. Also open, outside the immediate order in item 4 (owner to place): G-02
   (backups per OD-7; the nightly scripts are in PR #308, code complete and NOT enabled, WAL/PITR still open), G-73
   (owner decision on the photo budget). G-06 is code complete and NOT live-verified until the G-05 drill
   confirms the real Paystack envelopes.
4. Strict serial mode, one issue at a time from fresh `main`, in the
   "Immediate engineering order" above: G-80 next, then G-85, then Build 9,
   G-57, G-60, and G-07 with G-59. #263 (G-89) merged as `3d462c1` on
   8 Oct 2026 and recorded G-93; #262 (G-81) merged as `88b577c` on
   7 Oct 2026; it records G-88, G-90 and G-92 as open and closed G-91. G-86
   (replies that say "send it again") goes into the smallest appropriate PR;
   G-87 (a purchase re-read as an expense) STAYS OPEN as #262's follow-up,
   as that PR has decided.

**Known P0 blockers:** G-01 production host (code complete; staging is live, production is not) · G-02 backups · G-03
Meta number, app review, templates · G-04 legal facts · G-05 Paystack §47
and live drill · G-07 AI eval never run · G-08 production environment
(`REKODA_LAUNCH_READINESS.md` §4). G-06 code complete on 11 Sep 2026, not live-verified until G-05.

**Document reading order:** `CLAUDE.md` → this section →
`REKODA_LAUNCH_READINESS.md` §1–§3 → `REKODA_CURRENT_STATE.md` §3 →
`REKODA_CANONICAL_SPEC.md` §2–§3, §5–§6 → `REKODA_USER_JOURNEYS.md`
Part 4 → the ADRs and current-state rows for the area in hand.
`REKODA_REFERENCE_MANIFEST.md` classifies every document.

## Operational facts that still hold

- Three database roles, three connection strings: owner runs migrations
  (`DATABASE_URL` at migrate time), `rekoda_app` serves requests, and
  `rekoda_worker` is the only credential that reads across tenants, to
  claim a job. Never run the db and api integration suites at the same
  time; they share one PostgreSQL and each truncates the other's fixtures.
- The api integration suite runs against the packages' built `dist`;
  `pnpm turbo build` first.
- postgres-js cannot bind a JS `Date` or an array into raw SQL; cast
  explicitly. `tx.execute` returns `timestamptz` as a string. A backslash
  inside a `sql` template never reaches Postgres; use POSIX classes.
- Secrets are not interchangeable: `REKODA_API_SECRET` signs setup grants,
  `VAULT_KEY` seals, `MATCH_KEY` derives match keys, `CONNECTION_KEY`
  wraps provider credentials, `OTP_PEPPER` peppers codes; production
  operator access is OIDC, never a shared secret.
- A page or a reply may only state numbers about the business, never about
  its own page: counts come from SQL over the whole table.
- gitleaks scans the full history and reads a high-entropy literal in a
  test as a credential; compose test secrets from one another.
- On this Windows checkout the four guard scripts need a literal root
  (gap G-27) and Playwright's `webServer` commands use POSIX env syntax;
  run both in CI or WSL.
- Pushing from this machine: plain `git push` can hang on a dead
  credential; use the `gh` credential helper.

## Working agreements with Angelo (standing)

- Security and scalability are default requirements. Money rules are
  absolute: integer kobo, deterministic computation, AI proposes and code
  disposes, no figure in a reply that the deterministic layer did not
  compute.
- No Azure; hosting is Hetzner + Cloudflare + R2 (ADR 0006). No hardware
  purchases. Voice transcription is hosted OpenAI and vision is hosted
  Anthropic (ADR 0032).
- Plans before substantial builds; honest pushback with reasoning is
  welcome, then do what he decides. Show UI as screenshots (light and
  dark, mobile included). No zip deliveries; everything lands as
  reviewable conventional commits.
- Do not expand launch scope. Multicurrency stays dark (ADR 0033). NestJS
  12 (#225–#227) waits as one post-launch migration.

## Standing review triggers

Kept from earlier sessions, still live: the 1 Oct 2026 Meta service-message
repricing (re-run the COGS tables and the `messaging.ts` card); the first
50 paying merchants (replace pricing assumptions with `usage_events`);
the first abandoned trial reaching 90 days (needs `META_RETENTION_TEMPLATE`);
5,000 published shops (sitemap index); the first merchant past 10,000
invoices, receipts or expense entries (`EXPORT_ROWS` caps at ten thousand
with no truncation notice); `reconciliationsFor` must never be capped
without an open COUNT beside it; a persistently high `assetsDue` means the
depreciation sweep runs too rarely.

---

# Historical session log

Everything below is the project's history as it was written at the time,
through PR #231 (6 September 2026). Status claims here are superseded by
`REKODA_CURRENT_STATE.md`; open-item lists are superseded by
`REKODA_LAUNCH_READINESS.md`.

## 1. What this project is (30 seconds)

Rekoda is a WhatsApp-first financial operating assistant for Nigerian small
businesses. Merchants talk to it (text/voice) or connect their WhatsApp
catalogue + Paystack; Rekoda turns activity into invoices, receipts, a
double-entry ledger, and **reconciliation** — matching what should have
happened against what actually happened when money moved. Full story:
[archive/architecture.md](archive/architecture.md) (the original spec) and
[archive/engineering-plan.md](archive/engineering-plan.md) (review, stack, milestones); both superseded, see `REKODA_REFERENCE_MANIFEST.md`.

Rekoda supersedes **VoiceReceipt AI**, a working single-vendor WhatsApp
receipt bot built first (118-test Node/SQLite codebase). Rekoda is a
re-architecture, not a rewrite: the money engine, PDF engine, channel
layer, webhook handling, conversation gates, compliance layer and legal
pages port from it. The VoiceReceipt code was delivered to Angelo as
`voicereceipt-ai-v5.1.zip` — keep that file; it is the porting reference
for M2/M3 (PDF templates, Meta/Twilio channel code, conversation gates).

## 2. Where everything lives

| Thing                 | Location                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decisions and why     | [adr/](adr/) — 33 ADRs at the reset (0001–0034, 0030 unused); see `REKODA_REFERENCE_MANIFEST.md` §4 for status. This row is historical                                                                                    |
| Product & system spec | [archive/architecture.md](archive/architecture.md) (superseded by `REKODA_CANONICAL_SPEC.md` on 25 Aug 2026)                                                                                                              |
| Commercial model      | [pricing-model.md](pricing-model.md) — incl. standing review triggers                                                                                                                                                     |
| Milestones M0–M5      | [archive/engineering-plan.md](archive/engineering-plan.md) §11 (superseded by the build plan)                                                                                                                             |
| SEO/content plan      | [content-plan.md](content-plan.md)                                                                                                                                                                                        |
| Ops procedures        | [runbooks/](runbooks/)                                                                                                                                                                                                    |
| Code                  | `packages/core` (money/ledger/costing/statements — most-tested), `packages/contracts` (AI border schemas), `packages/db` (schema + RLS, migrations through 0154 on main, 0157 on #259), `packages/shared` (branded types) |

## 3. Status at handoff

**M0 complete, 45 tests green — independently re-verified 19 Aug 2026** from
the delivered bundle: `pnpm test` 45 passed (39 core + 6 contracts),
`pnpm typecheck` and `pnpm lint` clean, `pnpm demo:m0` balances
(₦160,000 = ₦160,000, MATCHED, exit ✔). The bundle has been merged with the
repository's README commit; history is now on `main` plus this branch.

**Plan revised to v3 (19 Aug 2026).** Four new ADRs and one supersession:

| ADR                           | Effect                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0011** (supersedes 0002)    | Meta charges service messages from 1 Oct 2026. ₦9,900 Chat margin is **39–60%**, not 75%+. Allowance redefined as messages **processed** (inbound + outbound).                                                                                                                                                                                      |
| **0008**                      | STT baseline becomes `intronhealth/afrispeech-whisper-medium-all` — stock `large-v3` is 30–45% WER on African-accented English. Gate metric is entity accuracy, not WER. No training flywheel without NDPA consent.                                                                                                                                 |
| **0009** (superseded by 0012) | Paystack DVAs make bank transfers verifiable per _customer_. Mechanism kept; position wrong — CAC-only, so it serves a minority.                                                                                                                                                                                                                    |
| **0012**                      | **Integrate no longer requires CAC.** Meta verification needed CAC _too_, so both halves excluded most vendors. Two ladders: capture via Rekoda storefront `/s/<handle>` or order-forwarding (no Meta); verification via open banking on the merchant's existing account (BVN + consent, no CAC). Registered-only rungs become upgrades, not gates. |
| **0010**                      | Continuous WAL archiving (PITR), RPO minutes not 24 hours, with a scripted restore drill that sweeps the ledger-balance invariant.                                                                                                                                                                                                                  |

**VoiceReceipt source supplied and verified** — `voicereceipt-ai-v5.1.zip`
delivered; **118 tests pass, 0 failed**; ~10,500 LOC / 15 service modules. The
Part 4.3 port map is now against verified-working code.

**M0 follow-ups (MASTER-PLAN Part 4.4) are all closed.** The boundary ban and
the pooled-connection leakage test are enforced in CI, jobs run pinned inside
`withBusiness` under their own row-level-security policy (ADR 0022 replaced
pg-boss with a queue in our own schema), the composite indexes landed with the
reporting layer, and the overpayment clamp is fixed: an overpayment is now a
CG1 question the merchant answers, never a figure the books round away.

**`docs/safety-review.md` is the one-page risk view** — GREEN (safe to build
now), AMBER (needs written confirmation from Paystack / counsel / Mono /
Flutterwave first), RED (never build, never claim). Its §4 lists the five that
matter most; its §5 carries the diarised review triggers.

**Design/UX method now lives in `docs/design-plan.md`** — the `ui-ux-pro-max`
and 21st.dev pipelines, ten non-negotiable UI rules, per-surface UX intent, and
the review gate. Note the verified caveat: in remote sessions only the skill's
`SKILL.md` is synced, so the design-system generation must run in a local
session with the full skill payload and be committed.

**M1 identity is complete.** The design system, marketing surface and the
four-step onboarding flow shipped in PR #9; the follow-on replaced the dev-only
in-memory store with real persistence.

- **`apps/api`** — NestJS on Fastify. Auth module (OTP request/verify, business
  creation, sessions, role guard), health endpoint reporting the applied
  migration count rather than just a live socket.
- **`packages/db/src/repos/identity.ts`** — the only place identity SQL lives.
  Rules stay in `@rekoda/core` (no database, no clock); this holds locking and
  transaction boundaries and no rules of its own.
- **ADR 0020** records the three decisions worth not rediscovering: the setup
  grant (a session is bound to a business, so onboarding needs its own
  artefact), `app.user_id` as a second narrow pin for the bootstrap read, and
  the fact that the OTP attempt limit did not survive concurrency until the
  decision moved inside an advisory lock.
- **`apps/web` can no longer assert identity** — no pool, no signing secret, no
  tenant pin.

**M2 is feature complete.** What a merchant can now do, end to end, against a
real database in CI:

- **Chat.** Inbound WhatsApp message → privacy gateway (PII tokenised before
  the model) → routed model call → conversation gates CG1-CG5 → transaction
  engine. Sales, expenses, purchases and merchant-reported payments each become
  a confirmed, balanced, numbered, audited record with a PDF that is rendered
  and delivered. Free deterministic commands answer from rows and cost nothing:
  `who owes me`, `payment details`, `records`, `resend`, `help`, `upgrade`,
  STOP/START, and a two-ask erasure.
- **Payments.** Paystack connection onboarding, intent minting, webhook
  verification server-side, attribution across tenants on the worker
  credential, booking, receipt, settlement tracking, and an exception queue a
  human can resolve. VERIFIED and RECORDED stay distinguishable everywhere they
  surface (ADR 0014) — chat, register, receipt PDF and activity feed.
- **Dashboard.** Overview, the four statements, and registers for invoices,
  receipts, spending and payments, with the sign-out and empty states each
  page needs. `/app/expenses` is the money-out half of the books: operating
  expenses, stock purchases and the accounts payable balance are three
  separate figures on purpose, because one combined "spent" number overstates
  the cost of trading by the value of the inventory still on the shelf.
  All four statements download as one dated A4 PDF from the reports page
  (`GET /v1/reports/statements.pdf?period=YYYY-MM`), which is the artefact a
  bank, a landlord or a grant officer asks for and a screen is not, and as an
  Excel workbook (`statements.xlsx`) with one sheet per statement and every
  figure a real number. The xlsx writer is ours, in `@rekoda/core`: a few
  hundred lines against a large dependency that would also be a parser, and a
  parser is attack surface for something that only ever writes. Zip entries
  are stored rather than deflated, so it pulls in no node built-in and stays
  importable anywhere core is.
- **Commercial.** Exhaustible monthly allowances consumed atomically, a
  free trial (14 days since OWN-27; 30 before) that actually expires, an operator plan endpoint, and cost
  telemetry per provider call including the ones that time out.
- **Operations.** A stranger messaging the number gets answered once,
  `GET /v1/ops/health` reports queue depth and webhook intake as numbers with
  no tenant named, and the job runner, attribution pump, settlement sweep and
  stranger sweep all ride the worker credential on their own clocks.
- **Stock.** On-hand is `SUM(delta)` over an append-only movement ledger and
  is never stored. A merchant counts stock in chat ("add 20 bags of rice",
  previewed and confirmed like every write), asks "stock" for what is left
  free of any model call, and a confirmed sale takes its lines off the shelf
  in the same transaction as the invoice. The dashboard has the same register.
  A recorded PURCHASE restocks the shelf too, in the same transaction as the
  money, but only when the merchant named a countable thing and a number for
  it: `RecordPurchase` carries a nullable `productMention` and `quantity`, and
  a purchase described only in prose ("restocked the shop") or a purchase of
  a service moves nothing. The prompt is explicit that a quantity must never
  be inferred from an amount, because 50k of ankara is not 50 crates and a
  guess there becomes a stock count the merchant never took.
- **M3, complete.** Voice notes transcribe through the same gates as text,
  the books answer questions from SQL with the model computing nothing, an
  owner can invite an accountant who is kept out of settings by the guard
  rather than by row-level security, and the four statements download as a
  dated A4 PDF or an Excel workbook. A profit and loss carries the prior
  month beside it, as every accounting package does.
- **The model.** There is no OpenAI default any more, so GPT-4.1 leaving the
  API on 14 Oct 2026 costs this deployment nothing: `AI_MODEL_DEFAULT` is
  `claude-haiku-4-5` (ADR 0023). At ₦1,450/$ that is ≈₦4 a call, about 10% of
  the ₦9,900 Chat subscription for a heavy merchant, where the previous
  Sonnet default was ≈₦12 and 30%. See `docs/ai-model-strategy.md`.
- **Margin.** `GET /v1/ops/margin?period=YYYY-MM` reads what `usage_events`
  has been collecting since metering shipped: plan revenue against provider
  cost, per business and per provider, for one Lagos billing month. Same
  operator secret, same worker credential, business ids and never names.
  Revenue is the plan price only, because add-on packs are priced in
  `docs/pricing-model.md` and recorded in no table yet.

**M4 is built (PRs #68 to #71).** ADR 0024 records the commercial terms
Angelo decided; `@rekoda/core/billing` implements the arithmetic, migration
0020 stores the cycle and every charge Rekoda makes, `/v1/billing` and
`/app/billing` are the merchant's surface, and the grace sweep runs the seven
days after a card fails: reminders on days 1 and 5, then read-only with the
books intact. The plan never moves on a merchant's say-so alone, only when a
provider confirms, and §47 refuses a paid change BEFORE opening a charge so
lifting the gate leaves nothing to reconcile.

**The retention schedule is published AND enforced (PRs #72, #73).**
`/privacy#retention` states maximums; `apps/api/src/privacy/retention-sweep.ts`
keeps them. Anyone who ever completed a subscription charge is excluded from
both stages. The deletion is a `SECURITY DEFINER` function the worker may
execute and nothing else: the capability is "delete a business the schedule
says is due", not "delete a business". `/refunds` publishes the matrix.

**Receipt OCR is built behind a port (PR #74).** Photo, self-hosted OCR, PII
tokenisation, then the model, with NO raw-image fallback: a failed extraction
answers the merchant and reaches no model at all, and a test asserts that
rather than a comment claiming it.

**The billing loop closes (PRs #75, #76).** `sweepRenewals` raises the charge
when a cycle ends and starts the grace clock AT the renewal date, so a sweep
that runs late neither shortens the month nor lengthens the grace. It
deliberately takes no money: card-on-file needs an authorization from a
previous payment and §47 means there has been none, so the merchant is billed
and the grace period they already have takes over. A subscription payment now
has a path at all - `billing.process`, split from `payment.process` IN THE
PUMP so our revenue can never meet their ledger. A partial payment does not
unlock a plan; an overpayment does, and the excess is a human's decision.

**Two customer records for one person, and the rule Angelo chose (PR #77).**
The gateway resolves each identity independently, so a message naming
somebody by phone AND email minted two customers. Merging automatically was
refused as a design: "Ada 0803..., send it to accounts@bigco.com" is the same
shape to a regular expression, and a wrong merge puts one customer's address
on another's invoice. The merchant is ASKED, inside the sale preview they are
already reading, and one `yes` covers both. It only fires on a real split -
exactly two customers, at least one created by that message, on a sale - and
the proposal is stored only when the question actually reached them, so a CG1
arithmetic question cannot lead to a link nobody was asked about.

**The operator can refund and can see who asked to pay (PR #78).**
`GET /v1/ops/business/:id` and `POST /v1/ops/refund`. The refund RECORDS and
does not move money, `reason` is one of ADR 0024's five published rows rather
than free text, and the plan is deliberately untouched: the matrix refunds
money in several situations that all leave the merchant with the period they
paid for.

**An invoice can be withdrawn (PR #79).** Not deleted: the invoice stays
marked `voided`, the books get the mirror of its posting, and the reason and
actor go in the audit trail. Every account nets to zero and BOTH transactions
remain, because a sale and its reversal is a different story from a sale that
never happened. Refuses any invoice money has arrived against - that wants a
refund and a credit, which is a different instrument.

**A spend entry can be withdrawn too (PR #83).** Same instrument as the
invoice void: the entry stays, gets marked, and the books carry the mirror of
its posting. The reversal is built from the ENTRIES that were written rather
than rebuilt from the row, because a purchase's posting depends on how much
was paid at the time and the row has never stored that - rebuilding would have
left whatever went to ACCOUNTS_PAYABLE standing. Stock is deliberately not
reversed and the outcome says so, because what is on the shelf is a physical
fact and only the merchant knows it.

**Both void paths had the same race, and neither was tested for it (PR #83).**
The reversal was written BEFORE the row was claimed, so two operators voiding
at once wrote two reversals and one got told `already_void` - an unexplained
entry in an append-only ledger, which is the exact thing a void exists to
prevent. The status read settles nothing: both transactions read `issued`
before either writes. Only the UPDATE decides, so the posting now comes after
it. Two concurrency tests, each verified by restoring the old order.

**The audit trail is finally readable (PR #85).** `audit_events` had been
written since M1 by five repos and read by NOTHING - the compliance record
Rekoda keeps for a merchant had never been shown to one. `/app/audit` is the
QuickBooks Audit Log equivalent and the surface an accountant asks for by
name. It is not the overview's activity strip: that answers "what happened to
my money" and this answers "who changed something, and why".

Sentences are built by `describeAuditEvent` in @rekoda/core, one case per
stored shape, with the unknown case falling back to naming the entity rather
than printing what it held. That fallback is the rule to keep: whatever a
future writer puts in `new_value` is what a merchant reads here, so a shape
this file has not seen must be DULL on the page, never loud. Every current
writer was inventoried before it was built and none stores a customer name or
a CUSTOMER\_ token.

**Chat finally links somewhere (PR #86).** Until this shipped, nothing Rekoda
ever said linked anywhere at all - `REKODA_WEB_URL` appeared twice in the
whole codebase and neither was a reply. A merchant who wanted their statements
had to leave the thread, recall an address, type their number and wait for a
code that arrived back in the thread they had just left. Now "dashboard",
"my books" or "sign in" gets a one-tap link, and `/enter` exchanges it for a
session.

This is what the magic-link code was always for: the schema comment has said
"the raw token exists only in the WhatsApp message" since M1. It is NOT a
second sign-in method, and the distinction matters if anyone extends it. The
thread is already the credential - it is where the OTP is delivered and what a
CG2 confirmation moves money on - so a link into it is no weaker than the code
it saves. What keeps it narrow is that it is issued for one MEMBER, resolved
from the sending phone, so it can never carry more access than the sender
already had. A stranger gets nothing.

Delegate invites were never the use for it: those have worked by phone and OTP
since `POST /v1/auth/members` shipped, with `/app/team` in front.

**An invoice can be credited (PR #87).** The void refused any invoice with a
payment on it and told the merchant a credit note was the right instrument;
there was no such instrument, so that refusal was a dead end. Now the two
cover every invoice between them and overlap on none: the void takes unpaid
ones and mirrors the whole posting, the credit note takes the rest and reduces
without touching the cash that already moved.

The receivable is allowed to go NEGATIVE, and that is the design rather than a
bug to guard. A customer credited past what they still owe is in credit, and a
negative receivable is how a ledger says so - inventing a refunds-payable
account would have put customer credits in with what the shop owes suppliers.
VAT comes back proportionally, and the final credit on an invoice takes the
whole remaining VAT so repeated partial credits cannot strand a kobo.

`credited_k + amount <= total_k` lives inside the UPDATE. Two credits racing
would otherwise both read the same `credited_k`, both conclude there was room,
and between them take back more than the invoice was ever worth.

**Two things the browser found that the tests did not.** The register showed
nothing when an invoice had been partly credited, so a credit note existed and
the row a merchant looks at was unchanged; there is a Credited column now, in
the page and in the CSV. And all three corrections were writing
`source_type: 'system'` on their audit rows, which rendered as "Automatic"
beside a change a person had deliberately made from the dashboard. Both void
paths carried that from the start. All three now say `dashboard`.

**What is owed to suppliers is aged now (PR #88).** The receivable side has
been bucketed since the debtors page shipped and this side was one number,
which left a merchant deciding who to pay this week with no help from the half
that costs them money.

It ages differently on purpose, and the difference is not cosmetic. An invoice
carries a due date the merchant agreed, so the receivable ages by how LATE a
debt is. A purchase carries no terms - Rekoda never asks, because it stores
nothing about suppliers at all - so this ages by how long the debt has STOOD.
Calling both "overdue" would invent a deadline nobody set, and the page says
which it is.

The amount owed comes from the LEDGER, not the row: `expenses` stores what a
purchase cost and never what was paid on it, so the remainder exists only as
the ACCOUNTS_PAYABLE credit its posting wrote. That link is `ledger_transaction_id`,
added by migration 0024 for the withdraw path and reused here. Withdrawn
entries drop out by their status, which is why their reversals need no special
handling.

**A note on how the last six were found.** By grepping for exported functions
with no production caller. Every hit was a missing surface rather than dead
code: `dueForRenewal`, `applySettledCharge`, `businessForCharge`,
`refundCharge`, `upgradeRequestsFor` and `recordVoidedDocument`. The script is
worth re-running after any large slice; a function written and never called is
usually a feature somebody designed and then could not reach.

**What that sweep still shows, triaged and NOT yet built.** None of these is
a bug today; each is a surface that does not exist. Listed so the next session
inherits the triage instead of repeating it:

- **No chat-history surface** (`threadFor`, `messagesFor`, `draftsFor`), and
  Angelo decided against building one. Neither QuickBooks nor HelloBooks has a
  transcript, because neither has a chat input; what they have is an Audit Log,
  and that is what PR #85 built instead (`/app/audit`). A transcript would
  also need the vault opened on a second path besides `ReplySender`, since
  `conversation_messages.body` is stored tokenised. If it is ever revisited,
  that is the cost to weigh.
- **Ops visibility gaps**: `jobsForBusiness`, `callsToday`, `usageTotals`.
  The exception queue is now workable (PR #84) - `GET /v1/ops/exceptions` and
  `POST /v1/ops/exceptions/:id/resolve` - and it is the ONE place on that
  surface that returns rows. Angelo took that decision deliberately. Read the
  method comment before adding a second: everything else there is numbers so
  that a cross-tenant console never quietly becomes a feature, and this earns
  its exception only because an unattributed event belongs to no tenant, so if
  no operator can see it then nobody can. There is no UI: the ops surface is
  gated on a verified operator identity rather than a session (ADR 0034,
  scopes `ops:read` and `ops:payment`), so it has no place under `/app`, and
  `/v1/ops/margin` has been curl-only since it shipped. A small operator
  console is the natural follow-on and a deliberate one.
- **These read-backs are not dead code.** Every function in the two entries
  above is called by the integration suites as a read-back, which is a real
  and intended role - `expensesFor` was one until `spendFor` gave the
  dashboard its own query and left it where it was. The no-caller sweep means
  "no PRODUCTION caller"; check the tests before deleting anything it names.
- **`addIdentityFacet` remains uncalled**, and deliberately. PR #77 joins two
  customer records by UPDATE-ing the facet's `customer_id` rather than
  inserting a new facet, so the vault is never opened by a merge. The
  function is the right tool for a future "add this customer's email"
  flow and the wrong one for linking.
- **`settlementCipherFor`** reads back the encrypted settlement account and
  nothing needs to yet. It stays write-only until something does.

### Since PR #87: the doors, and the books becoming books

**Money out got its remaining halves (PRs #88, #89).** Accounts payable is
aged in the same buckets receivables are, because "what do I owe" with no age
on it is a number a supplier's phone call cannot be answered from. And a cost
that arrives every month whether or not anybody mentions it is a schedule now:
`recurring_entries` plus a daily sweep that CLAIMS a row before raising it, so
two sweeps racing cannot raise a month's rent twice. Entries are dated the day
they fell due, not the day the sweep caught up: a quarter of rent stamped on
one day would put three months of cost into one month's profit.

**A price list a merchant can manage (PR #90).** Prices, descriptions, photos
and a listed/hidden flag, all edited from `/app/catalogue`. Absent and null are
different throughout: a form that submits only what it changed must not wipe
what it did not, which is what `CatalogueEdit` exists to express.

**Door 2, orders somebody else wrote (PRs #91, #92).** A merchant forwards the
message a customer sent them; Rekoda parses it into names and quantities with
NO money in it, because the person who wrote it does not set the prices, and
prices it from the merchant's own catalogue. `RecordOrder` carrying no amount
is the whole design. The catalogue is re-read at the yes rather than carried on
the draft, so a price changed in between cannot issue at yesterday's figure.
The order then becomes an invoice and a payment link a customer can open.

**Door 1, the first page with no session behind it (PR #93).** `rekoda.app/s/<handle>`
is a merchant's own shop, open to anybody. The design turns on one problem: a
public page has to resolve a slug to a tenant, and `businesses` is under
row-level security keyed on the pinned tenant. A policy letting anyone read a
published business would expose the WHOLE row — plan, TIN, RC number, owner id,
the date a card last failed. So the public face of a business is its own table
holding only what the merchant published, readable by anyone and writable only
under a pin. No cart and no checkout: every item is a wa.me link with the order
already typed, which hands Door 1 to Door 2.

**What a shared link looks like (PR #94).** Icons and Open Graph cards. Two
bugs came out of asking for the images rather than trusting the build: the shop
card 500'd for every shop that had a product (Satori refuses a div with two
children, and `{count} items · order on WhatsApp` is two), and every shop page
declared the HOMEPAGE as its canonical while asking to be indexed. `apps/web`
got its first unit test and it renders to bytes, because nothing else catches a
layout the type system accepts and the renderer refuses.

**Both halves of the profit and loss now show their working (PRs #95, #97).**
`expenses.category` was free text nothing read and `invoices.sale_source` was
written and never read. Both are fixed sets now, folded deterministically —
the model's word is a hint, never the decision, because a category is what a
whole P&L groups by and a prompt revision would otherwise regroup a year of
history. Both schedules are built from LEDGER movement rather than from the
registers, which is the part to keep: a provider fee has no expense row, a
credit note is its own posting, and a void is a mirror that must come off the
month it is written in. Reading the ledger and joining outward for a label
makes each schedule tie to its statement line by construction.

That needed a column `invoices` never had. `expenses` and `credit_notes` have
carried `ledger_transaction_id` since they existed; invoices did not, so
`reverses_id` sat in the schema unwritten and nothing could get from a credit
on SALES_REVENUE back to the invoice behind it. Migration 0031 closes both.

**Open shops are in the sitemap, and the form says so (PR #96).** Slugs and
dates only: every merchant's name and number is public on their own page, and
gathering all of them into one downloadable file would be a directory rather
than a sitemap. The publish control now says an open shop is findable by search
engines and listed on rekoda.app, because "open to customers" should not
quietly mean more than a merchant read.

**The books can be opened (PR #98).** `OWNERS_EQUITY` had been in the chart
since ADR 0004 with nothing ever posted to it, so every business came into
existence holding nothing and a merchant who spent from money they already had
read a NEGATIVE cash balance. One posting, once, enforced by a partial unique
index rather than by a check the caller is trusted to make. Deliberately no box
for what customers owe: an opening receivable has no invoice behind it, so the
debtors page and the ledger would answer the same question differently.

**A sale costs something (PRs #99, #100).** `COGS` sat at code 5000 with
nothing ever posted to it, so inventory only grew and gross profit equalled
revenue. Weighted average per product, moved by deliveries, with the null
load-bearing: a product nobody has priced posts no cost and the statements say
how much revenue that was. Two postings per sale, because a sale is exact and
a cost is an estimate — which also means a void has to mirror both, a bug
caught by re-reading the diff rather than by a test. The statement gained the
shape an accountant reads: revenue, cost of sales, gross profit, running costs,
net. A merchant can state a cost by hand for stock they counted or already had.

**The chart of accounts started being touched by reporting.** At PR #100 ADR
0004's ten accounts were still unchanged, but four of them carried something
they never had: `OWNERS_EQUITY`, `COGS`, and the two schedules that break
`EXPENSES` and `SALES_REVENUE` out by category and channel WITHOUT adding
accounts. That remains the pattern to reach for first: a supporting schedule
tied to a ledger line, not a wider chart. It has since been widened twice, and
both times the reason was written down before the diff (ADR 0025, ADR 0026).

### Since PR #100: the books become auditable, and reconcile against a bank

**A shelf can be counted, and a month can be closed (PRs #101, #102).**
Inventory drifted from the ledger the moment reality did, so a stock take
posts the difference rather than overwriting a number. Then `closed_through`
plus a trigger on BOTH `ledger_transactions` and `ledger_entries`: a filed
month cannot silently change, and the refusal comes from the database rather
than from a check a caller is trusted to make. It is invoker-rights on
purpose, and the file says why. Reopening is the owner's to do, with an audit
event, because pretending otherwise just teaches merchants never to close.

**A correction a merchant can write by hand (PR #103).** Every other posting
is derived; this is the one an accountant asks for and did not find. Two
accounts and one amount, never a free line list, so there is no arrangement of
inputs that fails to balance. What it cannot express is a genuine multi-line
journal, which is a real limit and a deliberate one — and it is exactly the
limit that later made equipment disposal impossible to fake (see #114).

**The merchant's own bank, apart from settlements (PR #104, ADR 0025).**
`cashOrBank()` sent every transfer to `BANK_PAYSTACK`, so a customer paying
into a merchant's GTB account landed in an account labelled "Bank (Paystack)"
— wrong for every merchant who could currently exist, since Paystack is gated
on §47. Worse, one account holding both produced a balance matching no
statement anybody holds, so reconciliation would have been incoherent before
it was built.

That PR also found something worth remembering: **FORCE RLS applies to the
table owner**, so a data migration relabelling tenant rows updates ZERO rows
in production while passing in dev and CI, both of which run as superuser.
`applyMigrations` now refuses to run as a role without superuser or BYPASSRLS,
which is why a production migration role is on Angelo's list.

**Every statement was dropping the last days of the month (PR #105).** March
lost three days, May and July one each, and it reached all four statements
including the cumulative balance sheet. The period window added a month to a
Lagos-shifted timestamp instead of adding it to the DATE and shifting after.
Found by driving July, not by a test.

**Bank reconciliation, in five slices (PRs #106 to #109, #112).** A statement
is read from CSV or Excel with the date order inferred across the WHOLE file
and `mixed_date_order` refused outright; lines are stored append-only, keyed
by a fingerprint so re-uploading the same file changes nothing. The matching
rule is deliberately timid: exact amounts, four days either side, and a
pairing only when the line has one candidate AND that posting has one line
wanting it. A wrong match reports agreement between books and bank that does
not exist, which is the single failure the whole surface exists to catch.

What the rule refuses, a merchant decides: they may lift the date window and
the ambiguity, never the amount, because two figures a bank charge apart are
two facts. Releasing is a DELETE, so an automatic match is safe to offer at
all. `bank_line_matches` holds two unique indexes, one each way, so a
reconciliation cannot explain the same money twice.

#112 is the test that proves the SEAM: import a statement, record the payment
from the dashboard, watch it become a pairable bank movement, pair it, read a
difference of zero. Its mirror matters as much — a CASH payment must never
reach the bank reconciliation.

**Both directions of payment, from the dashboard (PRs #110, #111).** Paying a
supplier did not exist at all, and the payable ageing joined only the
purchase's OWN ledger transaction: settling a debt by journal dropped the
register to zero while the ageing reported it standing, ageing past ninety
days, forever. Two figures in one accounting product disagreeing. The ageing
now nets attributed payments and returns whatever no purchase accounts for as
`unlinkedK`, derived by subtraction, so buckets plus unlinked equal the balance
by construction rather than by diligence.

Recording money RECEIVED had existed since M1 and was reachable only from
WhatsApp: a merchant on the Bank page looking at an unexplained transfer had
to leave the dashboard to record it. It is RECORDED, never VERIFIED (ADR
0014), and the receipt register shows it as "Payment recorded".

**Equipment is not a month's expense (PRs #113, #114, ADR 0026).** A ₦450,000
generator reached `EXPENSES`, so the month of purchase reported a loss the
business did not make and every month after reported a profit it did not.
Three accounts: `EQUIPMENT`, `ACCUMULATED_DEPRECIATION` (a contra-asset
needing no special handling, because `naturalBalance` already nets debits
against credits for assets) and `DEPRECIATION`. Straight line, monthly, no
salvage; the last month absorbs the rounding so an asset depreciates to
EXACTLY its cost.

The monthly sweep shipped in the same PR deliberately: without it the feature
would be a NEW misstatement in place of the old one, holding a generator at
full price forever under a page promising a monthly charge that nothing made.

#114 exists because #113's copy told merchants to record a sale as a journal
entry, and that is impossible: `postJournal` is two accounts, a disposal needs
four lines, and there was no gain-or-loss account. ADR 0026 is amended with
the original claim STRUCK rather than rewritten. The result is measured against
BOOK VALUE, not the price paid, so depreciation already charged is never
counted twice.

**The chart is fifteen accounts now**, and the guard test in
`apps/api/src/reports/accounts.test.ts` pins the number on purpose: it is what
makes the next addition a decision somebody writes down rather than a diff.

**What is still missing before merchants.** Almost none of it is code:

1. **Three Meta-approved templates.** Authentication for sign-in codes
   (`META_OTP_TEMPLATE`), and two Utility templates: the grace reminder
   (`META_BILLING_TEMPLATE`) and the retention warning
   (`META_RETENTION_TEMPLATE`). Each has two body parameters and each fails
   in the safe direction while unset. The retention one has teeth: no
   template means no warnings means no deletions, so the published schedule
   is not actually being kept until it is approved.
2. **Two sidecars to deploy.** `STT_URL` for AfriSpeech transcription (ADR 0008) and `OCR_URL` for receipt text (ADR 0024). Both are promises the
   privacy pages make out loud, both refuse honestly while unset, and NEITHER
   may be pointed at a hosted provider without changing the page first.
3. **Credentials.** Meta WABA, Paystack test keys, the three secrets
   (`REKODA_API_SECRET`, `VAULT_KEY`, `MATCH_KEY`), and an operator identity
   provider (`OPERATOR_OIDC_ISSUER`, `_AUDIENCE`, `_JWKS_URL`) — production
   refuses to boot without one, and refuses `REKODA_OPERATOR_SECRET` with it.
   Paystack stays in test mode until written confirmation (spec §47).
   `CONNECTION_KEY` is deliberately NOT `VAULT_KEY`: account numbers are
   stored as cipher plus last4 and never echoed anywhere.
4. **A production migration role with superuser or BYPASSRLS.** New at PR
   #104 and easy to miss because nothing fails loudly: FORCE RLS applies to
   the table owner, so a data migration touching tenant rows silently updates
   ZERO of them under an ordinary role. Dev and CI both run as superuser, so
   neither can demonstrate it. `applyMigrations` now refuses to start without
   one, which turns a silent no-op into a startup error.
5. **Company facts for the legal pages.** Registered entity, address and
   support address. `/terms`, `/refunds` and `/privacy` render a visible "not
   set yet" badge wherever one is missing, so nothing can go live naming the
   wrong body, but they mean little until the facts are real.
6. **The voice benchmark** (ADR 0024, C11). 30 to 50 real Nigerian voice
   notes spanning male and female voices, Lagos and non-Lagos accents, noisy
   shops, code-switching and spoken amounts. The metric is whether the
   financial instruction came out right, not word accuracy.
7. **M5 Integrate** — the WhatsApp catalogue webhook (Door 3) is what remains,
   and it waits on Meta approval rather than on us. The note that used to sit
   here said the priority was ingesting external orders rather than building a
   native catalogue; PRs #90 to #93 built the catalogue and the shop anyway,
   and that was right: Doors 1 and 2 need no approval from anybody and they
   feed the bookkeeping rather than replacing it. Every price on the shop is
   the merchant's own, every order still becomes an invoice through the same
   engine, and Rekoda still holds no money.

### Since PR #114: one bug, found eight times

PRs #115 to #122 are almost entirely one defect wearing different clothes: a
page or a reply that describes ITS OWN PAGE and presents that as the business.
Worth reading as a group, because the shape recurs and the next one will look
new.

**Where it was only a wrong number.** The stock reply handed a merchant twenty
products as though that were the shop, and counted the empty shelves it could
see rather than the ones they have (#116). The dashboard's stock footer told a
205-product merchant they had 200. The bank page said "412 lines" above a table
of 100 (#120). The asset register, the catalogue footer, the orders list, the
billing history and the payments list all did some version of it (#119, #121,
#122).

**Where it stopped somebody working.** Order pricing scanned a 300-row page and
answered "I cannot find it in what you sell" about a product the shop stocks
and has priced (#117). Bank entries and asset disposals could not be reached at
all from the only screens that offer them (#118, #119). The catalogue's pickers
stopped at product 300, and the twelve unpriced products a merchant needed to
fix were the twelve they could not reach (#121).

**The worst one was a zero.** `unpriced` on the catalogue is what the contract
calls the number that stops a shop selling. Counted off the page it came back
as ZERO for a shop with twelve listed products nobody could buy, so the page
rendered no warning at all. Not a count that was low: a warning that was
absent.

Three shapes of fix, and which one applies is a real decision each time:

1. **Ask for what you need.** Order pricing looks products up by the names in
   the order (`catalogueByNames`); the bank page asks for movements matching
   the amounts on its own lines; `matchByHand` asks for the one id it was
   handed. The cap stops mattering rather than getting bigger.
2. **Sort so the cap drops history, not work.** The asset register puts what
   is still owned ahead of what was sold; the statement page puts lines still
   needing a decision ahead of settled ones. Only works where order is free —
   the catalogue is name-ordered ON PURPOSE, because a list that reorders
   itself when a sale lands is a list where the row you were about to change
   moves.
3. **Carry enough, and say what is missing.** Counts come from SQL over the
   whole table, never from `rows.length`, and the page says what it left out.
   All nine registers now do this; six already did.

Both limits first recorded here as open tasks are now fixed. The public shop
pages at sixty products per page (#55): sellable is filtered AND paged in SQL,
each page is self-canonical, a page past the end is a 404 and a mangled page
parameter opens page one. And `reconcile` reads the whole statement (#56):
`allBankLinesFor` walks the table in bounded chunks by id keyset, the matching
rule still runs once over the complete list (batching the RULE would let a
pairing depend on chunk placement), and the chunk size is a documented test
seam so a test can prove the walk crosses a boundary.

**A fixture that drifted by 13% of dates (#120).** Two depreciation tests went
red with no code change. `buyMonthsAgo` built its date as `monthsAgo * 30.5
days`, so on 23 August "one month ago" landed on 24 July, and an asset bought
on the 24th has not completed a month by the 23rd. `monthsElapsed` was right
and the fixture was lying. Swept across two years at three times of day it
disagreed on 1,764 of 13,140 combinations. Anything that means "a month ago"
in a test steps calendar months now.

**And one test that read as coverage and was not.** The sweep named "every
reply" ran over twelve of the sixty-two builders in `replies.ts`. It covers all
sixty-two now, with a guard that fails when somebody adds one and forgets. The
same trap caught the catalogue's api-level count test, which cannot detect the
bug it was written for (twelve products under a thousand-row cap cannot
diverge); rather than inflate the fixture it is named for what it proves and
points at the repo test that does the real work.

### The full-system audit and its five remediation PRs (23 Aug 2026)

After the cap-class campaign closed, a three-lane adversarial audit
(scalability, safety, correctness) produced roughly thirty verified findings.
Five PRs closed all of them, in severity order:

- **#124 role matrix** — RolesGuard existed on six routes; it now guards
  every write on every controller AND the chat surface. Owners do
  everything; delegates record trade; accountants read and export, plus bank
  reconciliation (annotates, moves nothing). The web turns 403s into
  sentences via ApiForbidden.
- **#125 name tokenisation** — the gateway's known-name pass replaces every
  stored customer name before a model sees it; a first mention becomes an
  encrypted facet with a token in the same transaction, and no raw name is
  persisted anywhere along the way (drafts, previews, the inbound row).
- **#126 scale and lost work** — hash-indexed matcher; (business_id, id) on
  bank lines; webhooks allow-listed past the per-IP limiter (Meta delivers
  everyone's traffic from a handful of IPs); the Meta webhook answers non-200
  on storage failure; record+enqueue in one transaction; the pump's stranded
  lane; paySupplier FOR UPDATE.
- **#127 idempotency** — clientRef on merchant payments; one pending charge
  per upgrade/pack target; folded-name unique index behind
  findOrCreateProduct; delivery lock on weighted average; stocktake advisory
  lock; closeBooks compare-and-set; Lagos years in the last three UTC
  numbering sites; the renewal backdate floor; released grace claims.
- **#128 sweeps and hardening** — every sweep drains until a short page with
  a progress guard; runExclusively elects one replica per sweep; documentById
  for deliveries; SQL-bounded exception queue; v2 AAD-bound vault blobs;
  hash-compared operator secret; strict UUID guards; a 16 MB media ceiling.

Lessons that cost time, so they are written down:

- **A batched IN over an RLS table returns nothing.** The sign-in
  membership loop is one pinned read per membership BY DESIGN; "optimising"
  it broke every invited-member test within minutes. RLS makes the pin per
  business the price of the policy.
- **The api integration suite runs against packages' BUILT dist.** After
  editing packages/db or core, rebuild before running the api suite, or the
  failures point at code that no longer exists.
- **drizzle's sql template does not bind JS arrays as postgres arrays** in
  raw execute: `= ANY(${ids})` sends a scalar. Use `IN (${sql.join(...)})`
  like openMovements does.
- **REKODA_TRUSTED_PROXIES must be set in any deployment behind a proxy**,
  or the per-IP limiter trusts any X-Forwarded-For. Unset means trust-all,
  which is only acceptable in development.

The standing process from here was docs/archive/SYSTEM-PLAN.md: plan first, a failing
test per fix, the whole estate green serially before any push, one PR in
flight at a time.

### From #124 to #231: the plan finished, the schema proven, the closeout (24 Aug - 5 Sep 2026)

The longest era compresses well because its record lives elsewhere: the
build plan's amendment log carries every PR (entries 1.13 through 1.139),
and `docs/audits/` holds the 1 September audits verbatim. What a new
session must know:

- **The 132-PR build plan completed.** Every planned slice from PR-021
  (command bus) through PR-132 landed and is marked MERGED in the plan's
  own tables, including the accounting kernel and both golden-fixture
  gates, the payment hub, WABA connection and W3 commerce, reconciliation
  tiers, billing, the developer API, and production hardening. The only
  never-built rows are PR-006 to PR-009 and PR-115, blocked by design on
  the owner-approved R0A-i production provenance report.
- **The R1/R2 audits were executed, not just filed** (GitHub #196 through
  #222, migrations 0130-0145): `external_events` got its three-policy
  tenant model; every status column got its CHECK from evidence, never
  from comments; indexes were added on EXPLAIN plans, not by count; and
  ruling 1 closed at **34 audited tenant-composite foreign keys plus 14
  more the audit missed** (group F, found by re-measuring), each proven by
  cross-tenant refusal tests and a standing closure query that fails the
  suite if a weak edge ever returns. The RLS predicate suite
  (`rls-invariants.integration.test.ts`) now asserts the canonical tenant
  predicate character-for-character from `pg_policy`. Raw bank narration
  is dropped (0127) and never persisted in any derivative.
- **The ordering family** (0146, 0148, 0149): `now()` is transaction-start
  time, so rows written by one job shared an instant and read back in
  arbitrary order. Conversation transcripts, checkout breakdowns and -
  the one that mattered - the draft a merchant's "yes" executes now order
  by `clock_timestamp()` defaults, deterministic tiebreakers, and for
  `command_drafts` a `GENERATED ALWAYS` identity `insertion_seq` that no
  caller can choose (#230). Ruling 5's two redundant single-column FKs
  are dropped (0147).
- **Launch closeout** (#230, #231): after an independent launch review,
  two code gaps closed - the confirmation ordinal above, and numeric
  config that fails closed at boot: all thirteen `Number(env[...])` reads
  now refuse garbage, blanks, hex/exponent forms and wrong signs with a
  one-line error naming the variable, while zero stays a VALUE for the
  brakes (a kill switch, never unlimited). Each PR carried an adversarial
  review round whose findings were fixed in-branch before merge - among
  them a deploy-time reordering hazard in the ordinal backfill and a shop
  flood-brake whose kill switch the first commit would have broken.
- **Owner decisions of 4-5 September:** annual billing STAYS on the
  public pricing page by explicit ruling (the backend bills monthly; the
  annual lifecycle is post-launch work, and the review's truthfulness
  flag is recorded, not relitigated). The fix-plan 7 H7c-H7g enumeration
  was proven unrecoverable from the repository and the owner ruled to
  skip reconstructing it. Dependabot #224 (six minor/patch bumps) merged
  after re-verifying the combined main; NestJS 12 (#225-#227) waits as
  one coordinated post-launch migration.

**Where the next session starts:** the owner holds a fill-in
`.env` template and a per-variable checklist (delivered 5 September);
the next milestone is booting the stack with test-mode values and walking
every feature end to end, then the release-candidate sequence - AI live
eval, live Paystack drill, production backup and restore evidence, branch
protection, legal facts - per `docs/REKODA_OWNER_DECISIONS.md` §2.

## 4. Operational facts a new session must know

1. **Pushing:** the Claude GitHub App is installed on the `AngeloAkuhwa`
   account with `rekoda` granted. A session can push **only if the repo was
   attached to it at start** (the sandbox git proxy enforces a per-session
   allowlist; pasted tokens are ignored by design). Start every working
   session with the repo attached.
2. **Two GitHub accounts exist:** `AngeloAkuhwa` (owns this repo — use
   this one) and `AngeloKindred` (collaborator). Don't mix them.
3. **Tokens:** two fine-grained PATs were pasted into chat during setup and
   are burned — Angelo must revoke them (github.com → Settings → Developer
   settings → Fine-grained tokens). The installed app replaces them; never
   request a PAT again.
4. **drizzle-kit** reads the compiled schema (`dist/schema/index.js`) —
   build `@rekoda/db` before `generate`. Migration 0001 is hand-written
   RLS; keep custom SQL migrations for policy work.
5. **CI** activates fully once `pnpm-lock.yaml` exists at root (it does);
   gitleaks scans full history on every push, and it reads a high-entropy
   string literal in a test as a credential. Compose test secrets from one
   another rather than writing new ones down.
6. **Three database URLs** are needed for the integration suites, and they are
   three different roles on purpose: `DATABASE_URL` (owner, runs migrations),
   `APP_DATABASE_URL` (`rekoda_app`, what the API holds), `WORKER_DATABASE_URL`
   (`rekoda_worker`, the only credential that reads across tenants). Running a
   suite as the owner makes every tenancy assertion pass for the wrong reason.
7. **postgres-js cannot bind a JS `Date` or an array into raw SQL.** Cast
   explicitly (`${d.toISOString()}::timestamptz`) or use the drizzle query
   builder. Coming back the other way, `tx.execute` returns `timestamptz` as a
   **string**, so wrap it in `new Date(...)` before it reaches a caller that
   expects one.
8. **Secrets are not interchangeable.** `REKODA_API_SECRET` signs setup grants;
   `REKODA_OPERATOR_SECRET` is the plaintext operator header OUTSIDE
   production only, and must differ (config refuses to boot otherwise);
   `VAULT_KEY` seals payloads and `MATCH_KEY` derives match keys, and they are
   deliberately not the same as `CONNECTION_KEY`. In production the operator
   plane holds no shared secret at all: it verifies a signed token against
   `OPERATOR_OIDC_JWKS_URL`, so the audit trail names a person rather than
   whoever held a string.
9. **Never run the db and api integration suites at the same time.** They
   share one PostgreSQL and each truncates the other's fixtures, so the
   failures land in files nowhere near your change — a run once came back with
   24 failures in `auth.integration.test.ts` for a bank-page edit. Run them
   serially, and treat a surprising failure list as a scheduling question
   before a code question.
10. **A backslash inside a `sql` tagged template never reaches Postgres.**
    `regexp_replace(x, '\s+', ' ', 'g')` arrives as `'s+'` and quietly
    replaces runs of the letter s, mangling every value it touches. Use POSIX
    classes — `'[[:space:]]+'` — which need no escape. The two name-folding
    queries in `stock.ts` and `catalogue.ts` are the only regexes in any SQL
    template; keep it that way.
11. **A CI "all green" derived from an empty pending-list can be a lie.**
    GitHub registers this repo's five checks over several seconds, so a poll
    that asks "is anything pending" too early sees two registered checks, none
    pending, and reports success while three jobs are still running. Require
    the count as well as the state before merging on a poller's word, and
    confirm against the API.
12. **A page and a reply may only state numbers about the BUSINESS, never
    about their own page.** Counts come from SQL over the whole table; a
    caller that shows a page says what it left out. This is not a style
    preference — it is eight merged bug fixes (#115 to #122), and §3 has the
    three shapes of fix and when each applies.

## 5. Working agreements with Angelo (standing preferences)

- **Security and scalability are default requirements**, not features to
  ask about. Two-layer tenant isolation, hashed tokens, encrypted vaults,
  audit trails — always.
- **No Azure** (cost). Hosting is Hetzner + Cloudflare + R2 (ADR 0006).
- **AI:** strongest affordable model — Sonnet is the runtime default
  (ADR 0007); top-tier models for build/evals; escalation is a config flag.
  No hardware purchases ever. (Voice transcription is hosted OpenAI per ADR 0032; the earlier self-hosted STT preference is superseded.)
- **No zip-file deliveries** — everything through the repo as reviewable
  conventional commits. (Bundles were a one-time workaround for the proxy.)
- **UI work uses the UI/UX Pro Max skill + 21st.dev inspiration**, and
  Angelo wants to **see screenshots of UIs in chat** (light + dark, mobile
  included) when pages are built.
- Angelo welcomes **honest pushback with reasoning** — he has accepted
  several reversals of his own suggestions when argued properly (e.g. no
  WhatsApp caption branding, STOP semantics, tiered honesty copy). State
  disagreement plainly, then do what he decides.
- Plans before builds: for substantial new work, write the plan, let him
  review, then execute on "go".
- Money rules are absolute: integer kobo, deterministic computation, AI
  proposes / code disposes, no figure in any reply that didn't come from
  the deterministic layer.

## 6. Open items owned by Angelo

The canonical register is `docs/REKODA_OWNER_DECISIONS.md` §2, which
carries each item as the question to answer. The working list as of 6
September:

- **Fill the production environment.** A fill-in template
  (`rekoda-production.env.template`) and a per-variable checklist were
  delivered on 5 September; every value boots fail-closed, so a typo is a
  one-line startup error naming the variable. Test-mode keys first, on the
  host, never in git.
- **Branch protection on `main`** - still off, zero rulesets. PR + CI +
  integration + migration replay + e2e + secret scan required; no force
  pushes; minutes of work protecting months of it.
- **Production backup evidence** - the runbook's design is written but
  nothing is enabled or evidenced yet: off-box backups, WAL/PITR, an
  encrypted logical dump, alerting, and one restore drill into a clean
  database before the first paying merchant.
- **The AI live eval** - `docs/ai-launch-readiness.md` has every gate
  wired and every live metric still reading "not yet run". An owner-run
  eval against the configured models is a launch gate.
- **Three WhatsApp templates approved on the WABA** - `META_OTP_TEMPLATE`
  (nobody signs in without it), `META_BILLING_TEMPLATE`,
  `META_RETENTION_TEMPLATE` (the retention sweep deletes nothing while it
  is missing, by design).
- **Written confirmation before Paystack goes live** (spec §47), then one
  controlled real-money drill end to end: payment, verification, booking,
  allocation, receipt, reconciliation, refund, webhook replay, no
  duplicate booking.
- **The company facts** for `/terms`, `/refunds`, `/privacy` and the
  `NEXT_PUBLIC_LEGAL_*` values - production web refuses to boot without
  them (all but the NDPR auditor line, which stays blank unless a genuine
  filing supports it). Legal/DPCO review of the drafts.
- **The R0A-i production provenance report** - run, reviewed, approved
  per `docs/runbooks/r0a-provenance.md`; unblocks PR-006 to PR-009 and
  PR-115 and nothing else.
- **Tax, fiscalisation and accounting sign-off** - on the register so the
  quiet items do not vanish behind the loud ones.
- Secure `rekoda.app` (and ideally `rekoda.ng`); CAC name alignment for
  Meta business verification; the accent-benchmark voice notes (ADR 0024
  C11); VoiceReceipt's fate for current testers.

Superseded from earlier versions of this list: the two self-hosted
sidecars (`STT_URL`, `OCR_URL`) are not deployed and never will be -
ADR 0032 replaced them with hosted OpenAI transcription and Anthropic
vision, and the privacy pages already describe that architecture.

## 7. Standing review triggers (do not lose these)

- **1 Sep 2026** — Meta publishes post-October service-message rates →
  re-run every COGS table in pricing-model.md (ADR 0002 assumption).
- **First 50 paying merchants** — replace pricing assumptions with
  `usage_events` telemetry.
- **M3 accent benchmark** — self-hosted STT vs provider baseline gates the
  "audio never leaves Rekoda" marketing claim (ADR 0005).
- **The first abandoned trial reaching 90 days** — the retention sweep must
  have a working `META_RETENTION_TEMPLATE` by then, or the schedule
  `/privacy` publishes stops being kept (ADR 0024).
- **5,000 published shops** — `/v1/shops` caps the sitemap there and reports
  `truncated`. At that point the answer is a sitemap index with one file per
  slice, not a bigger number in `SITEMAP_SHOPS`.
- **The first merchant to query their gross margin** — weighted average is
  the method (PR #99) and it is only as good as the deliveries recorded. If
  merchants routinely buy without naming a product, the honest response is to
  make the stock page's "no cost recorded" line louder, not to start
  inferring costs from amounts.
- **The first merchant whose bank statement will not parse** — the parser
  names six distinct reasons and the page translates each into something a
  person can act on. If one reason dominates real files, fix the parser for
  that bank rather than widening the rules: `mixed_date_order` in particular
  is refused on purpose, because guessing a date order across a file is how a
  reconciliation quietly matches the wrong month.
- **The first depreciation charge a merchant disputes** — straight line with
  no salvage is ADR 0026's choice, and it is defensible rather than
  universal. If merchants' accountants routinely expect reducing balance, that
  is an ADR amendment with a rate somebody has an opinion about, not a
  setting to expose.
- **Before anyone caps `reconciliationsFor`** — it is the one query on the
  payments page with no limit, and that is load-bearing rather than an
  oversight. The page says "Nothing. Every verified payment matched what was
  expected" whenever the OPEN exceptions filtered out of it come to zero, and
  that sentence is only true because the filter runs over the complete set.
  Cap it the way `paymentsFor` was capped and the sentence becomes a lie the
  first time fifty resolved rows crowd an unresolved one off the page: a
  merchant told their money is fine while it is not. If it ever needs a cap
  for load, it needs an open COUNT alongside it, and the page must read that
  rather than the array. Checked and true as of PR #122; nothing enforces it.
- **The first merchant past 10,000 invoices, receipts or expense entries** —
  every export link says "Download ALL ... as a spreadsheet" and `EXPORT_ROWS`
  stops at ten thousand with nothing reporting truncation. The number was
  chosen deliberately as roughly a decade of a busy shop, and the reasoning is
  in the controller; the word "all" is what makes it a promise rather than a
  page. Whoever gets there needs either a report of what was left out or a
  streamed export, not a bigger constant.
- **Any run where `assetsDue` returns more than a handful** — the
  depreciation sweep bounds catch-up at twelve months per asset per pass, and
  logs what it charged. A count that stays high across passes means the sweep
  is not running often enough, not that the bound is wrong.

---

_Update discipline: at the end of each session, amend §3 (status), §4
(new operational facts), and §6 (open items) in the same PR as the work._
