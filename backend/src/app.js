import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  })
);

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

export { app };