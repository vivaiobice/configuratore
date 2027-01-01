# Terrain boundary correction implementation plan

> **For agentic workers:** Execute the assigned corrections in the shared isolated worktree, with one owner per runtime file and independent review before packaging.

**Goal:** Make Adatta al terreno produce a verifiable proposal for the real Cascina Elena Chardonnay 775P case, fixing the five known geometric regressions while preserving existing drawings on every rejected or interrupted operation.

**Architecture:** Keep the existing frozen native DEM, level-contour families, physical clipping, and atomic proposal/apply/restore workflow. Correct demonstrated boundary representation and coordinate round-trip errors at their source; every accepted result must still pass altitude, ground spacing and source containment checks.

**Tech stack:** Existing JavaScript ES modules, exact rational geometry, worker-based operation budgets, Node test suite and browser application harness.

**Spec:** Existing approved requirements in `../specs/2026-10-04-terrain-vineyards-design.md` and current user instructions. Rows should follow a constant elevation where possible, ground spacing may differ by at most 0.20 m, and portions separated by passages remain independent.

## Global constraints

- Preserve the complete 1.3.13 package and active Counts services; no backend or user-project writes.
- Never accept a partial, sampled-only or uncertified family; retain the prior drawing when computation fails.
- Do not enlarge budgets, reduce DEM resolution, remove regressions or widen spacing tolerances as a substitute for a correct result.
- Keep manual rows, passages, exclusions, 3D controls, quantities, PDF, Media and Counts behavior.
- The real field and private DEM stay outside the distributed archive. Identify synthetic test cases as synthetic.

## Review focus

- Coordinate round-trip at outer corners, concave vertices, holes and passage endpoints must preserve proven contact ancestry or reject with the old drawing intact.
- A small source interval outside support must be resolved geometrically, never silently declared inside by an unqualified epsilon.
- Replacing one cut must retain its width and unrelated portion results; restore must recover the entire prior group.
- Replaying a saved accepted result must yield the same row quantities and geometry.
- Worker exhaustion and cancellation must not write a partial project or relax the spacing certificate.

## Task 1: Finite source ancestry and explicit scoped levels

Files: `src/terrain-polyline-source.js`, narrowly necessary routing in `src/terrain-contour-family.js`, pinpoint regression tests.

- [x] Reproduce failures in polyline consumers, scoped family and five-metre crease tests.
- [ ] Trace native/geographic contact ancestry and uncovered endpoint intervals to their actual creation.
- [ ] Add a small regression for the confirmed mechanism, observe failure, then correct representation without weakening validation.
- [ ] Run the three affected files and related finite-source/replay tests.

## Task 2: Physical service-band boundary casting

Files: `src/terrain-surface-bands.js` and pinpoint regression tests.

- [x] Reproduce failures in native cut history and scoped foreign replacement before restore is reached.
- [ ] Trace source contact serialization on plane holes/corners and identify why the valid band is rejected.
- [ ] Add a meaningful boundary regression and make the smallest source/casting correction.
- [ ] Verify original width, unaffected portions, full-group restore and band containment.

## Task 3: Real Chardonnay replay and operation verification

- [ ] Retrieve only the named project geometry, parameters and frozen DEM through read-only access; retain private evidence outside the package.
- [ ] Reproduce current failure with unchanged inputs and capture the rejection phase and budget.
- [ ] Replay corrected calculation for both real portions, then verify altitude, spacing, rows, head posts, JSON reload and failure atomicity.
- [ ] Run full `npm test`, `npm run check` and whitespace checks; report every remaining failure explicitly.
- [ ] Run the existing browser workflow with a real minimized fixture if feasible, preserving the boundary between real geometry and simulated transport.
- [ ] Obtain independent whole-change review; package one complete versioned ZIP with current documentation and verified inventory. Do not publish the live frontend.
