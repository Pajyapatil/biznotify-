import mongoose from "mongoose";

export const normalizeId = (value) => {
  if (!value) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value.toString === "function") {
    return value.toString();
  }

  return String(value);
};

export const normalizeIdArray = (values = []) =>
  [...new Set((Array.isArray(values) ? values : [values]).map(normalizeId).filter(Boolean))].filter((value) =>
    mongoose.Types.ObjectId.isValid(value)
  );

export const toObjectId = (value) => new mongoose.Types.ObjectId(normalizeId(value));

export const canManageUserResources = (requestUser, resourceUserId) =>
  requestUser?.role === "admin" || normalizeId(requestUser?.id) === normalizeId(resourceUserId);

export const buildRegex = (value) => new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
