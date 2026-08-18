import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import mongoose from 'mongoose';
import { Semester } from "../models/semester.model.js";
import { Course } from "../models/course.model.js";
import { AttendanceLog } from "../models/attendanceLog.model.js";

const createSemester = asyncHandler(async (req,res) => {
    const {title, semesterNumber, startingDate, endingDate } = req.body;

    if (!title || !semesterNumber || !startingDate || !endingDate) {
        throw new ApiError(400, "All fields are required!");
    }

    if (title.trim() === "") {
        throw new ApiError(400, "Title cannot be empty.");
    }
    
    const semNum = Number(semesterNumber);
    if(!(Number.isInteger(semesterNumber) || semesterNumber > 0 || semesterNumber <= 8)){
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.")
    }

    //?Checking if the date format is correct or not
    // 1. Convert the string into a timestamp
    let startTimestamp = Date.parse(startingDate);
    let endTimestamp = Date.parse(endingDate);

    // Correct logic: If EITHER is NaN, throw an error
    if (isNaN(startTimestamp) || isNaN(endTimestamp)) {
        throw new ApiError(400, "Invalid date format provided.");
    }

    // Declared in the main scope so they can be used below
    const startDateObject = new Date(startTimestamp);
    const endDateObject = new Date(endTimestamp);

    // Ensure semester doesn't end before it begins
    if (startDateObject >= endDateObject) {
        throw new ApiError(400, "Ending date must be after the starting date.");
    }

    // 4. Check for duplicate semester numbers OR overlapping dates
    const conflictingSemester = await Semester.findOne({
        user: req.user?._id,
        $or: [
            { semesterNumber: semNum }, // Check if number already exists
            {
                // Check if dates overlap
                startingDate: { $lte: endDateObject },
                endingDate: { $gte: startDateObject }
            }
        ]
    });

    if (conflictingSemester) {
        if (conflictingSemester.semesterNumber === semNum) {
            throw new ApiError(409, `You already have a Semester ${semNum} registered.`);
        } else {
            // Formatting the existing dates for a helpful error message
            const existingStart = conflictingSemester.startingDate.toDateString();
            const existingEnd = conflictingSemester.endingDate.toDateString();
            throw new ApiError(
                409, 
                `These dates overlap with an existing semester (${conflictingSemester.title}) which runs from ${existingStart} to ${existingEnd}.`
            );
        }
    }

    const semester = await Semester.create({
        user: req.user?._id,
        title: title,
        semesterNumber: semNum,
        courses: [],
        startingDate: startDateObject,
        endingDate: endDateObject,
        holidays: [],
        exams: []
    })

    const createdSemester = await Semester.findById(semester._id);

    if(!createdSemester){
        throw new ApiError(500, "Something went wrong while registering the Semester in the database.")
    }

    //return response
    return res
        .status(201)
        .json(new ApiResponse(200, createdSemester, "Semester added successfully!"));
})

const deleteSemester = asyncHandler( async (req,res) => {

    const {semesterNumber} = req.params;

    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.");
    }

    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum
    })
    if(!semester){
        throw new ApiError(400, `There is no semester number ${semNum} registered by you.`);
    }

   // 1. Find all courses tied to this semester (fetching ONLY their IDs for performance)
    const courses = await Course.find({
        user: req.user._id,
        semester: semester._id
    }, '_id');

    const courseIds = courses.map((course) => course._id);

    // 2. Delete all attendance logs tied to those course IDs
    if (courseIds.length > 0) {
        await AttendanceLog.deleteMany({
            user: req.user._id,
            course: { $in: courseIds }
        });
    }

    // 3. Delete all the courses
    await Course.deleteMany({
        user: req.user._id,
        semester: semester._id
    });

    // 4. Finally, delete the semester itself
    const deletedSemester = await Semester.deleteOne({ _id: semester._id });
    
    if (deletedSemester.deletedCount === 0) {
        throw new ApiError(500, 'Something went wrong while deleting the semester in the database.');
    }

    return res.status(200).json(
        new ApiResponse(200, {}, `Semester number ${semNum} and all associated data were deleted successfully.`)
    );

})

