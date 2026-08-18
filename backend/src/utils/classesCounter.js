import { AttendanceLog } from "../models/attendanceLog.model.js";
function countWeekdaysEfficiently(startDate, endDate, exams, holidays) {
    // 1. Normalize all inputs to midnight to avoid timezone/hour issues
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);

    // FIX 1: Guard clause. If the start date is after the end date, 
    // it means the timeframe is invalid (e.g., semester hasn't started yet).
    // Return 0 for all days to prevent negative math.
    if (start > end) {
        return { Sunday: 0, Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0, Saturday: 0 };
    }

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    // ---------------------------------------------------------
    // STEP 1: Calculate total occurrences mathematically (O(1))
    // ---------------------------------------------------------
    
    // FIX 2: Changed Math.floor to Math.round to prevent DST anomalies 
    // where a day diff of 0.95 (23 hours) gets rounded down to 0 days.
    const totalDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
    
    const fullWeeks = Math.floor(totalDays / 7);
    const remainingDays = totalDays % 7;

    // Initialize counts with full weeks data
    const counts = { Sunday: fullWeeks, Monday: fullWeeks, Tuesday: fullWeeks, Wednesday: fullWeeks, Thursday: fullWeeks, Friday: fullWeeks, Saturday: fullWeeks };

    // Distribute the remaining extra days mathematically
    let currentDayIndex = start.getDay();
    for (let i = 0; i < remainingDays; i++) {
        const dayName = dayNames[(currentDayIndex + i) % 7];
        counts[dayName]++;
    }

    const skipDatesArray = [...exams, ...holidays];
    
    // ---------------------------------------------------------
    // STEP 2: Loop through skip dates and subtract them (O(S))
    // ---------------------------------------------------------
    skipDatesArray.forEach(date => {
        const skipDate = new Date(date);
        skipDate.setHours(0, 0, 0, 0);

        // Double check that the skip date actually falls within the boundaries
        if (skipDate >= start && skipDate <= end) {
            const dayName = dayNames[skipDate.getDay()];
            if (counts[dayName] > 0) {
                counts[dayName]--;
            }
        }
    });

    return counts;
}
// function countWeekdaysEfficiently(startDate, endDate, exams, holidays) {
//     // 1. Normalize all inputs to midnight to avoid timezone/hour issues
//     const start = new Date(startDate);
//     start.setHours(0, 0, 0, 0);
//     const end = new Date(endDate);
//     end.setHours(0, 0, 0, 0);
    
//     const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    
//     // ---------------------------------------------------------
//     // STEP 1: Calculate total occurrences mathematically (O(1))
//     // ---------------------------------------------------------
//     const totalDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
//     const fullWeeks = Math.floor(totalDays / 7);
//     const remainingDays = totalDays % 7;
    
//     // Initialize counts with full weeks data
//     const counts = { Sunday: fullWeeks, Monday: fullWeeks, Tuesday: fullWeeks, Wednesday: fullWeeks, Thursday: fullWeeks, Friday: fullWeeks, Saturday: fullWeeks };
    
//     // Distribute the remaining extra days mathematically
//     let currentDayIndex = start.getDay();
//     for (let i = 0; i < remainingDays; i++) {
//         const dayName = dayNames[(currentDayIndex + i) % 7];
//         counts[dayName]++;
//     }
    
//     const skipDatesArray = [...exams, ...holidays]
//     // ---------------------------------------------------------
//     // STEP 2: Loop through skip dates and subtract them (O(S))
//     // ---------------------------------------------------------
//     skipDatesArray.forEach(date => {
//         const skipDate = new Date(date);
//         skipDate.setHours(0, 0, 0, 0);
        
//         // Double check that the skip date actually falls within the boundaries
//         if (skipDate >= start && skipDate <= end) {
//             const dayName = dayNames[skipDate.getDay()];
//             if (counts[dayName] > 0) {
//                 counts[dayName]--;
//             }
//         }
//     });
    
//     return counts;
// }

function calculateTotalClasses(startDate, endDate, exams, holidays, scheduleArray) {
    // 1. Run the efficient calendar day calculator from before
    const calendarCounts = countWeekdaysEfficiently(startDate, endDate, exams, holidays);

    // 2. Count how many times each day appears in your schedule array (e.g., 2 Mondays, 1 Friday)
    const scheduleFrequencies = {
        Sunday: 0, Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0, Saturday: 0
    };

    scheduleArray.forEach(item => {
        // Ensure the day matches our object keys (e.g., "Monday")
        if (scheduleFrequencies[item.day] !== undefined) {
            scheduleFrequencies[item.day]++;
        }
    });

    // 3. Multiply calendar occurrences by the schedule frequency to get total classes
    const classTotals = {};
    let grandTotalClasses = 0;

    for (const day in calendarCounts) {
        const availableDays = calendarCounts[day];
        const slotsPerDay = scheduleFrequencies[day];
        
        classTotals[day] = availableDays * slotsPerDay;
        grandTotalClasses += classTotals[day];
    }

    return {
        classesByDay: classTotals,       // Breakdown per weekday
        grandTotal: grandTotalClasses    // Sum total of all classes combined
    };
}

// 1. Added 'async' keyword so await works properly
async function calculateActualTotalClasses(startDate, endDate, exams, holidays, scheduleArray, course) {
    const totalExpectedClasses = calculateTotalClasses(startDate, endDate, exams, holidays, scheduleArray);
    
    // 2. Changed to .find() and added a date filter to prevent loading thousands of irrelevant history logs
    const allLogs = await AttendanceLog.find({
        course: course._id,
        date: { $gte: new Date(startDate), $lte: new Date(endDate) } 
    });

    // Helper mapping array to convert 0-6 index numbers into string keys
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    // Helper factory function to easily initialize empty tracker structures cleanly
    const createTracker = () => ({
        classesByDay: { Sunday: 0, Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0, Saturday: 0 },
        grandTotal: 0
    });

    const totalCancelledClasses = createTracker();
    const totalAbsentClasses = createTracker();
    const totalAbsentExtraClasses = createTracker();
    const totalPresentExtraClasses = createTracker();

    // 3. Fixed loop syntax to use 'for...of' for iterating through array items
    for (const item of allLogs) {
        const dayName = dayNames[item.date.getDay()]; // 4. Maps numeric day index to weekday string safely

        if (item.type === 'Student_Absent') {
            totalAbsentClasses.classesByDay[dayName]++; // 5. Fixed object property path syntax
            totalAbsentClasses.grandTotal++;
        } 
        else if (item.type === 'Class_Cancelled') {
            totalCancelledClasses.classesByDay[dayName]++;
            totalCancelledClasses.grandTotal++;
        } 
        else if (item.type === 'Extra_Class_Absent') {
            totalAbsentExtraClasses.classesByDay[dayName]++;
            totalAbsentExtraClasses.grandTotal++;
        } 
        else if (item.type === 'Extra_Class_Added') {
            totalPresentExtraClasses.classesByDay[dayName]++;
            totalPresentExtraClasses.grandTotal++;
        }
    }

    // 6. Return the finalized structured data at the end of the calculation
    return {
        totalExpectedClasses,
        totalCancelledClasses,
        totalAbsentClasses,
        totalAbsentExtraClasses,
        totalPresentExtraClasses
    };
}
export {
    calculateTotalClasses,
    calculateActualTotalClasses
}