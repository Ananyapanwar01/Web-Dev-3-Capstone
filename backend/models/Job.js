const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roleType: { type: String, enum: ['Full-Time', 'Internship'], required: true },
    packageLPA: { type: Number, required: true },
    location: { type: String, default: 'Bengaluru / Hybrid' },
    description: { type: String, required: true },
    requiredSkills: [{ type: String }],
    eligibility: {
      minCgpa: { type: Number, required: true, min: 0, max: 10 },
      maxBacklogs: { type: Number, default: 0 },
      allowedBranches: [{ type: String }],
      graduationYear: { type: Number, default: 2027 },
    },
    deadline: { type: Date, required: true },
    status: {
      type: String,
      enum: ['Pending Approval', 'Active', 'Closed', 'Flagged'],
      default: 'Pending Approval',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Job', jobSchema);
