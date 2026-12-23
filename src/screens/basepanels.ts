import { faceImage } from './faces';
import { NAME_W } from './baseinfo';
import { itemCard, itemOfKey, itemOfNode, type ItemRef } from '../core/world/iteminfo';
import { rankFor, rankShort } from '../core/ranks';
import type { StashKey } from '../core/stash';
import {
  ARMORY_KEYS, BUILD_DAYS, BUILD_KEYS, alliedDiscount, buildPrice, canBuild, canBuy, canSell, canStudy, isResearched, marketPrice, salePrice,
  armorySpace, spaceTaken,
} from '../core/world/armory';
import { BASE_RULES, NODES, bedCount, levelsOf, nodeById, researchCost, researchDays, type ResearchNode } from '../core/world/base';
import { canHire, canTrain } from '../core/world/barracks';
import { canResearch, needsMet } from '../core/world/research';
import { maxHpOf, netIncomePerDay, researchOff, wagesPerDay, type PoolSoldier, type World } from '../core/world/world';
import type { Art } from '../art/planetimages';
import { VIEW } from '../render/layout';
import { drawShadedBackdrop, type TitleArtId } from './titleart';
import { UI, drawButton, drawFrame, type Rect } from '../ui/frame';
import { clipText, drawText } from '../ui/text';

export type PanelId = 'lab' | 'stock' | 'market' | 'build' | 'barracks' | 'training' | 'hospital' | 'wait';

export interface PanelRow {
  label: string;
  detail: string;
  enabled: boolean;
}

/** Rows shown at once; longer lists (the 22 research nodes) are paged. */
export const PANEL_PAGE = 11;

export const PANEL = {
  rows: Array.from({ length: PANEL_PAGE }, (_, i): Rect => ({ x: 18, y: 34 + i * 23, w: 444, h: 21 })),
  prev: { x: 18, y: 292, w: 70, h: 20 },
  next: { x: 96, y: 292, w: 70, h: 20 },
  act: { x: 18, y: 340, w: 200, h: 28 },
  /** The stock view shares the action button's width with STUDY. */
  actNarrow: { x: 18, y: 340, w: 98, h: 28 },
  alt: { x: 120, y: 340, w: 98, h: 28 },
  back: { x: 262, y: 340, w: 200, h: 28 },
  /** The INFO button in the header: it explains the building. */
  info: { x: 326, y: 5, w: 70, h: 20 },
  /** The armory's two views, in the header. */
  tabs: { stock: { x: 90, y: 5, w: 70, h: 20 }, market: { x: 166, y: 5, w: 70, h: 20 }, build: { x: 242, y: 5, w: 70, h: 20 } },
} as const;

const TABS = [['stock', 'STOCK'], ['market', 'BUY'], ['build', 'BUILD']] as const;

export const isArmory = (id: PanelId): boolean => TABS.some(([view]) => view === id);

export type PanelHit = { kind: 'row'; index: number } | { kind: 'name'; index: number } | { kind: 'info' } | { kind: 'act' } | { kind: 'alt' } | { kind: 'back' } | { kind: 'prev' } | { kind: 'next' } | { kind: 'tab'; view: PanelId };

/** The painting behind each building's screen: the armory tabs share the armory tent, wait plays over the night camp. */
export const PANEL_BACKDROP: Record<PanelId, TitleArtId> = {
  lab: 'base_lab', stock: 'equipment_backdrop', market: 'equipment_backdrop', build: 'equipment_backdrop',
  barracks: 'base_barracks', training: 'base_training', hospital: 'base_hospital', wait: 'story_camp',
};

const TITLE: Record<PanelId, string> = {
  lab: 'LAB: RESEARCH', stock: 'ARMORY', market: 'ARMORY', build: 'ARMORY', barracks: 'BARRACKS', training: 'TRAINING', hospital: 'FIELD HOSPITAL', wait: 'WAIT',
};

/** An item's name: what the armory rows and notices call it. */
export function keyName(key: StashKey): string {
  const item = itemOfKey(key);
  if (!item) return 'Spare clip';
  const title = itemCard(item, null).title;
  return title.charAt(0) + title.slice(1).toLowerCase();
}

const soldierLabel = (s: World['soldiers'][number]): string =>
  `${s.name.toUpperCase()} ${rankShort(rankFor(s.kills + s.trained).name).toUpperCase()}`;

