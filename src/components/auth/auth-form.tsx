"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Compass, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  loginAction,
  signupAction,
  type AuthActionState,
} from "@/services/db/auth-actions";

interface AuthFormProps {
  mode: "login" | "signup";
  nextPath?: string;
}

const initialState: AuthActionState = {};

export function AuthForm({ mode, nextPath }: AuthFormProps) {
  const action = mode === "login" ? loginAction : signupAction;
  const [state, formAction, isPending] = React.useActionState(
    action,
    initialState
  );

  const isLogin = mode === "login";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <Link
        href="/"
        className="mb-8 flex items-center gap-2.5 text-base font-bold tracking-tight text-teal-deep"
      >
        <span className="flex size-9 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
          <Compass className="size-4" aria-hidden="true" />
        </span>
        <span>CareerOS AI</span>
      </Link>

      <Card className="w-full max-w-md border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge variant="ready" dot>
              {isLogin ? "Sign In" : "Create Account"}
            </StatusBadge>
          </div>
          <CardTitle className="mt-3 text-2xl text-teal-deep">
            {isLogin ? "Welcome back" : "Start your CareerOS profile"}
          </CardTitle>
          <CardDescription>
            {isLogin
              ? "Sign in with your email and password to access your career workspace."
              : "Create an account to save your academic baseline and career goals."}
          </CardDescription>
        </CardHeader>

        <form action={formAction}>
          {nextPath && <input type="hidden" name="next" value={nextPath} />}

          <CardContent className="flex flex-col gap-4 pt-6">
            {state.error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
              >
                {state.error}
              </div>
            )}

            {state.message && (
              <div
                role="status"
                className="rounded-lg border border-emerald-brand/35 bg-sage-tint px-3.5 py-2.5 text-xs font-medium text-teal-deep"
              >
                {state.message}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-email"
                className="text-sm font-medium text-teal-deep"
              >
                Email
              </label>
              <Input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                required
                disabled={isPending}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-password"
                className="text-sm font-medium text-teal-deep"
              >
                Password
              </label>
              <Input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "Enter your password" : "At least 6 characters"}
                minLength={6}
                required
                disabled={isPending}
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isPending}
              className="mt-2 h-10 w-full bg-teal-deep text-warm-sand hover:bg-emerald-brand"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>{isLogin ? "Signing in..." : "Creating account..."}</span>
                </>
              ) : (
                <>
                  <span>{isLogin ? "Sign In" : "Create Account"}</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </CardContent>
        </form>

        <CardFooter className="justify-center text-xs text-muted-foreground">
          {isLogin ? (
            <p>
              New to CareerOS AI?{" "}
              <Link
                href="/signup"
                className="font-semibold text-emerald-brand underline-offset-4 hover:underline"
              >
                Create an account
              </Link>
            </p>
          ) : (
            <p>
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-emerald-brand underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
