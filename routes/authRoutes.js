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

        if (!username || !password || !name || !email) {
            return res.status(400).json({ message: "All fields are required." });
        }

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
        if (req.cookies.token) {
            return res.status(400).json({ message: "You are already logged in. Please log out first." });
        }

        const {username, password} = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: "Username and password are required." });
        }

        loginSchema.parse({ username, password });

        const user = await db.orm.public.User.whereUnique({ username }).first();

        if (!user) {
            return res.status(401).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const token = generateToken(user);

        res.cookie('token', token, COOKIE_OPTIONS);
        
        res.status(200).json({ message: `Welcome ${user.name}`});

    } catch (error) {
        return res.status(500).json({ message: `Error in POST /login ${error.message}` });
    }
});

router.post('/login/:id', async (req, res) => {
    try {
        if (req.cookies.token) {
            return res.status(400).json({ message: "You are already logged in. Please log out first." });
        }   
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ message: "User ID is required in the URL parameters." });
        }

        const { password } = req.body;

        if (!password) {
            return res.status(400).json({ message: "Password is required in the request body." });
        }

        const credentials = loginByIdSchema.parse({ id, password });

        const user = await db.orm.public.User.whereUnique({ id: credentials.id }).first();

        if (!user) {
            return res.status(401).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({ message: "Username or password is incorrect. Please check your credentials." });
        }

        const token = generateToken(user);

        res.cookie('token', token, COOKIE_OPTIONS);

        res.status(200).json({ message: `Welcome ${user.name}` });
    } catch (error) {
        return res.status(500).json({ message: `Error in POST /login/:id ${error.message}` });
    }
});

router.delete('/logout', async (req, res) => {

    if (!req.cookies.token) {
        return res.status(400).json({ message: "No token found. You are not logged in." });
    }

    res.clearCookie('token', COOKIE_OPTIONS);
    res.status(200).json({ message: "You have been logged out successfully." });
});

export { router };
