import { z } from 'zod';
import { Faction } from './cards';

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash?: string; // Not sent to client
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

export const RegisterSchema = z.object({
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  faction: z.nativeEnum(Faction)
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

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
