import { calculateActualTotalClasses } from "./classesCounter.js";

export async function calculateBunkOrTarget(targetPercentage = 75, semester, course) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    const semStart = new Date(semester.startingDate);
    semStart.setHours(0, 0, 0, 0);

    const semEnd = new Date(semester.endingDate);
    semEnd.setHours(0, 0, 0, 0);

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

    let conducted = 0;
    let present = 0;
    let absent = 0;

    // 1. Calculate Past/Current Conducted Classes (Only if semester started)
    if (semStart <= today) {
        const effectiveEnd = today < semEnd ? today : semEnd;
        const pastSummary = await calculateActualTotalClasses(semStart, effectiveEnd, exams, holidays, course.schedule, course);

        conducted = 
            pastSummary.totalExpectedClasses.grandTotal - 
            pastSummary.totalCancelledClasses.grandTotal + 
            pastSummary.totalAbsentExtraClasses.grandTotal + 
            pastSummary.totalPresentExtraClasses.grandTotal;

        present = 
            conducted - 
            pastSummary.totalAbsentClasses.grandTotal - 
            pastSummary.totalAbsentExtraClasses.grandTotal;

        absent = pastSummary.totalAbsentClasses.grandTotal + pastSummary.totalAbsentExtraClasses.grandTotal;
    }

    // 2. Calculate Future/Remaining Classes
    let remainingClasses = 0;
    // Future range starts from tomorrow OR semester start date (whichever is later)
    const futureStart = tomorrow > semStart ? tomorrow : semStart;

    if (futureStart <= semEnd) {
        const futureSummary = await calculateActualTotalClasses(futureStart, semEnd, exams, holidays, course.schedule, course);
        remainingClasses = futureSummary.totalExpectedClasses.grandTotal - futureSummary.totalCancelledClasses.grandTotal;
    }

    const targetDecimal = targetPercentage / 100;

    // 3. Edge Case: Semester hasn't started or 0 classes conducted yet
    if (conducted === 0) {
        return {
            status: "NO_DATA",
            message: "No classes conducted yet.",
            content: {
                classesToBunk: Math.floor((1 - targetDecimal) * remainingClasses)
            }
        };
    }

    const currentPercentage = (present / conducted) * 100;

    // 4. Handle 100% Target
    if (targetDecimal === 1) {
        if (currentPercentage === 100) {
            return {
                status: "ON_TARGET",
                message: "Perfect attendance maintained."
            };
        } else {
            return {
                status: "BELOW_TARGET",
                message: "You cannot achieve your goal."
            };
        }
    }

    // 5. Scenario A: Student is AT OR ABOVE target percentage
    if (currentPercentage >= targetPercentage) {
        const safeContinuousMisses = Math.floor(((100 * present) - (targetPercentage * conducted)) / targetPercentage);
        const safeMisses = Math.floor(((100 - targetPercentage) / 100) * (conducted + remainingClasses) - absent);

        return {
            status: "ON_TRACK",
            currentPercentage: Number(currentPercentage.toFixed(2)),
            content: { 
                continousClassesToBunk: Math.max(0, safeContinuousMisses),
                totalBunkClassesRemaining: Math.max(0, safeMisses)
            }
        };
    } 

    // 6. Scenario B: Student is BELOW target percentage
    else {
        const toAttendContinuous = Math.ceil(((targetPercentage * conducted) - (100 * present)) / (100 - targetPercentage));

        if (toAttendContinuous > remainingClasses) {
            return {
                status: "UNACHIEVABLE",
                currentPercentage: Number(currentPercentage.toFixed(2)),
                message: `You need ${toAttendContinuous} classes to hit ${targetPercentage}%, but only ${remainingClasses} are left.`
            };
        }

        const safeMisses = Math.max(0, Math.floor(((100 - targetPercentage) / 100) * (conducted + remainingClasses)) - absent);
        return {
            status: "AT_RISK",
            currentPercentage: Number(currentPercentage.toFixed(2)),
            content: {
                totalBunkClassesRemaining: safeMisses,
                continousClassesToAttend: toAttendContinuous
            }
        };
    }
}