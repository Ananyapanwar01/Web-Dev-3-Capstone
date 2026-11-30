const { Announcement, Course, Section, TeachingAssignment } = require('../models');
const { ROLES, TARGET_TYPES } = require('../constants');
const ApiError = require('../utils/ApiError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { isFacultyAssigned, getVisibleCourseIds, getVisibleSectionIds } = require('./accessService');
const { appEvents, EVENTS } = require('../events/eventEmitter');

// Which announcements may this user read?
//   admin   -> all
//   faculty -> university + their courses/sections + their own
//   student -> university + their enrolled courses + their sections
async function visibilityFilter(user, profile) {
  if (user.role === ROLES.ADMIN) return {};
  const [courseIds, sectionIds] = await Promise.all([getVisibleCourseIds(user, profile), getVisibleSectionIds(user, profile)]);
  const rules = [
    { targetType: TARGET_TYPES.UNIVERSITY },
    { targetType: TARGET_TYPES.COURSE, courseId: { $in: courseIds } },
    { targetType: TARGET_TYPES.SECTION, sectionId: { $in: sectionIds } },
  ];
  if (user.role === ROLES.FACULTY) rules.push({ createdBy: user._id });
  return { $or: rules };
}

async function create(user, profile, body) {
  const { title, content, targetType, courseId, sectionId } = body;

  if (targetType === TARGET_TYPES.UNIVERSITY && user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only administrators can publish university-wide announcements');
  }
  if (targetType === TARGET_TYPES.COURSE) {
    if (!(await Course.exists({ _id: courseId }))) throw ApiError.notFound('Course not found');
    if (user.role === ROLES.FACULTY && !(await isFacultyAssigned(profile._id, courseId))) {
      throw ApiError.forbidden('You can only announce to courses assigned to you');
    }
  }
  if (targetType === TARGET_TYPES.SECTION) {
    if (!(await Section.exists({ _id: sectionId }))) throw ApiError.notFound('Section not found');
    if (user.role === ROLES.FACULTY) {
      if (!(await TeachingAssignment.exists({ facultyId: profile._id, sectionId }))) {
        throw ApiError.forbidden('You can only announce to sections assigned to you');
      }
    }
  }

  const announcement = await Announcement.create({
    title, content, targetType, createdBy: user._id, courseId: courseId || null, sectionId: sectionId || null,
  });

  // Save first, THEN emit. The listener (events/listeners.js) pushes it through Socket.IO.
  appEvents.emit(EVENTS.ANNOUNCEMENT_CREATED, {
    id: announcement.id, title, content, targetType,
    courseId: courseId ? String(courseId) : null, sectionId: sectionId ? String(sectionId) : null,
    createdBy: { id: user.id, name: user.name, role: user.role }, createdAt: announcement.createdAt,
  });
  return announcement;
}

async function list(user, profile, query) {
  const { page, limit, skip } = getPagination(query);
  const filter = { $and: [await visibilityFilter(user, profile), query.targetType ? { targetType: query.targetType } : {}] };
  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .populate('createdBy', 'name role').populate('courseId', 'courseName courseCode').populate('sectionId', 'sectionName sectionCode')
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Announcement.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(page, limit, total) };
}

async function getById(user, profile, id) {
  const announcement = await Announcement.findOne({ $and: [{ _id: id }, await visibilityFilter(user, profile)] })
    .populate('createdBy', 'name role').populate('courseId', 'courseName courseCode').populate('sectionId', 'sectionName sectionCode');
  if (!announcement) throw ApiError.notFound('Announcement not found');
  return announcement;
}

// Admin: any announcement. Faculty: only their own.
async function loadEditable(user, id) {
  const announcement = await Announcement.findById(id);
  if (!announcement) throw ApiError.notFound('Announcement not found');
  if (user.role !== ROLES.ADMIN && String(announcement.createdBy) !== String(user._id)) {
    throw ApiError.forbidden('You can only modify your own announcements');
  }
  return announcement;
}

async function update(user, id, patch) {
  const announcement = await loadEditable(user, id);
  Object.assign(announcement, patch);
  return announcement.save();
}

async function remove(user, id) {
  const announcement = await loadEditable(user, id);
  await announcement.deleteOne();
}

module.exports = { create, list, getById, update, remove };
