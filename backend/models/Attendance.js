const mongoose = require('mongoose');
const { ATTENDANCE_STATUS } = require('../constants');

// Audit trail: every correction appends an entry here.
const historySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, enum: Object.values(ATTENDANCE_STATUS), required: true },
    newStatus: { type: String, enum: Object.values(ATTENDANCE_STATUS), required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 500 },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty', required: true },
    sessionDate: { type: Date, required: true }, // stored as UTC midnight
    sessionNumber: { type: Number, default: 1, min: 1 }, // allows 2 classes of a course on one day
    status: { type: String, enum: Object.values(ATTENDANCE_STATUS), required: true },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

// One record per student per course per class session.
attendanceSchema.index({ studentId: 1, courseId: 1, sessionDate: 1, sessionNumber: 1 }, { unique: true });
attendanceSchema.index({ courseId: 1, sessionDate: -1 }); // course attendance by date

module.exports = mongoose.model('Attendance', attendanceSchema);
