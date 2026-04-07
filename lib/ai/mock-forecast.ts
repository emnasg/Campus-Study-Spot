export const FORECAST_MODEL_VERSION = 'deterministic-mock-v1' as const;

export const FORECAST_DEFAULT_ANCHOR_ISO = '2026-01-06T12:00:00.000Z';

export const FORECAST_BASE_BUSY_BY_HOUR = {
  morningPeakStart: 10,
  morningPeakEnd: 14,
  morningPeakScore: 84,
  earlyMorningStart: 8,
  earlyMorningEnd: 10,
  earlyMorningScore: 72,
  afternoonStart: 14,
  afternoonEnd: 17,
  afternoonScore: 66,
  eveningStart: 17,
  eveningEnd: 20,
  eveningScore: 56,
  offHoursScore: 40,
} as const;

export const FORECAST_DAY_WEIGHTS = {
  sunday: -20,
  monday: 4,
  friday: 8,
  saturday: -20,
  defaultWeekday: 0,
} as const;

export const FORECAST_STATUS_AVAILABILITY_BOOST = {
  available: 18,
  reserved: -8,
  pending_approval: -12,
  in_use: -16,
  maintenance: -20,
  draft: -20,
} as const;

export const FORECAST_PREMIUM_SPOT_WEIGHT = 6;
export const FORECAST_CAPACITY_WEIGHT_FACTOR = 1.5;
export const FORECAST_CAPACITY_WEIGHT_CAP = 18;
export const FORECAST_GROUP_SMALL_ROOM_PENALTY = 12;
export const FORECAST_GROUP_LARGE_ROOM_BONUS = -4;

export const FORECAST_WINDOW_CANDIDATE_HOURS = [8, 9, 10, 12, 13, 15, 17, 19, 20] as const;
