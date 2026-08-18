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
    // if(today < startDate){
    //     return res.status(200).json(
    //     new ApiResponse(200, {
    //         percentage: 0,
    //         liveStats: {
    //             conducted: 0,
    //             present: 0,
    //             absent: 0
    //         },
    //         visualizationData: {
    //             expected: 0,
    //             cancelled: 0,
    //             absent: 0,
    //             extraAdded: 0,
    //             extraAbsent: 0
    //         }
    //     }, "The course has not started yet!.")
    // );
    // }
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


const getSemesterDashboard = asyncHandler(async (req, res) => {
    const { semesterNumber } = req.params;

    const semNum = Number(semesterNumber);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        throw new ApiError(400, "The semester number should be a whole number from 1 to 8.");
    }

    const semester = await Semester.findOne({
        user: req.user?._id,
        semesterNumber: semNum
    });
    
    if (!semester) {
        throw new ApiError(404, 'There is no such semester registered.');
    }

    const courses = await Course.find({ semester: semester._id });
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

    let globalConducted = 0;
    let globalPresent = 0;

    const courseSummaries = await Promise.all(
        courses.map(async (course) => {
            let conducted = 0;
            let present = 0;
            let absent = 0;
            let coursePercentage = 0;

            // BUG FIX: Only calculate conducted classes if the semester has actually started
            if (startDate <= today) {
                const effectiveEnd = today < new Date(semester.endingDate) ? today : new Date(semester.endingDate);

                const {
                    totalExpectedClasses,
                    totalCancelledClasses,
                    totalAbsentClasses,
                    totalAbsentExtraClasses,
                    totalPresentExtraClasses
                } = await calculateActualTotalClasses(startDate, effectiveEnd, exams, holidays, course.schedule, course);

                conducted = 
                    totalExpectedClasses.grandTotal - 
                    totalCancelledClasses.grandTotal + 
                    totalAbsentExtraClasses.grandTotal + 
                    totalPresentExtraClasses.grandTotal;

                present = 
                    conducted - 
                    totalAbsentClasses.grandTotal - 
                    totalAbsentExtraClasses.grandTotal;

                absent = totalAbsentClasses.grandTotal + totalAbsentExtraClasses.grandTotal;

                if (conducted > 0) {
                    coursePercentage = Number(((present / conducted) * 100).toFixed(2));
                }
            }

            globalConducted += conducted;
            globalPresent += present;

            return {
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                percentage: coursePercentage,
                conducted,
                present,
                absent,
                isAtRisk: coursePercentage < 75
            };
        })
    );

    let overallPercentage = 0;
    if (globalConducted > 0) {
        overallPercentage = Number(((globalPresent / globalConducted) * 100).toFixed(2));
    }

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
});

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

    // 1. Setup Today's Date Range (Start & End of Day)
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = dayNames[startOfDay.getDay()]; 

    // 2. Find Active Semester
    const activeSemester = await Semester.findOne({
        user: userId,
        startingDate: { $lte: endOfDay },
        endingDate: { $gte: startOfDay }
    });
    
    if (!activeSemester) {
        return res.status(200).json(new ApiResponse(200, {
            date: startOfDay,
            day: todayName,
            classes: []
        }, "No active semester found for today."));
    }

    // 3. Fetch regular scheduled courses for today
    const todaysCourses = await Course.find({ 
        semester: activeSemester._id,
        user: userId,
        'schedule.day': todayName
    });

    // 4. Fetch ALL logs for today in a single query (solves N+1 problem)
    const todaysLogs = await AttendanceLog.find({
        user: userId,
        date: { $gte: startOfDay, $lte: endOfDay }
    });

    const todaysSchedule = [];
    const processedLogIds = new Set();

    // 5. Process regularly scheduled classes
    for (const course of todaysCourses) {
        const todaysSlots = course.schedule.filter(s => s.day === todayName);

        for (const slot of todaysSlots) {
            const existingLog = todaysLogs.find(
                log => log.course.toString() === course._id.toString() && log.slot === slot.slot
            );

            if (existingLog) {
                processedLogIds.add(existingLog._id.toString());
            }

            todaysSchedule.push({
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                slot: slot.slot,
                status: existingLog ? existingLog.type : "Not Marked", 
                logId: existingLog ? existingLog._id : null
            });
        }
    }

    // 6. Process Extra Classes (logs present today that were NOT in the regular schedule)
    const extraLogs = todaysLogs.filter(
        log => !processedLogIds.has(log._id.toString()) && log.type !== 'Class_Cancelled'
    );

    if (extraLogs.length > 0) {
        // Fetch details for all extra courses in one bulk query
        const extraCourseIds = [...new Set(extraLogs.map(log => log.course))];
        const extraCourses = await Course.find({ _id: { $in: extraCourseIds } });
        const courseMap = new Map(extraCourses.map(c => [c._id.toString(), c]));

        for (const log of extraLogs) {
            const course = courseMap.get(log.course.toString());
            if (course) {
                todaysSchedule.push({
                    courseId: course._id,
                    courseCode: course.courseCode,
                    courseName: course.courseName,
                    slot: log.slot,
                    status: log.type, 
                    logId: log._id,
                    isExtra: true
                });
            }
        }
    }

    return res.status(200).json(
        new ApiResponse(200, {
            date: startOfDay,
            day: todayName,
            classes: todaysSchedule
        }, "Today's schedule fetched successfully.")
    );
});
const getDateSchedule = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const date = req.params.date.replace(/['"]+/g, '');

    // 1. Setup Today's Date Range in UTC (Fixed)
    const startOfDay = new Date(`${date}T00:00:00.000Z`);
    const endOfDay = new Date(`${date}T23:59:59.999Z`);

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    // Use getUTCDay() to match the UTC date string strictly
    const todayName = dayNames[startOfDay.getUTCDay()]; 

    // 2. Find Active Semester
    const activeSemester = await Semester.findOne({
        user: userId,
        startingDate: { $lte: endOfDay },
        endingDate: { $gte: startOfDay }
    });
    
    if (!activeSemester) {
        return res.status(200).json(new ApiResponse(200, {
            date: startOfDay,
            day: todayName,
            classes: []
        }, "No active semester found for today."));
    }

    // 3. Fetch regular scheduled courses for today
    const todaysCourses = await Course.find({ 
        semester: activeSemester._id,
        user: userId,
        'schedule.day': todayName
    });

    // 4. Fetch ALL logs for today in a single query
    const todaysLogs = await AttendanceLog.find({
        user: userId,
        date: { $gte: startOfDay, $lte: endOfDay }
    });

    const todaysSchedule = [];
    const processedLogIds = new Set();

    // 5. Process regularly scheduled classes
    for (const course of todaysCourses) {
        const todaysSlots = course.schedule.filter(s => s.day === todayName);

        for (const slot of todaysSlots) {
            const existingLog = todaysLogs.find(
                log => log.course.toString() === course._id.toString() && log.slot === slot.slot
            );

            if (existingLog) {
                processedLogIds.add(existingLog._id.toString());
            }

            todaysSchedule.push({
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                slot: slot.slot,
                status: existingLog ? existingLog.type : "Not_Marked", 
                logId: existingLog ? existingLog._id : null
            });
        }
    }

    // 6. Process Extra Classes
    const extraLogs = todaysLogs.filter(
        log => !processedLogIds.has(log._id.toString()) && log.type !== 'Class_Cancelled'
    );

    if (extraLogs.length > 0) {
        const extraCourseIds = [...new Set(extraLogs.map(log => log.course))];
        const extraCourses = await Course.find({ _id: { $in: extraCourseIds } });
        const courseMap = new Map(extraCourses.map(c => [c._id.toString(), c]));

        for (const log of extraLogs) {
            const course = courseMap.get(log.course.toString());
            if (course) {
                todaysSchedule.push({
                    courseId: course._id,
                    courseCode: course.courseCode,
                    courseName: course.courseName,
                    slot: log.slot,
                    status: log.type, 
                    logId: log._id,
                    isExtra: true
                });
            }
        }
    }

    return res.status(200).json(
        new ApiResponse(200, {
            date: startOfDay,
            day: todayName,
            classes: todaysSchedule
        }, "The date's schedule fetched successfully.")
    );
});

export {
    getAttendanceStatus,
    getSemesterDashboard,
    getAttendancePrediction,
    getTodaysSchedule,
    getDateSchedule
}