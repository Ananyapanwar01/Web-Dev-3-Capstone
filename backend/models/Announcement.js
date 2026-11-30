const mongoose = require('mongoose');
const { TARGET_TYPES } = require('../constants');

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: Object.values(TARGET_TYPES), required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
  },
  { timestamps: true }
);

announcementSchema.index({ targetType: 1, courseId: 1, sectionId: 1, createdAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);
