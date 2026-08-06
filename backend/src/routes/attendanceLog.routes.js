import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { createLog, deleteLog } from "../controllers/attendanceLog.controller.js";
const router = Router();

router.route("/create").post(verifyJWT, createLog);
router.route("/delete/:logId").delete(verifyJWT, deleteLog);

export default router;