export interface User {
  id: number;
  username: number;
}

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  loading: boolean;
  error: string | null;
}

export interface LoginApiResponse {
  token: string;
  refresh_token: string;
}