import { z } from 'zod';
import { ITEM_SLOTS, MAP_COUNT, MAX_TEAM_SLOTS } from '../constants/index.js';

const uid = z.string().min(1).max(64);

export const guestLoginSchema = z.object({ name: z.string().trim().min(1).max(20).optional() });
// v5.2: the team may be empty while the player rearranges it (the last squad keeps fighting meanwhile).
export const teamSchema = z.object({ heroUids: z.array(uid).max(MAX_TEAM_SLOTS) });
export const sellHeroSchema = z.object({ heroUid: uid });
export const sellItemSchema = z.object({ itemUid: uid });
export const summonSchema = z.object({ count: z.union([z.literal(1), z.literal(10)]) });
export const enhanceHeroSchema = z.object({ targetUid: uid, fodderUid: uid });
export const enhanceItemSchema = z.object({ itemUid: uid });
export const equipSchema = z.object({ heroUid: uid, slot: z.enum(ITEM_SLOTS), itemUid: uid.nullable() });
export const autoEquipSchema = z.object({ heroUids: z.array(uid).min(1).max(12) });
// Switch map / mode (GDD v5.0 4.1): starts Stage 1 of that map at once.
export const startRunSchema = z.object({ mapIndex: z.number().int().min(0).max(MAP_COUNT - 1), nightmare: z.boolean().optional() });
export const settingsSchema = z.object({ sound: z.boolean().optional(), graphics: z.enum(['low', 'high']).optional() });
