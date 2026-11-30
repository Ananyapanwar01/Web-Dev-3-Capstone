const mongoose = require('mongoose');
const { ENROLMENT_STATUS } = require('../constants');

const enrolmentSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    enrolledAt: { type: Date, default: Date.now },
    status: { type: String, enum: Object.values(ENROLMENT_STATUS), default: ENROLMENT_STATUS.ACTIVE },
  },
  { timestamps: true }
);

// A student can be enrolled in a course only once (this is what blocks duplicates).
enrolmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });
enrolmentSchema.index({ courseId: 1, status: 1 });

module.exports = mongoose.model('Enrolment', enrolmentSchema);
