import { Platform } from 'react-native';
import { palette } from '@/lib/theme';

// Account & Privacy is the canonical typography for Profile section headings and action labels.
export const customerProfileSectionTypography = {
  color: palette.navy,
  fontSize: 14,
  fontWeight: Platform.OS === 'ios' ? '500' : '900',
} as const;

export const customerProfileRowTypography = {
  color: palette.ink,
  fontSize: 11.8,
  fontWeight: Platform.OS === 'ios' ? '400' : '700',
} as const;
