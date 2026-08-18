import { Router } from "express";
import { changeCurrentUserPassword, getCurrentUser, googleLogin, loginUser, logoutUser, refreshAccessToken, registerUser} from "../controllers/user.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
const router = Router()

router.route("/register").post(registerUser)
router.route("/login").post(loginUser)
router.route("/google").get(googleLogin)

//secured routes

router.route("/logout").post(verifyJWT , logoutUser)
router.route("/refresh-token").post(refreshAccessToken)
router.route("/change-password").post(verifyJWT , changeCurrentUserPassword)
router.route("/current-user").get(verifyJWT , getCurrentUser)

export default router