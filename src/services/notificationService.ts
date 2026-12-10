import { apiClient, extractApiErrorMessage } from '../lib/apiClient';
import { NotificationItem, NotificationListResponse } from '../types/api';

export async function fetchUnreadNotificationCount(): Promise<number> {
  try {
    const { data } = await apiClient.get<{
      success?: boolean;
      data?: { unread_count?: number | string };
      unread_count?: number | string;
    }>('/api/v3/mobile/notifications/unread-count');
    const rawCount = data?.data?.unread_count ?? data?.unread_count ?? 0;
    const parsed = Number(rawCount);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function fetchNotificationList(
  page = 1,
  limit = 20
): Promise<{ items: NotificationItem[]; unreadCount: number; hasMore: boolean }> {
  try {
    const { data } = await apiClient.get<NotificationListResponse>('/api/v3/mobile/notifications', {
      params: { page, limit },
    });
    const items = Array.isArray(data?.data) ? data.data : [];
    const totalPages = Number(data?.pagination?.total_pages ?? 0);
    const unreadCount = Number(data?.pagination?.unread_count ?? 0);
    return {
      items,
      unreadCount: Number.isFinite(unreadCount) ? unreadCount : 0,
      hasMore: page < totalPages,
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar notifikasi.'));
  }
}

export async function markNotificationRead(params: {
  id?: number;
  all?: boolean;
}): Promise<void> {
  try {
    await apiClient.post('/api/v3/mobile/notifications/mark-as-read', {
      ...(params.all ? { mark_all: true } : { id: params.id }),
    });
  } catch {
    // Non-blocking
  }
}
