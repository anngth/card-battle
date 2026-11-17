import { z } from "zod";
import { Faction } from "./cards";

/**
 * API Response Schemas for runtime validation
 */

// User response (client-safe, no password hash)
export const ClientUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  level: z.number().int().positive(),
  rating: z.number().int(),
  faction: z.nativeEnum(Faction),
});

export type ClientUser = z.infer<typeof ClientUserSchema>;

// Auth response
export const AuthResponseSchema = z.object({
  user: ClientUserSchema,
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number().int().positive(),
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;

// Token refresh response
export const TokenRefreshResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int().positive(),
});

export type TokenRefreshResponse = z.infer<typeof TokenRefreshResponseSchema>;

// Error response
export const ErrorResponseSchema = z.object({
  error: z.string(),
  details: z.unknown().optional(),
});

export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

// User stats response
export const UserStatsResponseSchema = z.object({
  userId: z.string().uuid(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  totalBattles: z.number().int().nonnegative(),
  winRate: z.number().min(0).max(1),
  currentStreak: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
});

export type UserStatsResponse = z.infer<typeof UserStatsResponseSchema>;

// Leaderboard entry
export const LeaderboardEntrySchema = z.object({
  userId: z.string().uuid(),
  username: z.string(),
  faction: z.string(),
  rating: z.number().int(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  totalBattles: z.number().int().nonnegative(),
});

export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

// Leaderboard response
export const LeaderboardResponseSchema = z.array(LeaderboardEntrySchema);

export type LeaderboardResponse = z.infer<typeof LeaderboardResponseSchema>;
