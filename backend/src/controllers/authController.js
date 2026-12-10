import { env } from '../config/env.js';
import { PUBLIC_REGISTRATION_ROLES, RevokedToken, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/jwt.js';

const getCookieOptions = (expiresAt) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.nodeEnv === 'production',
  expires: expiresAt,
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, agency } = req.body;

  if (!PUBLIC_REGISTRATION_ROLES.includes(role)) {
    throw new ApiError(
      403,
      'Public registration only supports buyer or owner roles',
      'ROLE_NOT_ALLOWED'
    );
  }

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new ApiError(
      409,
      'An account with this email address already exists',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role,
    phone,
    agency: role === 'owner' ? agency : undefined,
    lastLoginAt: new Date(),
  });

  const { token, expiresAt } = signAccessToken(user);
  res.cookie('access_token', token, getCookieOptions(expiresAt));

  return ApiResponse.send(
    res,
    201,
    {
      user: user.toJSON(),
      token,
      expiresAt: expiresAt.toISOString(),
    },
    'Account registered successfully'
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      'This account has been deactivated. Please contact an administrator.',
      'ACCOUNT_INACTIVE'
    );
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const { token, expiresAt } = signAccessToken(user);
  res.cookie('access_token', token, getCookieOptions(expiresAt));

  return ApiResponse.send(
    res,
    200,
    {
      user: user.toJSON(),
      token,
      expiresAt: expiresAt.toISOString(),
    },
    'Signed in successfully'
  );
});

export const logout = asyncHandler(async (req, res) => {
  if (req.auth?.jti) {
    await RevokedToken.findOneAndUpdate(
      { jti: req.auth.jti },
      {
        jti: req.auth.jti,
        user: req.user._id,
        expiresAt: req.auth.expiresAt,
      },
      { upsert: true, new: true }
    );
  }

  res.clearCookie('access_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
  });

  return ApiResponse.send(res, 200, null, 'Logged out successfully');
});

export const getCurrentAuthUser = asyncHandler(async (req, res) => {
  return ApiResponse.send(
    res,
    200,
    { user: req.user.toJSON() },
    'Authenticated user fetched successfully'
  );
});
