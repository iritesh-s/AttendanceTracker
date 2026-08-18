import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { User } from "../models/user.model.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { oauth2Client } from "../utils/googleConfig.js";
import axios from 'axios';

const generateAccessAndRefreshTokens = async function (userId) {
  try {
    const user = await User.findById(userId);

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating access and refresh tokens!"
    );
  } 
};

const registerUser = asyncHandler(async (req, res) => {
  //get user details from frontend
  const { fullName, email, username, password } = req.body;
  //console.log(req.body);

  //validation - not empty & valid email
  if (
    [fullName, email, username, password].some((field) => field?.trim() === "") //function of arrays that returns true if any of the element is empty
  ) {
    throw new ApiError(400, "All fields are required!");
  }
  const atPos = email.lastIndexOf("@");
  const dotPos = email.lastIndexOf(".");
  if (
    !(
      atPos > 0 && // @ exists and isn't first
      dotPos > atPos + 1 && // . is at least 2 chars after @
      dotPos < email.length - 1 // . isn't at the very end
    )
  ) {
    throw new ApiError(400, "The email is not valid");
  }

  //check if user already exists: username, email
  const existedUser = await User.findOne({
    //find if the email or username already exists in the database or not ?
    $or: [{ email }, { username }],
  });
  if (existedUser) {
    throw new ApiError(409, "User with this email or username already exists");
  }



  //create user object - create entry in db
  const user = await User.create({
    fullName, 
    email,
    password,
    username: username.toLowerCase(),
  });

  //get the tokens
  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
    user._id
  );
  //setting the cookies and returning the response
  const options = {
    httpOnly: true,
    secure: true,
  };

  //remove password and refresh token field from response
  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken" //here we write the fields that we dont need
  );

  // ?console.log(createdUser)
  //check for user creation
  if (!createdUser) {
    throw new ApiError(500, "Something went wrong while registering the user");
  }

  //return response
  return res
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .status(201)
    .json(new ApiResponse(200, {
          user: createdUser,
          accessToken,
          refreshToken,
        }, "User registered successfully!"));
});

const loginUser = asyncHandler(async (req, res) => {
  //get the data from the user
  const { identifier, password } = req.body;

  //validate the data - not empty
  if (!identifier) {
    throw new ApiError(400, "Enter either email or username to login!");
  }
  const username = identifier;
  const email = identifier;
  //find the user based on either the username or email
  const user = await User.findOne({
    $or: [{ username }, { email }],
  });
  if (!user) {
    throw new ApiError(404, "No such user exists!");
  }

  //check if the password enterd is valid or not (remember we defined a method in userSchema for this?)
  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid password!");
  }

  //get the tokens
  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
    user._id
  );
  //data of the loggedInUser
  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  //setting the cookies and returning the response
  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: loggedInUser,
          accessToken,
          refreshToken,
        },
        "User logged in successfully!"
      )
    );
});

const logoutUser = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        refreshToken: undefined,
      },
    },
    {
      new: true,
    }
  );

  const options = {
    httpOnly: true,
    secure: true,
  };
  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged out successfully!"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  try {
    const incommingRefreshToken =
      req.cookies.refreshtoken || req.body.refreshToken;

    console.log('refreshToken: ', incommingRefreshToken)
    if (!incommingRefreshToken) {
      throw new ApiError(401, "Unauthorized request");
    }

    const decodedToken = jwt.verify(
      incommingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );

    const user = await User.findById(decodedToken?._id);
    if (!user) {
      throw new ApiError(401, "Invalid Refresh Token");
    }

    if (incommingRefreshToken !== user?.refreshToken) {
      throw new ApiError(401, "Refresh token is expired or used");
    }

    const options = {
      httpOnly: true,
      secure: true,
    };

    const { accessToken, newrefreshToken } =
      await generateAccessAndRefreshTokens(user._id);

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", newrefreshToken, options)
      .json(
        new ApiResponse(
          200,
          {
            accessToken,
            newrefreshToken,
          },
          "Access token refreshed successfully!"
        )
      );
  } catch (error) {
    throw new ApiError(401, "Unauthorized request");
  }
});


const changeCurrentUserPassword = asyncHandler(async (req, res) => {
  //we know that the user is already logged in so we can use the middleware verifyJWT that we used in logout to get the data to find the current user
  const { oldPassword, newPassword } = req.body;
  if ([newPassword, oldPassword].some((field) => field?.trim() === "")) {
    throw new ApiError(400, "All fields are required!");
  }

  const user = await User.findOne(req.user?._id);

  const isPasswordValid = await user.isPasswordCorrect(oldPassword);

  if (!isPasswordValid) {
    throw new ApiError(400, "Invalid Old Password!");
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully!"));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current User fetched!"));
});

const googleLogin = asyncHandler(async (req,res) => {
  const {code} = req.query;
  const googleResponse = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(googleResponse.tokens);

  const userRes = await axios.get(
    `https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${googleResponse.tokens.access_token}`
  );

  const {email, name} = userRes.data;

  let user = await User.findOne({email});

  if(!user){
    user = await User.create({
      fullName: name,email
    })
  }
  //get the tokens
  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
    user._id
  );
  //setting the cookies and returning the response
  const options = {
    httpOnly: true,

    secure: process.env.NODE_ENV === "production", 
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  };

  //remove password and refresh token field from response
  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken" //here we write the fields that we dont need
  );

  return res
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .status(201)
    .json(new ApiResponse(200, {
          user: createdUser,
          accessToken,
          refreshToken,
        }, "User registered successfully!"));

})
export {
  refreshAccessToken,
  registerUser,
  getCurrentUser,
  loginUser,
  logoutUser,
  changeCurrentUserPassword,
  googleLogin
}