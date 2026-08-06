import { calculateActualTotalClasses } from "./classesCounter.js";

// Accepts conducted, present, and target (e.g., targetPercentage = 75)
export async function calculateBunkOrTarget(targetPercentage = 75, semester, course) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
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

    const parts = [{start: semester.startingDate, end:today}, {start: tomorrow, end: semester.endingDate}]
    const summaries = await Promise.all(
        parts.map(async(part) => {

            const {
                            totalExpectedClasses,
                            totalCancelledClasses,
                            totalAbsentClasses,
                            totalAbsentExtraClasses,
                            totalPresentExtraClasses
                        } = await calculateActualTotalClasses(part.start, part.end, exams, holidays, course.schedule, course);
            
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
            
            
                        // RETURN LIGHTWEIGHT SUMMARY ONLY (No weekwise/classesByDay data)
                        return {
                            conducted,
                            present,
                            absent,
                        };
        })
    )
    
    const conducted = summaries[0].conducted
    const present = summaries[0].present
    const absent = summaries[0].absent
    const remainingClasses = summaries[1].conducted

    // 1. Edge Case Check: What if conducted === 0?
    if (conducted === 0) {
        return {
            status: "NO_DATA",
            message: "No classes conducted yet.",
            content:{
                classesToBunk: Math.floor(targetDecimal*remainingClasses),
            }
        };
    }

    const currentPercentage = (present / conducted) * 100;
    const targetDecimal = targetPercentage / 100;

    // 2. Handle Edge Case: What if targetPercentage is 100%?
    if(targetDecimal == 1){
        if(currentPercentage === 100){
            return {
            status: "ON_TARGET",
            message: "Perfect attendance maintained.",
            };
        }else{
            return {
            status: "BELOW_TARGET",
            message: "You cannot achieve your goal.",
            };
        }
    }


    // 3. Scenario A: Student is AT OR ABOVE target percentage
    if (currentPercentage >= targetPercentage) {
        // TODO: Write the formula for safe missable classes using Math.floor()
        const safeContinousMisses = Math.floor(((100*present) - (targetPercentage*conducted))/targetPercentage);
        const safeMisses  = Math.floor(((100-targetPercentage)/100)*(conducted+remainingClasses) - absent);
        // const safeMisses = ...

        return {
            status: "ON_TRACK",
            currentPercentage: Number(currentPercentage.toFixed(2)),
            content: { 
                continousClassesToBunk: safeContinousMisses,
                totalBunkClassesRemaining: safeMisses
            }
        };
    } 

    // 4. Scenario B: Student is BELOW target percentage
    else {
        // TODO: Write the formula for required attended classes using Math.ceil()
        // const requiredAttends = ...
        const toAttendContinous = Math.ceil(((targetPercentage*conducted) - (100*present))/(100-targetPercentage));

        if (toAttendContinous > remainingClasses) {
            return {
                status: "UNACHIEVABLE",
                currentPercentage: Number(currentPercentage.toFixed(2)),
                message: `You need ${toAttendContinous} classes to hit ${targetPercentage}%, but only ${remainingClasses} are left.`
            };
        }

        const safeMisses = Math.max(0, Math.floor(((100 - targetPercentage) / 100) * (conducted + remainingClasses)) - absent);
        return {
            status: "AT_RISK",
            currentPercentage: Number(currentPercentage.toFixed(2)),
            content: {
                totalBunkClassesRemaining: safeMisses,
                continousClassesToAttend: toAttendContinous
            }
        };
    }
}
