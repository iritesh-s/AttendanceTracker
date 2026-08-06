import mongoose, { Schema, model } from "mongoose";

 
const semesterSchema = Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    semesterNumber: { type: Number, required: true }, 
    courses: [{ type: Schema.Types.ObjectId, ref: "Course"}],
    
    // Embedded Calendar

    startingDate: { type: Date, required: true },
    endingDate: { type: Date, required: true },
    holidays: [{
        event: { type: String, enum: ['Festival', 'Sunday', 'Saturday'], required: true },
        name: { type: String, required: true },
        date: { type: Date, required: true }
    }],
    exams: [{
        name: { type: String, required: true },
        startingDate: { type: Date, required: true },
        endingDate: { type: Date, required: true }
    }]

}, { timestamps: true });


export const Semester = model("Semester", semesterSchema);