import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { getAttendancePrediction, getAttendanceStatus, getSemesterDashboard, getTodaysSchedule } from "../controllers/attendance.controller.js";
const router = Router();

router.route("/stats/:semesterNumber/:courseCode").get(verifyJWT, getAttendanceStatus);
router.route("/dashboard/:semesterNumber").get(verifyJWT, getSemesterDashboard);
// Example URL: GET /api/attendance/predict/1/CS101?target=80
router.get('/predict/:semesterNumber/:courseCode', verifyJWT, getAttendancePrediction);
router.get('/todaySchedule', verifyJWT, getTodaysSchedule)
export default router;