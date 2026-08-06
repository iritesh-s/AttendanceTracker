import mongoose, { Schema, model } from "mongoose";

const courseSchema = Schema({
    courseCode: {
        type: String,
        unique: true,
        required: true
    },
    courseName: {
        type: String,
        required: true
    },
    faculty: {
        type: String,
        required: true
    },
    credits: {
        type: Number,
        required: true
    },
    user:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    semester:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Semester",
    },
    schedule: [{
        day: {
            type: String,
            enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            required: true
        },
        slot: {
            type: String,
            enum: ['I', 'II', 'III' , 'IV' ,'V' ,'VI', 'VII', 'LAB', 'SEMINAR'],
            required: true
        }
    }]
    
},{timestamps: true})

export const Course = model("Course", courseSchema);