const hospitalNext = (w: World): ResearchNode | undefined => nodeById(`hospital${levelsOf(w.research.done).hospital + 1}`);

/** The hospital's facility rows, above its list of the wounded. */
const HOSPITAL_HEAD = 3;

const wounded = (w: World): PoolSoldier[] => w.soldiers.filter((s) => s.status === 'wounded');

/** The soldier a panel row shows (its absolute row index), or undefined on every other row. */
export function panelSoldier(id: PanelId, w: World, index: number): PoolSoldier | undefined {
  if (id === 'barracks' || id === 'training') return w.soldiers[index];
  if (id === 'hospital') return wounded(w)[index - HOSPITAL_HEAD];
  return undefined;
}

export function panelRows(id: PanelId, w: World): PanelRow[] {
  const done = w.research.done;
  switch (id) {
    case 'lab':
      return NODES.map((n) => {
        const { studied } = w.research;
        let detail: string;
        if (done.includes(n.id)) detail = 'DONE';
        else if (w.research.active?.node === n.id) detail = `IN PROGRESS ${w.research.active.daysLeft}D`;
        else {
          const missing = needsMet(w, n) ? undefined : n.needs.find((d) => !done.includes(d));
          detail = missing
            ? `NEEDS ${nodeById(missing)!.name.toUpperCase()}`
            : `${researchCost(n, studied, researchOff(w))} CR  ${researchDays(n, done, studied)}D`;
        }
        if (studied.includes(n.id) && !done.includes(n.id)) detail += '  STUDIED';
        return { label: n.name.toUpperCase(), detail, enabled: canResearch(w, n.id) };
      });
    case 'stock':
      return ARMORY_KEYS.map((key) => ({
        label: keyName(key).toUpperCase(),
        detail: `HAVE ${w.stash[key]}  SELL ${salePrice(key)}`,
        enabled: canSell(w, key),
      }));
    case 'market':
      return ARMORY_KEYS.map((key) => ({
        label: keyName(key).toUpperCase(),
        detail: `PRICE ${marketPrice(w, key)}  HAVE ${w.stash[key]}`,
        enabled: canBuy(w, key),
      }));
    case 'build':
      return BUILD_KEYS.map((key) => {
        const job = w.production;
        let detail = `COST ${buildPrice(key)}  ${BUILD_DAYS[key]}D`;
        if (job?.item === key) detail = `BUILDING ${job.daysLeft}D`;
        else if (!isResearched(w, key)) detail = 'NEEDS RESEARCH';
        return { label: keyName(key).toUpperCase(), detail, enabled: canBuild(w, key) };
      });
    case 'barracks':
      return w.soldiers.map((s) => ({
        label: soldierLabel(s),
        detail: `${s.status.toUpperCase()}${s.status === 'ready' ? '' : ` ${s.daysLeft}D`}  K${s.kills}`,
        enabled: true,
      }));
    case 'training':
      return w.soldiers.map((s) => {
        const level = levelsOf(done).training;
        let detail = 'AT RANK CAP';
        if (level === 0) detail = 'NO FACILITY';
        else if (s.status === 'training') detail = `TRAINING ${s.daysLeft}D`;
        else if (s.status === 'wounded') detail = `WOUNDED ${s.daysLeft}D`;
        else if (canTrain(w, s.name)) detail = 'CAN TRAIN';
        else if (w.soldiers.filter((x) => x.status === 'training').length >= level) detail = 'FULL';
        return { label: soldierLabel(s), detail, enabled: canTrain(w, s.name) };
      });
    case 'hospital': {
      const level = levelsOf(done).hospital;
      const next = hospitalNext(w);
      return [
        { label: 'FIELD HOSPITAL', detail: `LEVEL ${level} OF 2`, enabled: true },
        { label: 'SECOND CHANCE', detail: `${Math.round(BASE_RULES.hospitalChance[level] * 100)}%`, enabled: true },
        {
          label: 'NEXT UPGRADE',
          detail: next ? `${next.name.toUpperCase()} ${next.cost} CR ${researchDays(next, done)}D` : 'FULLY BUILT',
          enabled: next ? canResearch(w, next.id) : false,
        },
        ...wounded(w).map((s) => ({ label: soldierLabel(s), detail: s.hp === undefined ? `WOUNDED ${s.daysLeft}D` : `HP ${s.hp}/${maxHpOf(s)}  ${s.daysLeft}D`, enabled: true })),
      ];
    }
    case 'wait':
      return BASE_RULES.waitOptions.map((d) => ({
        label: d === 1 ? 'WAIT 1 DAY' : `WAIT ${d} DAYS`,
        detail: w.assault ? 'ATTACK PENDING' : `INCOME +${netIncomePerDay(w) * d}`,
        enabled: w.status === 'active' && !w.assault,
      }));
  }
}

