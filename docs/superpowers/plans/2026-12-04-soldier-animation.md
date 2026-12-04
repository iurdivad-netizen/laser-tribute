# Soldier walk and shoot animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Soldiers show leg-step frames while walking and a firing pose while shooting.

**Architecture:** Posed figures are built at runtime in `src/art/figure.ts` from the body pixels; `Effects` says which
pose a unit is in; the renderer passes it to `unitFigure`.

**Tech Stack:** TypeScript, canvas, vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-laser-tribute-soldier-animation-design.md`

## Global Constraints

- Figures stay 16x32; feet on row 31; legs = bottom 6 rows (n/s lift), bottom 4 rows (e/ne/se shift).
- Fire pose lasts 110 ms (the recoil), weapon 1 px longer, tip `#ffe14d`.
- `src/render/hit.ts` keeps the standing figure.

## Review Focus

- A long weapon in the `s` view reaches the leg rows: the step frame must still show the whole weapon (paint the
  weapon after moving the legs).
- A lone step (enemy, reaction) uses stride 0; a walk alternates 0, 1, 0, ...
- A unit that walks and is then shot at: stagger kick must not show the fire pose (only the shooter's own shot does).

---

### Task 1: Posed figures

**Files:** Modify `src/art/figure.ts`; Test `tests/figure.test.ts`

**Interfaces:** Produces `export type Pose = 'stand' | 'step0' | 'step1' | 'fire'`;
`unitFigure(side, facing, weapon, role?, name?, pose: Pose = 'stand')`.

- [ ] Tests: for every side and view, `step0`/`step1` differ from `stand` only in rows 26..31 and are not equal to
  `stand`; `fire` differs from `stand` only by weapon pixels and contains `#ffe14d`; the full weapon (`added`) is
  present in step frames of the `s` view with `sniper`.
- [ ] Implement: split `armedFigure` into a weapon painter over a given body (keeps the fits/throw checks), extra
  length and tip colour for `fire`.
- [ ] `npx vitest run tests/figure.test.ts` passes; commit.

### Task 2: Pose from effects, drawn by renderer

**Files:** Modify `src/render/effects.ts`, `src/render/renderer.ts`; Test `tests/artrender.test.ts`

**Interfaces:** Consumes `Pose`. Produces `Effects.unitPose(unitId: string, rawNow: number): Pose`.

- [ ] Tests: two chained `moved` events give `step0` then `step1` in each step's first half and `stand` in the
  second; a lone step gives `step0`; a `shot` event gives the shooter `fire` for 110 ms and the target never `fire`.
- [ ] Implement: `stride` on move effects; a `fire` effect kind pushed beside the recoil kick.
- [ ] Renderer passes `effects.unitPose(u.id, now)` to `unitFigure`.
- [ ] `npm test` and `npm run build` pass; commit.
