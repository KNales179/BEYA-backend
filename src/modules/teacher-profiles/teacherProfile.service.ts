import { TeacherProfileModel } from "./teacherProfile.model.js";
import type { UpdateTeacherProfileInput } from "./teacherProfile.validation.js";
import { AppError } from "../../shared/errors/AppError.js";

export async function getTeacherProfile(userId: string) {
  const profile = await TeacherProfileModel.findOne({
    userId,
  }).lean();

  if (!profile) {
    throw new AppError(
      "Teacher profile was not found.",
      404,
      "TEACHER_PROFILE_NOT_FOUND",
    );
  }

  return {
    id: profile._id.toString(),
    userId: profile.userId.toString(),
    firstName: profile.firstName,
    middleName: profile.middleName,
    lastName: profile.lastName,
    suffix: profile.suffix,
    employeeNumber: profile.employeeNumber,
    schoolName: profile.schoolName,
    department: profile.department,
    contactNumber: profile.contactNumber,
    profileImage: profile.profileImage,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export async function updateTeacherProfile(
  userId: string,
  input: UpdateTeacherProfileInput,
) {
  const profile = await TeacherProfileModel.findOneAndUpdate(
    {
      userId,
    },
    {
      $set: input,
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  if (!profile) {
    throw new AppError(
      "Teacher profile was not found.",
      404,
      "TEACHER_PROFILE_NOT_FOUND",
    );
  }

  return {
    id: profile._id.toString(),
    userId: profile.userId.toString(),
    firstName: profile.firstName,
    middleName: profile.middleName,
    lastName: profile.lastName,
    suffix: profile.suffix,
    employeeNumber: profile.employeeNumber,
    schoolName: profile.schoolName,
    department: profile.department,
    contactNumber: profile.contactNumber,
    profileImage: profile.profileImage,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}