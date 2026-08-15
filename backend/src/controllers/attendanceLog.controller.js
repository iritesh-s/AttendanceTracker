import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import mongoose from 'mongoose';
import { Course } from "../models/course.model.js"; 
import { Semester } from "../models/semester.model.js";
import { AttendanceLog } from "../models/attendanceLog.model.js";


const createLog = asyncHandler(async (req,res) => {
    const {courseCode, date, slot, type, semesterNumber} = req.body;

    if (!courseCode || !semesterNumber || !date || !slot) {
        throw new ApiError(400, "All fields are required!");
    }

    if ([courseCode, slot,type].some((field) => field?.trim() === "")) {
        throw new ApiError(400, "Any cannot be empty.");
    }
    
    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8){
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.")
    }

    let Timestamp = Date.parse(date);
    
        // Correct logic: If EITHER is NaN, throw an error
    if (isNaN(Timestamp)) {
            throw new ApiError(400, "Invalid date format provided.");
    }
    
        // Declared in the main scope so they can be used below
    const DateObject = new Date(Timestamp);



    const validSlots = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'LAB', 'SEMINAR'];
    if (!validSlots.includes(slot)) {
        throw new ApiError(400, `Invalid slot provided: ${slot}.`);
    }
    const validType = [
            'Class_Cancelled',       // Regular class cancelled (future or past)
            'Student_Absent',        // Regular class missed (past only)
            'Extra_Class_Added',     // Extra class exists (auto-assumes attendance once date passes)
            'Extra_Class_Absent'     // Extra class exists, but student missed it (past only)
        ];
    if (!validType.includes(type)) {
        throw new ApiError(400, `Invalid type provided: ${type}.`);
    }
    
    // 5. Temporal Validation (Prevent future absences)
    const today = new Date();
    // Reset time to midnight for accurate day-to-day comparison
    today.setHours(0, 0, 0, 0); 
    const logDate = new Date(DateObject);
    logDate.setHours(0, 0, 0, 0);

    if (logDate > today && (type === 'Student_Absent' || type === 'Extra_Class_Absent')) {
        throw new ApiError(400, "You cannot mark an absence for a future date.");
    }

    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum 
    });

    if(!semester){
        throw new ApiError(404, "Semester not found or you do not have permission to modify it.");
    }
    const course = await Course.findOne({
        user: req.user?._id,
        courseCode: courseCode,
        semester: semester._id
    });
    if(!course){
        throw new ApiError(404, "Course not found or you do not have permission to modify it.");
    }

    let existingLog = await AttendanceLog.findOne({ 
        course: course._id,
        user: req.user?._id,
        date: DateObject,
        slot: slot 
    });

    if (existingLog) {

        existingLog.type = type;
        existingLog = await existingLog.save();

        return res
        .status(201)
        .json(new ApiResponse(200, existingLog, "The attendance for this particular slot was already marked and is now modified."));
    }

    const attendanceLog = await AttendanceLog.create({
        course: course._id,
        user: req.user?._id,
        date: DateObject,
        slot: slot,
        type:type

    })

    //return response
    return res
        .status(201)
        .json(new ApiResponse(200, attendanceLog, "Attendance marked successfully!"));
})

const deleteLog = asyncHandler(async (req, res) => {
    const { logId } = req.params;
    const userId = req.user._id;

    // 1. Validate the log exists and belongs to the user
    const log = await AttendanceLog.findOne({ 
        _id: logId, 
        user: userId 
    });

    if (!log) {
        throw new ApiError(404, "Attendance log not found or you do not have permission to delete it.");
    }

    // 2. Delete the log
    const deletedLog = await AttendanceLog.deleteOne({ _id: logId });

    if (!deletedLog.acknowledged) {
        throw new ApiError(500, "Something went wrong while removing the log.");
    }

    return res.status(200).json(
        new ApiResponse(200, {}, "Log removed successfully. The status for this class is now Present.")
    );
});
export{
    createLog,
    deleteLog
}