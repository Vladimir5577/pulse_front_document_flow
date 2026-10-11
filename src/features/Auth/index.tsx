'use client';

import LoginForm from '@/features/Auth/LoginForm';
import AuthBackground from '@/features/Auth/AuthBackground';

export default function Auth() {
  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden">
      <AuthBackground />
      <LoginForm />
    </div>
  );
}
