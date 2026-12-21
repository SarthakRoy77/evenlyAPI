import express from "express";
import {router} from "./routes/authRoutes.js";
import {groupRoutes} from "./routes/groupRoutes.js"
import dotenv from "dotenv";
import cookies from 'cookie-parser';
import {membersRoutes} from "./routes/membersRoutes.js";
import {expenseRoutes} from './routes/expenseRoutes.js';
import { settlementRoutes } from "./routes/settlementRoutes.js";
import cors from 'cors'
import e from "express";

dotenv.config({quiet: true});

const app = express();
app.use(cookies());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:5173",
    credentials: true,
  })
);

app.use('/api/v1', router);
app.use('/api/v1', groupRoutes);
app.use('/api/v1', membersRoutes);
app.use('/api/v1', expenseRoutes);
app.use('/api/v1', settlementRoutes)

export default app;
