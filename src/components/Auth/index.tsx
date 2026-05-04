'use client';

import LoginForm from '@/components/Auth/LoginForm';
import AuthBackground from '@/components/Auth/AuthBackground';

export default function Auth() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center overflow-hidden">
      <AuthBackground />
      <LoginForm />
    </div>
  );
}
