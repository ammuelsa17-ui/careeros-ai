import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  return <AuthForm mode="login" nextPath={next} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
