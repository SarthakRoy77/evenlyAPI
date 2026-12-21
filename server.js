import app from './app.js'

app.listen(process.env.PORT, () => {
    console.log(`Visit the server at http://localhost:${process.env.PORT}`);
    console.log(`Server is running on port ${process.env.PORT}`);
});