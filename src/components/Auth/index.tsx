'use client';

import LoginForm from '@/components/Auth/LoginForm';
import AuthBackground from '@/components/Auth/AuthBackground';

export default function Auth() {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden">
      <AuthBackground />
      <LoginForm />
    </div>
  );
}
