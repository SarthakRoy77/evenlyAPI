import {z} from 'zod';

export const userSchema = z.object({
    email : z.email("The email should be a valid email address"),
    username: z.string().min(3).max(100, "The username should be a string (between 3 and 100 characters)"),
    name : z.string().min(3).max(100, "The name should be a string (between 3 and 100 characters)"),
    password: z.string().min(6).max(100, "The password should be a string (between 6 and 100 characters)")
});

export const loginSchema = z.object({
    username: z.string().min(3).max(100, "The username should be a string (between 3 and 100 characters)"),
    password: z.string().min(6).max(100, "The password should be a string (between 6 and 100 characters)")
});

export const loginByIdSchema = z.object({
    id: z.coerce.number().int().positive().min(1, "The id should be greater than or equal to 1"),
    password: z.string().min(6).max(100, "The password should be a string (between 6 and 100 characters)")
});