/** The action button's label for the selected row, or null when nothing can be done. */
export function panelAction(id: PanelId, w: World, selected: number | null): string | null {
  const rows = panelRows(id, w);
  const row = selected !== null ? rows[selected] : undefined;
  switch (id) {
    case 'lab': return row?.enabled ? 'START' : null;
    case 'stock': return row?.enabled ? 'SELL' : null;
    case 'market': return row?.enabled ? 'BUY' : null;
    case 'build': return row?.enabled ? 'BUILD' : null;
    case 'barracks': return canHire(w) ? 'HIRE' : null;
    case 'training': return row?.enabled ? 'TRAIN' : null;
    case 'hospital': {
      // START is the facility upgrade: with a wounded soldier selected it would read as treating them
      if (selected !== null && panelSoldier(id, w, selected)) return null;
      const next = hospitalNext(w);
      return next && canResearch(w, next.id) ? 'START' : null;
    }
    case 'wait': return row?.enabled ? 'WAIT' : null;
  }
}

/** The stock view's second button for the selected item, or null when it cannot be studied. */
export function panelAltAction(id: PanelId, w: World, selected: number | null): 'STUDY' | null {
  const key = selected !== null ? ARMORY_KEYS[selected] : undefined;
  return id === 'stock' && key && canStudy(w, key) ? 'STUDY' : null;
}

const actButton = (id: PanelId): Rect => (id === 'stock' ? PANEL.actNarrow : PANEL.act);

const inside = (b: Rect, px: number, py: number, slop: number): boolean =>
  px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop;

const pages = (count: number): number => Math.max(1, Math.ceil(count / PANEL_PAGE));

/** The item an armory or Lab row shows (its absolute row index), the research node for a Lab upgrade row, or null for the spare clip, past the last row and on every other panel. */
export function panelItem(id: PanelId, index: number): ItemRef | null {
  if (isArmory(id)) {
    const key = (id === 'build' ? BUILD_KEYS : ARMORY_KEYS)[index];
    return key ? itemOfKey(key) : null;
  }
  if (id === 'lab') {
    const node = NODES[index];
    return node ? (itemOfNode(node.id) ?? { kind: 'node', id: node.id }) : null;
  }
  return null;
}

/** What a menu-space point is on: a row of the current page, a button, or the pager. The slop widens the buttons. */
export function panelHit(id: PanelId, px: number, py: number, w: World, page: number, slop = 0): PanelHit | null {
  const count = panelRows(id, w).length;
  for (let i = 0; i < PANEL_PAGE; i++) {
    if (inside(PANEL.rows[i], px, py, 0)) {
      const index = page * PANEL_PAGE + i;
      if (index >= count) return null;
      // on a soldier row the name opens the soldier's card, on the armory and Lab gear rows the item's card; the rest of the row selects as always
      const inName = px < PANEL.rows[i].x + NAME_W;
      return inName && (panelSoldier(id, w, index) || panelItem(id, index)) ? { kind: 'name', index } : { kind: 'row', index };
    }
  }
  if (isArmory(id)) for (const [view] of TABS) if (inside(PANEL.tabs[view], px, py, slop)) return { kind: 'tab', view };
  if (inside(PANEL.info, px, py, slop)) return { kind: 'info' };
  // the stock view's two buttons are 4 apart: a wider slop would let one take a touch meant for the other
  const pairSlop = id === 'stock' ? Math.min(slop, 2) : slop;
  if (inside(actButton(id), px, py, pairSlop)) return { kind: 'act' };
  if (id === 'stock' && inside(PANEL.alt, px, py, pairSlop)) return { kind: 'alt' };
  if (inside(PANEL.back, px, py, slop)) return { kind: 'back' };
  if (page + 1 < pages(count) && inside(PANEL.next, px, py, slop)) return { kind: 'next' };
  if (page > 0 && inside(PANEL.prev, px, py, slop)) return { kind: 'prev' };
  return null;
}

