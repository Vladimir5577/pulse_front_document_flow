import React from 'react';

const AuthBackground: React.FC = () => {
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(96,165,250,0.12),transparent_55%)] dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,rgba(148,163,184,0.14),transparent_72%)] dark:bg-[radial-gradient(circle_at_bottom,rgba(15,23,42,0.65),transparent_70%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-background to-transparent opacity-60 dark:opacity-80" />
    </div>
  );
};

export default AuthBackground;
