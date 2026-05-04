export interface User {
  id: number;
  username: number;
}

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}