import { z } from 'zod';
import { Faction } from './cards';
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
