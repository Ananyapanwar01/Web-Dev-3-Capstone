const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema(
  {
    sectionName: { type: String, required: true, trim: true, maxlength: 100 },
    sectionCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    department: { type: String, required: true, trim: true },
    academicYear: { type: Number, required: true, min: 1, max: 8 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Section', sectionSchema);
