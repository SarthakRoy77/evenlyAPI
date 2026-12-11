import express from "express";
import {router} from "./routes/authRoutes.js";
import {groupRoutes} from "./routes/groupRoutes.js"
import dotenv from "dotenv";
import cookies from 'cookie-parser';

dotenv.config({quiet: true});

const app = express();
app.use(cookies());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/v1', router);
app.use('/api/v1', groupRoutes)

app.listen(process.env.PORT, () => {
    console.log(`Visit the server at http://localhost:${process.env.PORT}`);
    console.log(`Server is running on port ${process.env.PORT}`);
});