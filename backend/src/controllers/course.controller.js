import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import mongoose from 'mongoose';
import { Course } from "../models/course.model.js";
import { Semester } from "../models/semester.model.js";
import { AttendanceLog } from "../models/attendanceLog.model.js";

const createCourse = asyncHandler(async (req,res) => {
    const {courseCode, courseName, faculty, credits, semesterNumber, schedule} = req.body;

    if (!courseCode || !semesterNumber || !faculty || !courseName || !credits) {
        throw new ApiError(400, "All fields are required!");
    }

    if ([courseCode, courseName, faculty].some((field) => field?.trim() === "")) {
        throw new ApiError(400, "Any cannot be empty.");
    }
    
    const semNum = Number(semesterNumber);
    if(!(Number.isInteger(semesterNumber) || semesterNumber > 0 || semesterNumber <= 8)){
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.")
    }
    const creditNum = Number(credits);
    if(!(Number.isInteger(credits) || credits > 0 || credits <= 4)){
        throw new ApiError(400, "The credits should be a whole number from 0 to 4.")
    }

    // 2. Validate the Schedule Array
    if (!schedule || !Array.isArray(schedule) || schedule.length === 0) {
        throw new ApiError(400, "You must provide a valid schedule array with at least one class timing.");
    }

    const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const validSlots = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'LAB', 'SEMINAR'];

    for (const item of schedule) {
        if (!validDays.includes(item.day)) {
            throw new ApiError(400, `Invalid day provided: ${item.day}. Must be a valid weekday.`);
        }
        if (!validSlots.includes(item.slot)) {
            throw new ApiError(400, `Invalid slot provided: ${item.slot}.`);
        }
    }

    // 4. Check for duplicate semester numbers OR overlapping dates
    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum 
    });

    if(!semester){
        throw new ApiError(404, "Semester not found or you do not have permission to modify it.");
    }

    const existingCourse = await Course.findOne({ 
        semester: semester._id, 
        courseCode: courseCode.trim().toUpperCase() 
    });

    if (existingCourse) {
        throw new ApiError(409, `Course ${courseCode} already exists in this semester.`);
    }

    // Map the incoming schedule into an array of MongoDB query conditions
    const scheduleConditions = schedule.map(item => ({
        "schedule.day": item.day,
        "schedule.slot": item.slot
    }));

    // Query the database to see if ANY course in this semester has these slots
    const clashingCourse = await Course.findOne({
        semester: semester._id,
        $or: scheduleConditions
    });

    if (clashingCourse) {
        // Find exactly which slot caused the clash to give a helpful error
        const clashingSlot = clashingCourse.schedule.find(existingSlot => 
            schedule.some(newSlot => newSlot.day === existingSlot.day && newSlot.slot === existingSlot.slot)
        );

        throw new ApiError(
            409, 
            `Schedule clash: ${clashingCourse.courseCode} is already scheduled on ${clashingSlot.day} at slot ${clashingSlot.slot}.`
        );
    }

    const course = await Course.create({
        courseCode: courseCode.trim().toUpperCase(),
        courseName: courseName.trim(),
        credits: creditNum,
        semester: semester._id,
        user: req.user?._id,
        faculty: faculty.trim(),
        schedule: schedule

    })
    const createdCourse = await Course.findById(course._id);

    if(!createdCourse){
        throw new ApiError(500, "Something went wrong while registering the Course in the database.")
    }

    // 6. Push the new Course ID into the Semester's courses array
    semester.courses.push(course._id);
    await semester.save();

    //return response
    return res
        .status(201)
        .json(new ApiResponse(200, createdCourse, "Course added successfully!"));
})

const getCourses = asyncHandler(async (req,res) => {
    const {semesterId} = req.params;
    
    const courses = await Course.find({
        user: req.user._id,
        semester: semesterId
    })

    if(courses.length == 0 ){
            return res.status(200).json(
                new ApiResponse(200, {
    
            },"No courses found. Add a Course!")
            )
        }
    
        return res.status(200).json(
                new ApiResponse(200, {
                    courses
            },"All Courses fetched successfully!")
            )
})
const deleteCourse = asyncHandler( async (req,res) => {

    const {courseId} = req.params;

    const course = await Course.findOne({
        user: req.user._id, 
        _id: courseId
    });
    
    if(!course){
        throw new ApiError(404, `There is no such course registered by you.`);
    }

    await AttendanceLog.deleteMany({
        user: req.user._id,
        course: courseId
    });
    

    const deletionResult = await Course.deleteOne({ _id: course._id });
    
    if (deletionResult.deletedCount === 0) {
        throw new ApiError(500, 'Something went wrong while deleting the course in the database.');
    }

    return res.status(200).json(
        new ApiResponse(200, {}, `Course ${course.courseCode} and all associated data were deleted successfully.`)
    );

});
export{
    createCourse,
    getCourses,
    deleteCourse
}