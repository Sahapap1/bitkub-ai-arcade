import { z } from 'zod';
import { EQUIPMENT_SLOTS, BATTLE_SPEEDS, TEAM_MAX_SLOTS } from '../constants/index.js';

const uid = z.string().min(3).max(40);

export const guestLoginSchema = z.object({ name: z.string().trim().min(1).max(20).optional() });
export const teamSchema = z.object({ heroUids: z.array(uid).min(1).max(TEAM_MAX_SLOTS) });
export const summonSchema = z.object({ count: z.union([z.literal(1), z.literal(10)]) });
export const starUpgradeSchema = z.object({ targetUid: uid, fodderUids: z.array(uid).min(1).max(10) });
export const equipSchema = z.object({ heroUid: uid, slot: z.enum(EQUIPMENT_SLOTS), itemUid: uid.nullable() });
export const lockItemSchema = z.object({ itemUid: uid, locked: z.boolean() });
export const salvageSchema = z.object({ itemUids: z.array(uid).min(1).max(500) });
export const startRunSchema = z.object({ stage: z.number().int().min(1) });
export const runSpeedSchema = z.object({ speed: z.union(BATTLE_SPEEDS.map((s) => z.literal(s))) });
export const settingsSchema = z.object({ sound: z.boolean().optional(), graphics: z.enum(['low', 'high']).optional() });
