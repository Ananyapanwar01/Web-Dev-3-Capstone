const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    role: {
      type: String,
      enum: ['student', 'recruiter', 'admin'],
      default: 'student',
    },
    // Student profile fields
    rollNumber: { type: String, trim: true },
    branch: { type: String, enum: ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', ''], default: '' },
    cgpa: { type: Number, min: 0, max: 10, default: 0 },
    activeBacklogs: { type: Number, min: 0, default: 0 },
    graduationYear: { type: Number, default: 2027 },
    skills: [{ type: String }],
    resumeUrl: { type: String, default: '' },
    isPlaced: { type: Boolean, default: false },
    // Recruiter profile fields
    companyName: { type: String, trim: true },
    designation: { type: String, trim: true },
    isVerifiedCompany: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
