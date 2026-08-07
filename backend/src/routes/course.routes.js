import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { createCourse, getCourses } from "../controllers/course.controller.js";
const router = Router();

router.route("/create").post(verifyJWT, createCourse);
router.route('/getCourses/:semesterId').get(verifyJWT, getCourses)

export default router;