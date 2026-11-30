const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    studentId: { type: String, required: true, unique: true, trim: true, uppercase: true }, // human code e.g. S2024001
    phone: { type: String, trim: true, match: [/^[0-9+\-\s]{7,15}$/, 'Invalid phone number'] },
    department: { type: String, required: true, trim: true },
    academicYear: { type: Number, required: true, min: 1, max: 8 },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
  },
  { timestamps: true }
);

studentSchema.index({ department: 1, sectionId: 1 }); // filter students by department + section

module.exports = mongoose.model('Student', studentSchema);
