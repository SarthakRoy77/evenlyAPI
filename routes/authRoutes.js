import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { db } from "../dist/src/prisma/db.js";
import dotenv from "dotenv";
import { userSchema, loginSchema, loginByIdSchema } from "../middleware/zodSchema/authSchema.js";

dotenv.config({ quiet: true });

const router = express.Router();

const COOKIE_OPTIONS = {
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production' 
        };

function sanitizeUser(user) {
    const { password, ...sanitizedUser } = user;
    return sanitizedUser;
}

function generateToken(user) {
    const payload = {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name
    };
    return jwt.sign(payload, process.env.JWT_SECRET_KEY, { expiresIn: "1h" });
}

router.post("/register", async (req, res) => {
    try {
        const { username, password, name, email } = req.body;

        userSchema.parse({ email, username, name, password });

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await db.orm.public.User.create({
            email,
            username,
            password: hashedPassword,
            name
        });

        res.status(201).json({ message: "User registered successfully", user: sanitizeUser(user) });
    } catch (error) {
        return res.status(500).json({ message: `Error in POST /register ${error.message}` });
    }
});

router.post('/login', async (req, res) => {
    try {
        const {username, password} = req.body;

        loginSchema.parse({ username, password });

        const user = await db.orm.public.User.whereUnique({ username }).first();

        if (!user) {
            return res.status(404).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(404).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const token = generateToken(user);

        if (!token) {
            return res.status(500).json({ message: "Error generating token. Please try again later" });
        }

        res.cookie('token', token, COOKIE_OPTIONS);
        
        res.status(201).json({ message: `Welcome ${user.name}`});

    } catch (error) {
        return res.status(500).json({ message: `Error in POST /login ${error.message}` });
    }
});

router.post('/login/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { password } = req.body;

        const credentials = loginByIdSchema.parse({ id, password });

        const user = await db.orm.public.User.whereUnique({ id: credentials.id }).first();

        if (!user) {
            return res.status(404).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(404).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const token = generateToken(user);

        if (!token) {
            return res.status(500).json({ message: "Error generating token. Please try again later" });
        }

        res.cookie('token', token, COOKIE_OPTIONS);

        res.status(201).json({ message: `Welcome ${user.name}` });
    } catch (error) {
        return res.status(500).json({ message: `Error in POST /login/:id ${error.message}` });
    }
});

export { router };
