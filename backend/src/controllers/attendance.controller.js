import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import mongoose from 'mongoose';
import { Semester } from "../models/semester.model.js";
import { Course } from "../models/course.model.js";
import { AttendanceLog } from "../models/attendanceLog.model.js";
import { calculateActualTotalClasses, calculateTotalClasses } from "../utils/classesCounter.js";
import { calculateBunkOrTarget } from "../utils/bunkOrTarget.js";


const getAttendanceStatus = asyncHandler(async (req,res) => {
    const {semesterNumber, courseCode} = req.params;
    
    if (!courseCode || !semesterNumber) {
            throw new ApiError(400, "All fields are required!");
        }
    
    if (courseCode.trim() === "") {
            throw new ApiError(400, "Course code cannot be empty.");
        }
        
    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8){
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.")
    }

    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum
    })
    if(!semester){
        throw new ApiError(404, 'There is no such semester registered.')
    }
    

    const course = await Course.findOne({
        user: req.user?._id,
        semester: semester._id,
        courseCode: courseCode.trim().toUpperCase()
    })

    if(!course){
        throw new ApiError(404, 'There is no such course registered for this semester.')
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0); 
    const startDate = semester.startingDate;
    const holidays = semester.holidays.map((holiday) => (holiday.date));

    const exams = [];
    semester.exams.forEach(examPeriod => {
        const days = Math.floor((examPeriod.endingDate - examPeriod.startingDate) / 86400000) + 1;
        for (let i = 0; i < days; i++) {
            exams.push(new Date(new Date(examPeriod.startingDate).setDate(examPeriod.startingDate.getDate() + i)));
        }
    });

    const {
            totalExpectedClasses,
            totalCancelledClasses,
            totalAbsentClasses,
            totalAbsentExtraClasses,
            totalPresentExtraClasses
    } = await calculateActualTotalClasses(startDate, today, exams, holidays, course.schedule, course);
    
    const totalConductedClasses = totalExpectedClasses.grandTotal - totalCancelledClasses.grandTotal + totalAbsentExtraClasses.grandTotal + totalPresentExtraClasses.grandTotal;
    const totalPresent =  totalConductedClasses - totalAbsentClasses.grandTotal - totalAbsentExtraClasses.grandTotal;

    let percentage = 0;
    if (totalConductedClasses > 0) {
        // .toFixed(2) converts it to a string with 2 decimals, Number() wraps it back to an integer/float
        percentage = Number(((totalPresent / totalConductedClasses) * 100).toFixed(2));
    }

    // 4. Return the data to the frontend
    return res.status(200).json(
        new ApiResponse(200, {
            percentage,
            liveStats: {
                conducted: totalConductedClasses,
                present: totalPresent,
                absent: totalAbsentClasses.grandTotal + totalAbsentExtraClasses.grandTotal
            },
            visualizationData: {
                expected: totalExpectedClasses,
                cancelled: totalCancelledClasses,
                absent: totalAbsentClasses,
                extraAdded: totalPresentExtraClasses,
                extraAbsent: totalAbsentExtraClasses
            }
        }, "Attendance status calculated successfully.")
    );
})


const getSemesterDashboard = asyncHandler(async (req,res) => {
    const  {semesterNumber} = req.params;

    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8){
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.")
    }

    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum
    })
    if(!semester){
        throw new ApiError(404, 'There is no such semester registered.')
    }

    const courses = await Course.find({
        semester: semester._id
    })
    if (!courses || courses.length === 0) {
        return res.status(200).json(
            new ApiResponse(200, {
                semesterNumber: semNum,
                overallPercentage: 0,
                totalCourses: 0,
                courses: []
            }, "No courses found for this semester.")
        );
    }

    // Prepare time boundaries & skip dates (same as before)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = new Date(semester.startingDate);
    startDate.setHours(0, 0, 0, 0);

    const holidays = (semester.holidays || []).map(h => h.date);

    const exams = [];
    if (semester.exams && Array.isArray(semester.exams)) {
        semester.exams.forEach(examPeriod => {
            const start = new Date(examPeriod.startingDate);
            const end = new Date(examPeriod.endingDate);
            const daysCount = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
            for (let i = 0; i < daysCount; i++) {
                const examDate = new Date(start);
                examDate.setDate(start.getDate() + i);
                exams.push(examDate);
            }
        });
    }

    // Track semester-wide global totals
    let globalConducted = 0;
    let globalPresent = 0;

    // 4. Run calculation engine for all courses IN PARALLEL
    const courseSummaries = await Promise.all(
        courses.map(async (course) => {
            // Run helper function
            const {
                totalExpectedClasses,
                totalCancelledClasses,
                totalAbsentClasses,
                totalAbsentExtraClasses,
                totalPresentExtraClasses
            } = await calculateActualTotalClasses(startDate, today, exams, holidays, course.schedule, course);

            // Conducted & Present per course
            const conducted = 
                totalExpectedClasses.grandTotal - 
                totalCancelledClasses.grandTotal + 
                totalAbsentExtraClasses.grandTotal + 
                totalPresentExtraClasses.grandTotal;

            const present = 
                conducted - 
                totalAbsentClasses.grandTotal - 
                totalAbsentExtraClasses.grandTotal;

            const absent = totalAbsentClasses.grandTotal + totalAbsentExtraClasses.grandTotal;

            // Compute course percentage
            let coursePercentage = 0;
            if (conducted > 0) {
                coursePercentage = Number(((present / conducted) * 100).toFixed(2));
            }

            // Accumulate global totals for the overall semester percentage
            globalConducted += conducted;
            globalPresent += present;

            // RETURN LIGHTWEIGHT SUMMARY ONLY (No weekwise/classesByDay data)
            return {
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                percentage: coursePercentage,
                conducted,
                present,
                absent,
                isAtRisk: coursePercentage < 75 //!you can place a custom target here: Quick flag for UI warnings
            };
        })
    );

    // 5. Calculate Overall Semester Percentage
    let overallPercentage = 0;
    if (globalConducted > 0) {
        overallPercentage = Number(((globalPresent / globalConducted) * 100).toFixed(2));
    }

    // 6. Return response
    return res.status(200).json(
        new ApiResponse(200, {
            semesterNumber: semNum,
            overallPercentage,
            globalStats: {
                totalConducted: globalConducted,
                totalPresent: globalPresent,
                totalAbsent: globalConducted - globalPresent
            },
            totalCourses: courseSummaries.length,
            courses: courseSummaries
        }, "Semester dashboard fetched successfully.")
    );
})

