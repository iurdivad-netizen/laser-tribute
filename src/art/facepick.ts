import type { FaceName, FacePick } from './facemix';
import { RECRUIT_SURNAMES } from '../core/world/names';

const own = (n: FaceName): FacePick => ({ head: n, eyes: n, mouth: n, clothes: n });

/** The faces of the four originals, mixed from the portraits. A Map, so a name such as `constructor` finds nothing here. */
const ORIGINAL_FACES = new Map<string, FacePick>([
  ['Alvarez', { head: 'veteran', eyes: 'veteran', mouth: 'veteran', clothes: 'woman' }],
  ['Brandt', { head: 'man', eyes: 'man', mouth: 'veteran', clothes: 'man' }],
  ['Chen', own('chen')],
  ['Dubois', own('dubois')],
]);

/** The mixed face of an original; nobody else has one. */
export const originalPick = (name: string): FacePick | undefined => ORIGINAL_FACES.get(name);

/** FNV-1a over the UTF-16 units of the name, with the high half folded into the low. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Which of `count` painted faces a hire wears: the same name always gets the same one. */
export function hireFace(name: string, count: number): number {
  // the recruit surnames take the faces in turn, so that none is left unused
  const listed = RECRUIT_SURNAMES.indexOf(name);
  return (listed >= 0 ? listed : hash(name)) % count;
}
