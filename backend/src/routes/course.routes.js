import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { createCourse, deleteCourse, getCourses } from "../controllers/course.controller.js";
const router = Router();

router.route("/create").post(verifyJWT, createCourse);
router.route('/getCourses/:semesterId').get(verifyJWT, getCourses)
router.route('/delete/:courseId').delete(verifyJWT, deleteCourse)

export default router;