# Laser Tribute story mode: armory and loot economy

**Status 2026-11-30:** approved (approach A), plan written, nothing built.

## Intent

Story mode gets its own gear economy, different from Campaign. The squad owns an armory. Gear comes from the marketplace, from research and production, and from loot. Recovered loot can be used, sold or studied. Money comes from missions, from time passing and from sales.

Rui asked for this and said "just draft it", so the reason behind it is not recorded. My guess, to be corrected: loot and credits should lead to real choices between fights.

## What happens today

- Weapons, grenades and spare clips are rented: paid for each mission and gone afterwards. Gadgets and the scope already stay in the stash when a survivor still carries them.
- Unresearched gear costs 150% on the equipment screen. Research only removes that premium.
- Income is daily pay per held or allied region (CALM 4, STANDARD 3, PRESSURE 2, plus supply contracts) and 5 credits per kill. Winning pays nothing extra.
- A won mission puts dead enemies' weapons and clips in the stash, capped at 4 weapons and 4 clips. Surplus is discarded.
- A lost mission leaves the stash unchanged.

## Approaches

- **A. Owned armory, built on the stash (recommended).** The stash already counts items, covers kit for free and handles gear returning from a mission. Everything bought now stays. Reverses the 2026-11-23 "rented kit" decision and needs new prices.
- **B. Keep rented kit, add sell and study to the stash.** Smallest change. No real armory, and production has little point when gear lasts one mission.
- **C. Individual items with condition, repair and names.** More attachment to gear, much more screen and save work, and repair chores. Not recommended.

The rest of this draft assumes A. All numbers are starting values and live in `BASE_RULES`.

## Goals

- Every recovered weapon is a choice: use it, sell it or study it.
- Research has two payoffs: a cheaper market price and production in the workshop.
- The player can never be too broke to fight.
- No way to gain credits by repeating buy, build, sell or take-and-return.

## Non-goals

New weapons or enemy-only gear, item condition or repair, a market with changing stock or prices over time, balance changes to the tactical game, a new camp painting, new audio.

## Anti-goals

- Any change to Tutorial or Campaign behaviour, their saves or the recorded enemy-turn fingerprints.
- A base that is homework. Nothing has to be tidied by hand: surplus sells itself.

## Rules

### Armory and ownership

- Kind of item: weapons, armour and scope are durable. Grenades, clips, medkit and scanner are consumables (a used medkit or scanner is gone, as today).
- Buying in the market adds to the armory. Unused gear returns after a mission. (Changed 2026-12-02: the equipment screen no longer buys; see below.)
- **Won mission:** all deployed gear comes back, including a fallen soldier's. Used consumables do not.
- **Lost mission:** all deployed gear is lost.
- **Pistol:** standard issue. Always free, never stored, never sold. Looted pistols are sold automatically.
- The story fallback kit becomes four pistols with no grenades, at no cost. This replaces today's rule that forgives a shortfall on the cheapest kit, which with ownership would hand out sellable gear for nothing.
- The spare clip included with every weapon never returns to the armory, for the same reason.
- A new story starts with 2 rifles in the armory.
- Each physical item is counted once, including a weapon swapped for a picked-up one mid-mission.

### Space

- One shared space for everything stored: every item takes 1 space, whatever it is (pistols are never stored). 40 spaces, plus 20 per research node: Armory I (60 credits, 4 days) and Armory II (100, 5). Changed 2026-12-02 from 8 weapon slots plus per-item caps, which players could not find; every armory tab and the camp show `SPACE n/40`.
- The workshop's running job holds one space, so its delivery always fits.
- A save from before the change may hold more than the space (old rules allowed 99 of each grenade). It keeps what it has; buying and building wait until it is under the space, and only gains past what it holds are sold.
- Any gain over the space sells the surplus at the sale price, cheapest first. One copy of a weapon that can still be studied is never auto-sold. The result screen says what was sold.

### Prices

