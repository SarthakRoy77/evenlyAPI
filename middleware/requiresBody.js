export const requiresBody = (req, res, next) => {
    try {
        if (!req.body) {
            return res.status(400).json({message: `This route requires a req.body`})
        }

        next()
    } catch (error) {
        return res.status(500).json({message: `Error in middleware requiresBody ${error.message}`})
    }
}

