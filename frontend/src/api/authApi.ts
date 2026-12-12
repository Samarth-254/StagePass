import { LoginPayload, LoginResponse, RegisterPayload, RegisterResponse } from '../types/user';
import { httpClient } from './httpClient';

export const authApi = {
  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const { data } = await httpClient.post<RegisterResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await httpClient.post<LoginResponse>('/auth/login', payload);
    return data;
  },

  async updateProfile(name: string): Promise<RegisterResponse> {
    const { data } = await httpClient.patch<RegisterResponse>('/auth/profile', { name });
    return data;
  },
};
