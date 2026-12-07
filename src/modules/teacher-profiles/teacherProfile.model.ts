import {
  Schema,
  model,
  type Model,
  type Types,
} from "mongoose";

export interface ProfileImage {
  secureUrl: string;
  publicId: string;
}

export interface TeacherProfile {
  userId: Types.ObjectId;
  firstName: string;
  middleName: string | null;
  lastName: string;
  suffix: string | null;
  employeeNumber: string | null;
  schoolName: string | null;
  department: string | null;
  contactNumber: string | null;
  profileImage: ProfileImage | null;
  createdAt: Date;
  updatedAt: Date;
}

const profileImageSchema = new Schema<ProfileImage>(
  {
    secureUrl: {
      type: String,
      required: true,
      trim: true,
    },

    publicId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  },
);

const teacherProfileSchema = new Schema<TeacherProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      immutable: true,
    },

    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    middleName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    suffix: {
      type: String,
      trim: true,
      maxlength: 20,
      default: null,
    },

    employeeNumber: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    schoolName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: null,
    },

    department: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    contactNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },

    profileImage: {
      type: profileImageSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

teacherProfileSchema.index(
  { userId: 1 },
  {
    unique: true,
    name: "unique_teacher_profile_user",
  },
);

export const TeacherProfileModel: Model<TeacherProfile> =
  model<TeacherProfile>(
    "TeacherProfile",
    teacherProfileSchema,
  );