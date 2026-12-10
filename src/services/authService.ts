import { getOrCreateWebDeviceId } from '../config/device';
import { apiClient, extractApiErrorMessage } from '../lib/apiClient';
import { LoginRequest, LoginResponse } from '../types/api';

export async function loginPwa(payload: LoginRequest): Promise<LoginResponse> {
  try {
    const { data } = await apiClient.post<LoginResponse>('/api/v3/pwa/login', {
      username: payload.username.trim(),
      password: payload.password,
      device_id: payload.device_id || getOrCreateWebDeviceId(),
      ...(payload.device_token ? { device_token: payload.device_token } : {}),
    });

    if (!data?.token || !data?.user) {
      throw new Error('Respons login tidak lengkap dari server.');
    }
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal masuk. Periksa username dan password Anda.'));
  }
}

export async function changePasswordPwa(payload: {
  old_password?: string;
  password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  try {
    const { data } = await apiClient.post<{ message?: string }>('/api/v3/mobile/update-password', {
      ...(payload.old_password ? { old_password: payload.old_password } : {}),
      new_password: payload.password,
      confirm_new_password: payload.confirm_password,
    });
    return {
      message: data?.message || 'Password berhasil diperbarui.',
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal mengubah password.'));
  }
}
