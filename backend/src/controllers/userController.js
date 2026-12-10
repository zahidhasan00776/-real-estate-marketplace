import { ModerationRecord, RevokedToken, User, USER_ROLES } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/jwt.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  return ApiResponse.send(
    res,
    200,
    { user: req.user.toJSON() },
    'User profile retrieved successfully'
  );
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const { name, phone, bio, agency, preferences } = req.body;

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (bio !== undefined) updates.bio = bio;
  if (preferences !== undefined) {
    updates.preferences = {
      ...req.user.preferences?.toObject?.(),
      ...preferences,
    };
  }
  if (agency !== undefined && (req.user.role === 'owner' || req.user.role === 'admin')) {
    updates.agency = {
      ...req.user.agency?.toObject?.(),
      ...agency,
    };
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  return ApiResponse.send(
    res,
    200,
    { user: updatedUser.toJSON() },
    'Profile updated successfully'
  );
});

export const changeMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'User account not found', 'USER_NOT_FOUND');
  }

  const isCurrentValid = await user.comparePassword(currentPassword);
  if (!isCurrentValid) {
    throw new ApiError(401, 'Current password is incorrect', 'INVALID_CREDENTIALS');
  }

  if (currentPassword === newPassword) {
    throw new ApiError(
      400,
      'New password must be different from your current password',
      'PASSWORD_UNCHANGED'
    );
  }

  user.password = newPassword;
  await user.save();

  if (req.auth?.jti) {
    await RevokedToken.findOneAndUpdate(
      { jti: req.auth.jti },
      { jti: req.auth.jti, user: user._id, expiresAt: req.auth.expiresAt },
      { upsert: true }
    );
  }

  const { token, expiresAt } = signAccessToken(user);

  return ApiResponse.send(
    res,
    200,
    {
      token,
      expiresAt: expiresAt.toISOString(),
    },
    'Password updated successfully'
  );
});

export const listUsers = asyncHandler(async (req, res) => {
  const requestedPage = Number(req.query.page ?? 1);
  const requestedLimit = Number(req.query.limit ?? 20);
  if (!Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > 1_000_000 || !Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50) {
    throw new ApiError(400, 'Invalid pagination values', 'VALIDATION_ERROR');
  }
  const page = requestedPage;
  const limit = requestedLimit;
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.role) {
    if (!Object.values(USER_ROLES).includes(req.query.role)) throw new ApiError(400, 'Invalid user role filter', 'VALIDATION_ERROR');
    filter.role = req.query.role;
  }
  if (req.query.search) {
    if (typeof req.query.search !== 'string' || req.query.search.length > 120) throw new ApiError(400, 'Search text is invalid', 'VALIDATION_ERROR');
    const regex = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).select('name email role isActive phone bio agency isVerified lastLoginAt createdAt updatedAt').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return ApiResponse.send(
    res,
    200,
    { users },
    'Users retrieved successfully',
    {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    }
  );
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (req.user._id.equals(id) && !isActive) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account', 'SELF_ACTION_BLOCKED');
  }

  const user = await User.findById(id);

  if (!user) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
  }
  if (!isActive && user.isActive && user.role === USER_ROLES.ADMIN) {
    const activeAdmins = await User.countDocuments({ role: USER_ROLES.ADMIN, isActive: true });
    if (activeAdmins <= 1) throw new ApiError(409, 'The last active administrator cannot be suspended', 'LAST_ADMIN_PROTECTED');
  }
  const previousStatus = user.isActive ? 'active' : 'suspended';
  user.isActive = isActive;
  await user.save();
  await ModerationRecord.create({ targetType: 'user', targetModel: 'User', targetId: user._id,
    moderator: req.user._id, action: isActive ? 'restored' : 'suspended', reason: `Administrator ${isActive ? 'activated' : 'suspended'} account`,
    previousStatus, newStatus: isActive ? 'active' : 'suspended' });

  return ApiResponse.send(
    res,
    200,
    { user: user.toJSON() },
    `User account ${isActive ? 'activated' : 'deactivated'} successfully`
  );
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (req.user._id.equals(id) && role !== 'admin') {
    throw new ApiError(400, 'Administrators cannot remove their own admin role', 'SELF_ACTION_BLOCKED');
  }

  const user = await User.findById(id);

  if (!user) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
  }
  if (user.isActive && user.role === USER_ROLES.ADMIN && role !== USER_ROLES.ADMIN) {
    const activeAdmins = await User.countDocuments({ role: USER_ROLES.ADMIN, isActive: true });
    if (activeAdmins <= 1) throw new ApiError(409, 'The last active administrator cannot be demoted', 'LAST_ADMIN_PROTECTED');
  }
  const previousRole = user.role;
  user.role = role;
  await user.save();
  await ModerationRecord.create({ targetType: 'user', targetModel: 'User', targetId: user._id,
    moderator: req.user._id, action: 'role_changed', reason: `Administrator changed role from ${previousRole} to ${role}`,
    previousStatus: previousRole, newStatus: role });

  return ApiResponse.send(
    res,
    200,
    { user: user.toJSON() },
    'User role updated successfully'
  );
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select('name email role isActive phone bio agency isVerified lastLoginAt createdAt updatedAt');
  if (!user) throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
  return ApiResponse.send(res, 200, { user }, 'User details retrieved');
});