"Base" is the price in `config.ts`.

| Price | Durable | Consumable |
|---|---|---|
| Market, researched | 2 x base | base |
| Market, not researched | 3 x base | 1.5 x base |
| Workshop build (researched) | 1.2 x base | not built |
| Sale | 0.4 x base | 0.4 x base |

Sniper rifle as an example: market 80, unresearched 120, build 48, sale 16.

I earlier suggested selling at about 40% of the buy price. This draft uses 40% of the base price instead: 40% of the market price would double sales income and, by my rough unmeasured estimate, make loot worth about as much as daily region income.

### Workshop

- Builds a researched weapon (not the pistol), armour or scope. The rifle counts as researched.
- Credits are paid at the start. One job at a time, separate from research. Days: rifle, shotgun, armour, scope 2; SMG 3; sniper 4. Labs do not shorten it.
- Jobs tick in `advance`. A started job cannot be cancelled.

### Studying loot

- Applies to shotgun, SMG and sniper: the weapons enemies carry that the squad can lack.
- STUDY consumes one from the armory, at once. That research node then costs half the credits and half the days, and no longer needs its prerequisite.
- Once per node. The research itself still has to be started in the lab.

### Income and costs

- Daily region income and the kill bounty stay.
- **Mission pay** on a win: 20 + 5 x map type (20 to 65).
- **Loot sales**, by hand or automatic.
- **Wages:** 2 credits per day for each soldier in the barracks beyond four, taken from income, never taking credits below zero.
- **Allied discount:** each allied region lowers market prices by 3%, at most 15%.

## Screens

- The MARKET building becomes **ARMORY**, using the same painting. Its panel has three views: STOCK (sell, study), BUY and BUILD.
- The equipment screen keeps its flow but takes kit only from the armory, plus free pistols (changed 2026-12-02 at Rui's request). It shows no prices or credit budget; when the armory runs out of an item it says so.
- The result screen shows mission pay, loot recovered, items sold and, after a loss, gear lost.
- Building info and item cards describe the new prices.

## Code touched

- `src/core`: `loadout.ts` and `gear.ts` (story prices), `stash.ts` and `loot.ts` (story return and cap rules; Campaign shares `nextStash` and `capStash`, so its behaviour must stay behind them unchanged), `world/world.ts`, `world/base.ts`, `world/research.ts`, `world/barracks.ts` (`kitBudget`), `world/story.ts` (scene rewards use the cap rule), `world/buildinginfo.ts`, `world/iteminfo.ts`.
- `src/storysave.ts`: version 4 adds `research.studied` and `production`. Older saves load with none of either and get 2 rifles. The strict validator covers both.
- `src/screens`: `base.ts`, `basepanels.ts`, `equipment.ts`, `result.ts`. `src/app.ts` for the panel actions and loot text.
- `src/sim/story.ts`: the bot sells, studies and builds with a simple policy.

## Build order

1. Ownership, prices, selling, space, mission pay, save version.
2. Studying and the workshop.
3. Wages and allied discount.

Each step ends playable.

## Testing and acceptance

- Unit tests for each rule above, including old-save loading and rejection of corrupt new fields.
- No sequence of buy, build, sell, study and mission return with nothing looted raises credits.
- A story with zero credits and an empty armory can still start a mission.
- Tutorial and Campaign tests, fingerprints and balance runner unchanged.
- The headless story bot finishes CALM runs without errors or stalls and reports credits earned per source and left over. A large unspent pile at the end means prices or sinks need tuning.
- Browser check of the three armory views at desktop and phone-landscape sizes.

## Risks

- Income rises (mission pay and sales) while owned gear lowers spending, so late-game credits may pile up. Wages are a small sink. Tuning is expected.
- Only three weapons can be studied, so studying matters mostly in the first half. More would need new content.

## Left to the builder

Panel layout, row wording, how the story rules are separated from Campaign's in code, and the bot policy.
