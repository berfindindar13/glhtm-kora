import type { BadgeVariant, IconName } from '../components/ui';
import type { VideoStatus } from './database.types';

export type DisplayVideoStatus = 'in_review' | 'approved' | 'rejected';

export interface DisplayStatusMeta {
  status: DisplayVideoStatus;
  labelKey: `videoStatus.${DisplayVideoStatus}`;
  variant: BadgeVariant;
  icon: IconName;
}

const DISPLAY_STATUS_META: Record<DisplayVideoStatus, DisplayStatusMeta> = {
  in_review: {
    status: 'in_review',
    labelKey: 'videoStatus.in_review',
    variant: 'info',
    icon: 'clock',
  },
  approved: {
    status: 'approved',
    labelKey: 'videoStatus.approved',
    variant: 'success',
    icon: 'check-circle',
  },
  rejected: {
    status: 'rejected',
    labelKey: 'videoStatus.rejected',
    variant: 'danger',
    icon: 'alert-triangle',
  },
};

/**
 * Map stored VideoStatus to user-facing display status.
 * Both 'pending' and 'in_review' display as 'in_review' (blue info badge)
 * while stored DB values, queries, transitions, and delete rules stay unchanged.
 */
export function getDisplayStatus(status: VideoStatus): DisplayStatusMeta {
  if (status === 'approved') return DISPLAY_STATUS_META.approved;
  if (status === 'rejected') return DISPLAY_STATUS_META.rejected;
  return DISPLAY_STATUS_META.in_review;
}
