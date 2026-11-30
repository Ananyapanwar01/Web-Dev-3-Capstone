const { User, Student, Faculty, Section } = require('../models');
const { ROLES } = require('../constants');
const ApiError = require('../utils/ApiError');
const authService = require('./authService');

// Creates the User and its profile. We do not use a transaction (needs a replica set),
// so if the profile fails we delete the user we just created (manual rollback).
async function createWithProfile(userData, role, ProfileModel, profileData) {
  const user = await User.create({ ...userData, role });
  try {
    const profile = await ProfileModel.create({ ...profileData, userId: user._id });
    return { user, profile };
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }
}

async function assertSectionExists(sectionId) {
  if (sectionId && !(await Section.exists({ _id: sectionId }))) throw ApiError.notFound('Section not found');
}

async function createStudent({ name, email, password, ...profileData }) {
  await assertSectionExists(profileData.sectionId);
  return createWithProfile({ name, email, password }, ROLES.STUDENT, Student, profileData);
}

async function createFaculty({ name, email, password, ...profileData }) {
  return createWithProfile({ name, email, password }, ROLES.FACULTY, Faculty, profileData);
}

const createAdmin = ({ name, email, password }) => User.create({ name, email, password, role: ROLES.ADMIN });

// Updates the user part and the profile part of a student/faculty account.
async function updateAccount(profileDoc, userPatch, profilePatch) {
  if (Object.keys(userPatch).length) {
    const user = await User.findById(profileDoc.userId).select('+password');
    Object.assign(user, userPatch);
    await user.save();
    if (userPatch.isActive === false || userPatch.password) await authService.revokeAll(user._id);
  }
  Object.assign(profileDoc, profilePatch);
  await profileDoc.save();
  return profileDoc;
}

// "Delete" = deactivate. We keep the data so attendance history stays intact.
async function deactivateUser(userId) {
  await User.updateOne({ _id: userId }, { isActive: false });
  await authService.revokeAll(userId);
}

module.exports = { createStudent, createFaculty, createAdmin, updateAccount, deactivateUser, assertSectionExists };
