// Convenience: require all models from one place.
module.exports = {
  User: require('./User'),
  Student: require('./Student'),
  Faculty: require('./Faculty'),
  Course: require('./Course'),
  Section: require('./Section'),
  TeachingAssignment: require('./TeachingAssignment'),
  Enrolment: require('./Enrolment'),
  Attendance: require('./Attendance'),
  Announcement: require('./Announcement'),
  RefreshToken: require('./RefreshToken'),
};
