import mongoose from "mongoose";

const holidayCalendarSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        unique: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    type: {
        type: String,
        enum: ["NATIONAL", "COMPANY", "OPTIONAL"],
        default: "NATIONAL",
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

const HolidayCalendar =
    mongoose.models.HolidayCalendar ||
    mongoose.model("HolidayCalendar", holidayCalendarSchema);

export default HolidayCalendar;


