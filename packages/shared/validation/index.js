import { z } from 'zod';
import { ITEM_SLOTS, RUN_SPEEDS } from '../constants/index.js';

const uid = z.string().min(1).max(64);

export const guestLoginSchema = z.object({ name: z.string().trim().min(1).max(20).optional() });
export const teamSchema = z.object({ heroUids: z.array(uid).max(12) });
export const summonSchema = z.object({ count: z.union([z.literal(1), z.literal(10)]) });
export const enhanceHeroSchema = z.object({ targetUid: uid, fodderUid: uid });
export const enhanceItemSchema = z.object({ itemUid: uid });
export const equipSchema = z.object({ heroUid: uid, slot: z.enum(ITEM_SLOTS), itemUid: uid.nullable() });
export const autoEquipSchema = z.object({ heroUids: z.array(uid).min(1).max(12) });
export const startRunSchema = z.object({ startWave: z.number().int().min(1) });
export const runSpeedSchema = z.object({ speed: z.number().refine((n) => RUN_SPEEDS.includes(n)) });
export const autoSchema = z.object({ auto: z.boolean() });
export const buffSchema = z.object({ buffId: z.string().min(1).max(32).nullable(), replace: z.number().int().min(0).max(7).optional() });
export const settingsSchema = z.object({ sound: z.boolean().optional(), graphics: z.enum(['low', 'high']).optional() });
