import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { VerifiedJwtUser } from '../../config/supabase.js';
import { AppError } from '../../utils/app-error.js';
import type {
  UpdateProfileInput,
  UpdateSettingsInput,
  UserProfileDto,
  UserSettingsDto,
} from './user.types.js';

function assertValidIanaTimezone(timezone: string): void {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch {
    throw new AppError(400, 'INVALID_TIMEZONE', `Invalid IANA timezone: ${timezone}`);
  }
}

function mapSettings(settings: {
  timezone: string;
  dailyGoalMinutes: number;
  weekStartsOn: number;
  inAppReminders: boolean;
}): UserSettingsDto {
  return {
    timezone: settings.timezone,
    dailyGoalMinutes: settings.dailyGoalMinutes,
    weekStartsOn: settings.weekStartsOn,
    inAppReminders: settings.inAppReminders,
  };
}

const provisionedUsers = new Map<string, string>();
const MAX_PROVISION_CACHE = 5000;

function rememberProvisionedUser(id: string, email: string): void {
  if (provisionedUsers.size >= MAX_PROVISION_CACHE) {
    const oldestKey = provisionedUsers.keys().next().value;
    if (oldestKey) {
      provisionedUsers.delete(oldestKey);
    }
  }
  provisionedUsers.set(id, email);
}

export async function ensureUserProvisioned(authUser: VerifiedJwtUser): Promise<void> {
  const normalizedEmail = authUser.email.trim().toLowerCase();

  if (provisionedUsers.get(authUser.id) === normalizedEmail) {
    return;
  }

  const existing = await prisma.user.findUnique({
    where: { id: authUser.id },
    select: {
      id: true,
      email: true,
      settings: { select: { id: true } },
    },
  });

  if (!existing) {
    const duplicateEmailUser = await prisma.user.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        id: { not: authUser.id },
      },
      select: { id: true },
    });

    if (duplicateEmailUser) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
    }

    try {
      await prisma.user.create({
        data: {
          id: authUser.id,
          email: normalizedEmail,
          name: authUser.name ?? null,
          settings: {
            create: {},
          },
        },
      });
      rememberProvisionedUser(authUser.id, normalizedEmail);
      return;
    } catch (error) {
      // Handle concurrent first-login requests safely for the same user id
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const createdByConcurrentRequest = await prisma.user.findUnique({
          where: { id: authUser.id },
          select: { id: true },
        });
        if (createdByConcurrentRequest) {
          rememberProvisionedUser(authUser.id, normalizedEmail);
          return;
        }
        throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
      }
      throw error;
    }
  }

  if (existing.email !== normalizedEmail) {
    try {
      await prisma.user.update({
        where: { id: authUser.id },
        data: { email: normalizedEmail },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
      }
      throw error;
    }
  }

  if (!existing.settings) {
    await prisma.userSettings.upsert({
      where: { userId: authUser.id },
      update: {},
      create: { userId: authUser.id },
    });
  }

  rememberProvisionedUser(authUser.id, normalizedEmail);
}

export async function getMyProfile(userId: string): Promise<UserProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { settings: true },
  });

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User profile not found');
  }

  const settings =
    user.settings ??
    (await prisma.userSettings.create({
      data: { userId: user.id },
    }));

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    settings: mapSettings(settings),
    createdAt: user.createdAt,
  };
}

export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<UserProfileDto> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
    },
  });

  return getMyProfile(userId);
}

export async function getUserSettings(userId: string): Promise<UserSettingsDto> {
  const settings = await prisma.userSettings.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  return mapSettings(settings);
}

export async function updateUserSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<UserSettingsDto> {
  if (input.timezone !== undefined) {
    assertValidIanaTimezone(input.timezone);
  }

  const settings = await prisma.userSettings.upsert({
    where: { userId },
    update: {
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.dailyGoalMinutes !== undefined ? { dailyGoalMinutes: input.dailyGoalMinutes } : {}),
      ...(input.weekStartsOn !== undefined ? { weekStartsOn: input.weekStartsOn } : {}),
      ...(input.inAppReminders !== undefined ? { inAppReminders: input.inAppReminders } : {}),
    },
    create: {
      userId,
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.dailyGoalMinutes !== undefined ? { dailyGoalMinutes: input.dailyGoalMinutes } : {}),
      ...(input.weekStartsOn !== undefined ? { weekStartsOn: input.weekStartsOn } : {}),
      ...(input.inAppReminders !== undefined ? { inAppReminders: input.inAppReminders } : {}),
    },
  });

  return mapSettings(settings);
}