const updateSemesterCalendar = asyncHandler(async (req, res) => {
    const { semesterNumber } = req.params;
    const {startingDate,endingDate, holidays, exams } = req.body; 
    
    // 1. Validate the semester number
    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        throw new ApiError(400, "Semester number must be an integer between 1 and 8.");
    }
    
    // 2. Find the semester
    const semester = await Semester.findOne({
        user: req.user._id,
        semesterNumber: semNum
    });

    if (!semester) {
        throw new ApiError(404, "Semester not found.");
    }

    let startTimestamp = Date.parse(startingDate);
    let endTimestamp = Date.parse(endingDate);

    // Correct logic: If EITHER is NaN, throw an error
    if (isNaN(startTimestamp) || isNaN(endTimestamp)) {
        throw new ApiError(400, "Invalid date format provided.");
    }

    // Declared in the main scope so they can be used below
    const startDateObject = new Date(startTimestamp);
    const endDateObject = new Date(endTimestamp);

    // Ensure semester doesn't end before it begins
    if (startDateObject >= endDateObject) {
        throw new ApiError(400, "Ending date must be after the starting date.");
    }

    const conflictingSemester = await Semester.findOne({
        user: req.user?._id,
        $or: [
            { semesterNumber: semNum }, // Check if number already exists
            {
                // Check if dates overlap
                startingDate: { $lte: endDateObject },
                endingDate: { $gte: startDateObject }
            }
        ]
    });

    if(conflictingSemester.semesterNumber != semester.semesterNumber){
        throw new ApiError(400, `The new starting date and ending date are conflicting with existing semester number ${conflictingSemester.semesterNumber}`);
    }

    semester.startingDate = startDateObject;
    semester.endingDate = endDateObject;
    // 3. Update arrays if provided in the payload
    // We expect the frontend to send the complete modified array.
    if (holidays && Array.isArray(holidays)) {
        semester.holidays = holidays; 
    }

    if (exams && Array.isArray(exams)) {
        for (const exam of exams) {
            const examStart = Date.parse(exam.startingDate);
            const examEnd = Date.parse(exam.endingDate);

            if (isNaN(examStart) || isNaN(examEnd)) {
                throw new ApiError(400, `Invalid date format for exam: ${exam.name}`);
            }

            if (examStart > examEnd) {
                throw new ApiError(400, `The starting date cannot be after the ending date for exam: ${exam.name}`);
            }
        }
        
        // Assign the exams only after all validations pass
        semester.exams = exams;
    }
    
    // 4. Save the updated document
    await semester.save();

    return res.status(200).json(
        new ApiResponse(200, {
            holidays: semester.holidays,
            exams: semester.exams
        }, "Semester calendar updated successfully.")
    );
});

const getAllSemesters = asyncHandler(async(req,res) => {
    const userId = req.user?._id;

    const semesters = await Semester.find(
        {user: userId}
    )
    if(semesters.length == 0 ){
        return res.status(200).json(
            new ApiResponse(200, {

        },"No semesters found. Create one in Settings first!")
        )
    }

    return res.status(200).json(
            new ApiResponse(200, {
                semesters
        },"All Semesters fetched successfully!")
        )
})

const getCurrentSemester = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const today = new Date();
    today.setHours(0,0,0,0);

    const semester = await Semester.findOne({
        user: userId,
        startingDate: {$lte: today},
        endingDate: {$gte: today}
    })

    if(!semester){
        return res.status(200).json(
           new ApiResponse(200, {semester},
            'There is no semester that is currently active.')
        )
    }

    return res.status(200).json(
        new ApiResponse(200,{semester},
            'Current semester fetched successfully!'
        )
    )
})
const getSemester = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const date = req.params.date.replace(/['"]+/g, '');

    const today = new Date(`${date}T00:00:00.000Z`);

    const semester = await Semester.findOne({
        user: userId,
        startingDate: {$lte: today},
        endingDate: {$gte: today}
    })

    if(!semester){
        return res.status(200).json(
           new ApiResponse(200, {semester},
            'There is no semester that is currently active.')
        )
    }

    return res.status(200).json(
        new ApiResponse(200,{semester},
            'Semester fetched successfully!'
        )
    )
})
export{
        createSemester,
        deleteSemester,
        updateSemesterCalendar,
        getAllSemesters,
        getCurrentSemester,
        getSemester
    }