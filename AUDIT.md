# Game and reachability audit

Reviewed the Tech District inspection/circuit puzzle, Residential recycling code and data wipe puzzles, Repair Lab decisions, Scrap Yard hazard hunt and route decision, Recycling Center sorting, Final Mystery, and the shared progression/timer flow.

## Findings and fixes

| Area | Confirmed issue | Fix |
| --- | --- | --- |
| App shell / scrolling | Pages inherited competing viewport heights and nested hidden overflow. Tech District's scene workspace collapsed to zero height; several long pages were not reachable through one scroll owner. | Added `AppShell` around all routes, with a 40px short-landscape header and one `main` scroll area. Removed the affected per-page viewport heights and let long zone content contribute natural height. |
| Tech District decision result | The result panel could clip its hazard, recovery, and repairability summary and hide Continue. | The result card has a bounded height, an inner scroll area, and a sticky Continue footer. |
| Other overlays | The area unlock, achievement toast, map waypoint sheet, and guide panel could exceed the available height or put their actions out of reach. The achievement toast's old 4-second entrance animation kept it offscreen for most of its lifetime. | Added bounded scroll regions and sticky actions/close controls; shortened the toast entrance to 300ms. |
| Tech District resume | Completed-device choices were held only in component state. Reopening the district after reload made completed devices selectable again and could block zone completion. | Initialize the device checklist from persisted decisions. |
| Circuit puzzle | A wrong placement was saved as final and removed that part from the component tray, making the puzzle impossible to finish after one mistake. Partial placements also disappeared when leaving the page. | Wrongly placed components remain available to move; all placements persist in game state. The 180ms hold and tap-select/tap-place paths remain available. |
| Puzzle rewards | Circuit puzzle (+130), Residential recycling code (+100), and Residential data wipe (+120) displayed rewards without adding them to the score. | Award the displayed points once per puzzle completion. |
| Residential data wipe | Its staggered timeouts continued after leaving the puzzle and could set state after unmount. | Clear scheduled steps when the puzzle closes or unmounts and ignore repeat starts while wiping. |
| Repair Lab | Decision progress was local only, so a reload could lose completed assessments. Reopening an assessed item could append another scored decision, and advancing from a review could move the player back into already completed items. | Hydrate assessments from saved decisions, keep review non-scoring, and advance to the next unfinished device. |
| Scrap Yard | Found hazards and the correct-route completion were not fully persisted, allowing repeat hazard/route rewards after reload. A wrong route could proceed to the secured-zone result. | Persist found hazard IDs and successful route state, award route points once, and make a wrong route offer Try Again. |
| Recycling Center | Sorted items were local only, allowing repeat scoring after reload. The result delay also allowed rapid repeat inputs, and the combo badge stayed visible after a wrong sort reset the streak. | Persist item classifications, lock input during the result delay, restore progress, and clear the combo when a streak breaks. |
| Final Mystery | Empty state displayed invented totals (6 inspected, 3 repaired, 2 donated, 4 hazards, 3 recycled). Root-cause points and the plan reward could be earned again after revisiting/reloading; plan choices were lost. | Show actual zero counts, persist findings and plan progress/results, and award the plan score once. |
| Achievements | Achievement point values appeared in the toast but were never added to score. | Add achievement points when they unlock, including follow-on score achievements. |
| Zone completion | Returning to an already cleared zone and pressing its completion action could add its zone bonus again and reopen the unlock modal. | Make zone bonuses and unlock flow one-time. |
| Timer | A started mission resumed visually but its timer stayed paused after reload. `timeRemaining || 900` also replaced a valid zero with a fresh timer. | Resume the timer for an in-progress mission and preserve zero; a newly started mission still resets to 900 seconds. |
| X-ray hotspots | The previous shared hotspot coordinates put several material targets outside the device silhouette. | Reposition the four targets in paired columns over the centered device illustration. |

## Answer and scoring review

- Tech District decisions agree with the device records: the swollen battery and end-of-life printer require authorized recycling; repair, reuse, and recycling are accepted only where their device record marks them correct. The laptop reuse option correctly fails until sensitive data is handled.
- The Residential code resolves Battery + Circuit Board + Metal to the Battery Collection Center, matching the marked answer and the explanation. The secure-wipe answer is the only correct option.
- Repair Lab records repair as the intended choice for its three devices; replacing, household disposal, and direct recycling are presented as alternatives with the existing consequences.
- Scrap Yard's verified authorized recycling route is the only successful answer. A failed answer now permits retry rather than granting completion.
- Recycling Center item categories and bins match the sorting data. Wrong sorts count toward total and break the streak; correct sorts award 30 points.
- Final Mystery's budget checks are consistent with its listed costs and ₹10,000 total. The reasoning options support the required repair and hazard-safety coverage.

## Needs your decision

- **Restart semantics:** `Start Mission` resets the timer but preserves saved score and progress. There is already a separate reset action. Should Start Mission always begin a completely new run, or should it continue the saved run? I left this behavior as-is to avoid silently deleting progress.
