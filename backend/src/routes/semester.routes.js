import { Router } from "express";
import { createSemester, deleteSemester, getAllSemesters, getCurrentSemester, getSemester, updateSemesterCalendar } from "../controllers/semester.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
const router = Router();

router.route("/create").post(verifyJWT, createSemester);
router.route("/delete/:semesterNumber").delete(verifyJWT, deleteSemester, updateSemesterCalendar);
// PUT /api/semesters/1/calendar
router.put('/:semesterNumber/calendar', verifyJWT, updateSemesterCalendar);
router.route('/getAll').get(verifyJWT, getAllSemesters);
router.route('/getCurrentSem').get(verifyJWT, getCurrentSemester);
router.route('/getSem/:date').get(verifyJWT, getSemester);

export default router;