const getAttendancePrediction = asyncHandler(async (req, res) => {
    const { semesterNumber, courseCode } = req.params;
    
    // 1. Extract target from query, default to 75 if not provided
    const targetQuery = req.query.target ? Number(req.query.target) : 75;

    // Validate the target percentage bounds
    if (isNaN(targetQuery) || targetQuery <= 0 || targetQuery > 100) {
        throw new ApiError(400, "Target percentage must be a valid number between 1 and 100.");
    }

    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        throw new ApiError(400, "Semester number must be an integer between 1 and 8.");
    }

    const cleanCourseCode = courseCode.replace(/['"]/g, '').trim().toUpperCase();

    // 2. Fetch the parent documents
    const semester = await Semester.findOne({
        user: req.user._id,
        semesterNumber: semNum
    });

    if (!semester) {
        throw new ApiError(404, "Semester not found.");
    }

    const course = await Course.findOne({
        user: req.user._id,
        semester: semester._id,
        courseCode: cleanCourseCode
    });

    if (!course) {
        throw new ApiError(404, "Course not found.");
    }

    // 3. Pass the fetched documents to your engine
    const predictionData = await calculateBunkOrTarget(targetQuery, semester, course);

    // 4. Return the standardized API response
    return res.status(200).json(
        new ApiResponse(200, {
            courseCode: course.courseCode,
            targetPercentage: targetQuery,
            prediction: predictionData
        }, "Prediction calculated successfully.")
    );
});

const getTodaysSchedule = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    // 1. Setup Today's Date and Day Name
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = dayNames[today.getDay()]; 

    // 2. TODO: Find the Active Semester
    const activeSemester = await Semester.findOne({
        user: userId,
        startingDate: { $lte: today }, // Changed [ ] to { }
        endingDate: { $gte: today }    // Changed [ ] to { }
    });
    
    if (!activeSemester) {
        return res.status(200).json(new ApiResponse(200, [], "No active semester found for today."));
    }

    // 3. TODO: Find Today's Courses
    // Write a query to find all courses for this active semester 
    // where the 'schedule.day' matches 'todayName'.
    const todaysCourses = await Course.find({ 
        semester: activeSemester._id,
        user: userId,
        'schedule.day': todayName
    });


    if (todaysCourses.length === 0) {
        return res.status(200).json(new ApiResponse(200, [], "No classes scheduled for today."));
    }

    // 4. TODO: Map the classes and attach log status
    // A course might have 2 classes on the same day (e.g., Slot I and LAB).
    // We need to extract each slot, then check if an AttendanceLog exists for it today.
    
    let todaysSchedule = [];

    for (const course of todaysCourses) {
        // Filter the course schedule array to only get today's slots
        const todaysSlots = course.schedule.filter(s => s.day === todayName);

        for (const slot of todaysSlots) {
            
            // TODO: Write a query to find if an AttendanceLog exists for:
            // This course, this user, today's date, and this specific slot.slot
            
               const existingLog = await AttendanceLog.findOne({
                user: userId,
                course: course._id,
                date: today,
                slot:slot.slot
                });
            

            todaysSchedule.push({
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                slot: slot.slot,
                status: existingLog ? existingLog.type : "Present", 
                logId: existingLog ? existingLog._id : null // Useful for the frontend delete button
            });
        }
    }

    return res.status(200).json(
        new ApiResponse(200, {
            date: today,
            day: todayName,
            classes: todaysSchedule
        }, "Today's schedule fetched successfully.")
    );
});

export {
    getAttendanceStatus,
    getSemesterDashboard,
    getAttendancePrediction,
    getTodaysSchedule
}