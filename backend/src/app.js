import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();

// app.use(
//   cors({
//     origin: process.env.CORS_ORIGIN,
//     credentials: true,
//   })
// );
app.use(cors({
    origin: 'http://localhost:5173', // Your exact Vite frontend URL
    credentials: true // This is the magic line that fixes your error
}));

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({extended:true, limit:"16kb"}))
app.use(express.static("public"))
app.use(cookieParser())


//routes
import userRouter from './routes/user.routes.js'
import semesterRouter from './routes/semester.routes.js'
import courseRouter from './routes/course.routes.js'
import attendanceLogRouter from './routes/attendanceLog.routes.js'
import attendanceRouter from './routes/attendance.routes.js'


//routes declaration
app.use("/attendance/v1/auth" , userRouter)
app.use("/attendance/v1/semester", semesterRouter)
app.use("/attendance/v1/course", courseRouter)
app.use("/attendance/v1/attendanceLog",attendanceLogRouter)
app.use("/attendance/v1/attendanceEngine",attendanceRouter)

app.use((err, req, res, next) => {
    // If it's your custom ApiError class, use its statusCode and message
    const statusCode = err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    
    return res.status(statusCode).json({
        success: false,
        message: message,
        errors: err.errors || []
    });
});

export { app };