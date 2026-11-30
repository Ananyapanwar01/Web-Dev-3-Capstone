const { Enrolment, TeachingAssignment } = require('../models');
const { ENROLMENT_STATUS } = require('../constants');

// Active courses of a student, each with the faculty who teach it in the student's section.
async function getStudentCourses(studentId) {
  const enrolments = await Enrolment.find({ studentId, status: ENROLMENT_STATUS.ACTIVE })
    .populate('courseId', 'courseName courseCode description department credits')
    .populate('sectionId', 'sectionName sectionCode')
    .lean();
  if (!enrolments.length) return [];

  const assignments = await TeachingAssignment.find({
    $or: enrolments.map((e) => ({ courseId: e.courseId._id, sectionId: e.sectionId._id })),
  })
    .populate({ path: 'facultyId', select: 'facultyId designation userId', populate: { path: 'userId', select: 'name email' } })
    .lean();

  return enrolments.map((e) => ({
    enrolmentId: e._id,
    enrolledAt: e.enrolledAt,
    course: e.courseId,
    section: e.sectionId,
    faculty: assignments
      .filter((a) => String(a.courseId) === String(e.courseId._id) && String(a.sectionId) === String(e.sectionId._id))
      .map((a) => ({ id: a.facultyId._id, facultyId: a.facultyId.facultyId, designation: a.facultyId.designation, name: a.facultyId.userId?.name, email: a.facultyId.userId?.email })),
  }));
}

module.exports = { getStudentCourses };