export function drawPanel(
  ctx: CanvasRenderingContext2D, id: PanelId, w: World, selected: number | null, page: number, notice: string,
  art?: Art<TitleArtId>, picture?: (ref: ItemRef) => CanvasImageSource | null,
): void {
  const backdrop = PANEL_BACKDROP[id];
  if (art) {
    drawShadedBackdrop(ctx, art, backdrop);
  } else {
    ctx.fillStyle = UI.black;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawText(ctx, TITLE[id], 18, 12, UI.accent, 'left');
  drawText(ctx, `${w.credits} CR`, 462, 12, UI.text, 'right');
  const rows = panelRows(id, w);
  const done = w.research.done;
  for (let i = 0; i < PANEL_PAGE; i++) {
    const index = page * PANEL_PAGE + i;
    const row = rows[index];
    if (!row) continue;
    const r = PANEL.rows[i];
    drawFrame(ctx, r.x, r.y, r.w, r.h, index === selected ? 'hover' : 'raised');
    const colour = row.enabled ? UI.text : UI.disabledText;
    // a soldier's small face, with the label moved right to make room
    const soldier = panelSoldier(id, w, index);
    const face = soldier ? faceImage(soldier.name, true, undefined, soldier.status === 'wounded') : null;
    if (face) ctx.drawImage(face, r.x + 3, r.y + 2, 16, 16);
    // an item's small picture the same way, 3:2 like its card painting
    const item = face || !picture ? null : panelItem(id, index);
    const pic = item ? picture!(item) : null;
    if (pic) ctx.drawImage(pic, r.x + 3, r.y + 2, 24, 16);
    const indent = face ? 26 : pic || (picture && isArmory(id)) ? 32 : 8; // armory names line up even beside a row without a picture
    drawText(ctx, clipText(row.label, 198 - indent), r.x + indent, r.y + 7, colour, 'left');
    drawText(ctx, clipText(row.detail, 230), r.x + r.w - 8, r.y + 7, row.enabled ? UI.dim : UI.disabledText, 'right');
  }
  if (pages(rows.length) > 1) {
    drawButton(ctx, PANEL.prev, 'PREV', page > 0 ? 'raised' : 'disabled');
    drawButton(ctx, PANEL.next, 'NEXT', page + 1 < pages(rows.length) ? 'raised' : 'disabled');
    drawText(ctx, `PAGE ${page + 1} OF ${pages(rows.length)}`, 180, 298, UI.hint, 'left');
  }
  let info = '';
  if (id === 'barracks') {
    info = `BEDS ${w.soldiers.length}/${bedCount(w.research.done)}   HIRE ${BASE_RULES.hireCost} CR`;
    if (wagesPerDay(w) > 0) info += `   WAGES ${wagesPerDay(w)}/DAY`;
  }
  else if (id === 'lab' && w.research.active) info = `RESEARCHING ${nodeById(w.research.active.node)!.name.toUpperCase()} ${w.research.active.daysLeft}D`;
  else if (id === 'training') info = `FACILITY LEVEL ${levelsOf(w.research.done).training}`;
  else if (isArmory(id)) {
    info = `SPACE ${spaceTaken(w)}/${armorySpace(done)}`;
    const off = Math.round(alliedDiscount(w) * 100);
    if (id === 'market' && off > 0) info += `   PRICES -${off}%`;
    const job = w.production;
    if (job) info += `   BUILDING ${keyName(job.item).toUpperCase()} ${job.daysLeft}D`;
  }
  if (info) drawText(ctx, clipText(info, 440), 18, 318, UI.dim, 'left');
  if (notice) drawText(ctx, clipText(notice.toUpperCase(), 440), 18, 328, UI.accent, 'left');
  const label = panelAction(id, w, selected);
  drawButton(ctx, actButton(id), label ?? 'NO ACTION', label ? 'raised' : 'disabled');
  if (id === 'stock') drawButton(ctx, PANEL.alt, 'STUDY', panelAltAction(id, w, selected) ? 'raised' : 'disabled');
  drawButton(ctx, PANEL.back, 'BACK', 'raised');
  drawButton(ctx, PANEL.info, 'INFO', 'raised');
  if (isArmory(id)) for (const [view, name] of TABS) drawButton(ctx, PANEL.tabs[view], name, view === id ? 'pressed' : 'raised');
}
