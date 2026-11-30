const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    facultyId: { type: String, required: true, unique: true, trim: true, uppercase: true }, // e.g. F001
    phone: { type: String, trim: true, match: [/^[0-9+\-\s]{7,15}$/, 'Invalid phone number'] },
    department: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Faculty', facultySchema);
