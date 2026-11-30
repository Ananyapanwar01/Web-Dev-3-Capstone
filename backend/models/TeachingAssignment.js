const mongoose = require('mongoose');

// "Faculty X teaches Course Y to Section Z". Single source of truth for faculty permissions.
const teachingAssignmentSchema = new mongoose.Schema(
  {
    facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
  },
  { timestamps: true }
);

teachingAssignmentSchema.index({ facultyId: 1, courseId: 1, sectionId: 1 }, { unique: true });
teachingAssignmentSchema.index({ courseId: 1, sectionId: 1 });

module.exports = mongoose.model('TeachingAssignment', teachingAssignmentSchema);
