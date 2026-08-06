import mongoose, { Schema, model } from "mongoose";

const attendanceLogSchema = Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    date: { type: Date, required: true },
    slot: { type: String, enum: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'LAB', 'SEMINAR'], required: true },
    type: { 
        type: String, 
        enum: [
            'Class_Cancelled',       // Regular class cancelled (future or past)
            'Student_Absent',        // Regular class missed (past only)
            'Extra_Class_Added',     // Extra class exists (auto-assumes attendance once date passes)
            'Extra_Class_Absent'     // Extra class exists, but student missed it (past only)
        ], 
        required: true 
    }

},{timestamps: true})

export const AttendanceLog = model("AttendanceLog", attendanceLogSchema);