import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
    try {
    if (!req.cookies.token) {
        return res.status(401).json({ message: "Unauthorized access. Please log in to continue." });
    }

    req["verifiedData"] = jwt.verify(req.cookies.token, process.env.JWT_SECRET_KEY);
    next();
}
catch (error) {
    return res.status(500).json({ message: `Error in Middleware verifyToken ${error.message}`});
}};
