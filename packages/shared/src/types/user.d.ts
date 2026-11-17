import { z } from 'zod';
import { Faction } from './cards';
export interface User {
    id: string;
    username: string;
    email: string;
    passwordHash?: string;
    level: number;
    exp: number;
    rating: number;
    faction: Faction;
    createdAt: Date;
    lastLogin: Date;
    isActive: boolean;
}
export interface UserStats {
    userId: string;
    wins: number;
    losses: number;
    totalBattles: number;
    winRate: number;
    currentStreak: number;
    bestStreak: number;
}
export declare const RegisterSchema: z.ZodObject<{
    username: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    faction: z.ZodNativeEnum<typeof Faction>;
}, "strip", z.ZodTypeAny, {
    faction: Faction;
    username: string;
    email: string;
    password: string;
}, {
    faction: Faction;
    username: string;
    email: string;
    password: string;
}>;
export declare const LoginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export interface AuthToken {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}
export interface UserProfile {
    id: string;
    username: string;
    level: number;
    rating: number;
    faction: Faction;
    stats: UserStats;
    createdAt: Date;
}
