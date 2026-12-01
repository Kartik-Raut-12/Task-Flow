import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Compass } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageHeader } from '../../components/common/PageHeader';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../components/ui';
import { updateMyProfile, updateMySettings } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';

const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function getAvailableTimezones(currentTz?: string): string[] {
  let zones = FALLBACK_TIMEZONES;
  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      const supported = intlWithSupported.supportedValuesOf('timeZone');
      if (supported.length > 0) {
        zones = ['UTC', ...supported.filter((tz) => tz !== 'UTC')];
      }
    }
  } catch {
    zones = FALLBACK_TIMEZONES;
  }

  if (currentTz && !zones.includes(currentTz)) {
    return [currentTz, ...zones];
  }
  return zones;
}

const settingsSchema = z.object({
  name: z.string().trim().max(100, 'Name must be 100 characters or fewer'),
  timezone: z.string().trim().min(1, 'Timezone is required'),
  dailyGoalMinutes: z
    .number({ invalid_type_error: 'Enter a valid number of minutes' })
    .int()
    .min(15, 'Minimum 15 minutes')
    .max(1440, 'Maximum 1440 minutes'),
  weekStartsOn: z.enum(['0', '1']),
  inAppReminders: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

function toWeekStartValue(value?: number): '0' | '1' {
  return value === 0 ? '0' : '1';
}

export function SettingsPage() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [savedBanner, setSavedBanner] = useState(false);

  const timezones = useMemo(
    () => getAvailableTimezones(profile?.settings.timezone),
    [profile?.settings.timezone],
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: profile?.name ?? '',
      timezone: profile?.settings.timezone ?? 'UTC',
      dailyGoalMinutes: profile?.settings.dailyGoalMinutes ?? 240,
      weekStartsOn: toWeekStartValue(profile?.settings.weekStartsOn),
      inAppReminders: profile?.settings.inAppReminders ?? true,
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        name: profile.name ?? '',
        timezone: profile.settings.timezone,
        dailyGoalMinutes: profile.settings.dailyGoalMinutes,
        weekStartsOn: toWeekStartValue(profile.settings.weekStartsOn),
        inAppReminders: profile.settings.inAppReminders,
      });
    }
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: async (values: SettingsFormValues) => {
      await Promise.all([
        updateMyProfile({ name: values.name ? values.name : null }),
        updateMySettings({
          timezone: values.timezone,
          dailyGoalMinutes: values.dailyGoalMinutes,
          weekStartsOn: Number(values.weekStartsOn) as 0 | 1,
          inAppReminders: values.inAppReminders,
        }),
      ]);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      setSavedBanner(true);
    },
  });

  function detectBrowserTimezone() {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      setValue('timezone', detected, { shouldDirty: true });
      setSavedBanner(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile, timezone, and productivity preferences."
      />

      {mutation.isError && (
        <ErrorBanner
          message={
            mutation.error instanceof Error ? mutation.error.message : 'Failed to save settings'
          }
        />
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>Settings updated successfully.</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => {
          setSavedBanner(false);
          mutation.mutate(values);
        })}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Your account details synchronized with Supabase Auth.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              placeholder="Your display name"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Email"
              value={profile?.email ?? user?.email ?? ''}
              disabled
              className="opacity-70 cursor-not-allowed"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Timezone &amp; Productivity Goals</CardTitle>
            <CardDescription>
              Daily and weekly summaries use your configured IANA timezone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Select
                  label="Timezone"
                  error={errors.timezone?.message}
                  {...register('timezone')}
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="button" variant="secondary" onClick={detectBrowserTimezone}>
                <Compass className="h-4 w-4" />
                Use Browser Timezone
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Daily goal (minutes)"
                type="number"
                min={15}
                max={1440}
                error={errors.dailyGoalMinutes?.message}
                {...register('dailyGoalMinutes', { valueAsNumber: true })}
              />

              <Select
                label="Week starts on"
                error={errors.weekStartsOn?.message}
                {...register('weekStartsOn')}
              >
                <option value="1">Monday</option>
                <option value="0">Sunday</option>
              </Select>
            </div>

            <label className="flex items-center gap-3 pt-1 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
                {...register('inAppReminders')}
              />
              <span>Enable in-app reminder notifications</span>
            </label>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" isLoading={mutation.isPending} disabled={!isDirty}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
