const mongoose = require('mongoose');

// NOTE: which faculty teach a course (and in which section) is stored in TeachingAssignment,
// not here, so the same fact is never saved in two places.
const courseSchema = new mongoose.Schema(
  {
    courseName: { type: String, required: true, trim: true, maxlength: 150 },
    courseCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    department: { type: String, required: true, trim: true },
    credits: { type: Number, min: 1, max: 10, default: 3 },
    academicYear: { type: Number, min: 1, max: 8 },
  },
  { timestamps: true }
);

courseSchema.index({ department: 1 });

module.exports = mongoose.model('Course', courseSchema);
