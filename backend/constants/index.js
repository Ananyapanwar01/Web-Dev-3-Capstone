const ROLES = Object.freeze({ ADMIN: 'admin', FACULTY: 'faculty', STUDENT: 'student' });
const ATTENDANCE_STATUS = Object.freeze({ PRESENT: 'present', ABSENT: 'absent' });
const TARGET_TYPES = Object.freeze({ UNIVERSITY: 'university', COURSE: 'course', SECTION: 'section' });
const ENROLMENT_STATUS = Object.freeze({ ACTIVE: 'active', DROPPED: 'dropped' });

module.exports = { ROLES, ATTENDANCE_STATUS, TARGET_TYPES, ENROLMENT_STATUS };
