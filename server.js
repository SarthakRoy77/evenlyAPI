import express from "express";
import {router} from "./routes/authRoutes.js";
import {groupRoutes} from "./routes/groupRoutes.js"
import dotenv from "dotenv";
import cookies from 'cookie-parser';
import {membersRoutes} from "./routes/membersRoutes.js";
import cors from 'cors'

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
app.use('/api/v1', groupRoutes)
app.use('/api/v1', membersRoutes)

app.listen(process.env.PORT, () => {
    console.log(`Visit the server at http://localhost:${process.env.PORT}`);
    console.log(`Server is running on port ${process.env.PORT}`);
});