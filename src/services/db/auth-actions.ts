"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authCredentialsSchema } from "@/schemas/auth";
import { createClient } from "@/services/db/supabase/server";

export interface AuthActionState {
  error?: string;
  message?: string;
}

function getSafeNextPath(rawNext: FormDataEntryValue | null): string {
  if (typeof rawNext !== "string" || !rawNext.startsWith("/")) {
    return "/dashboard";
  }
  if (rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = authCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid credentials.";
    return { error: firstIssue };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  const nextPath = getSafeNextPath(formData.get("next"));
  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function signupAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = authCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
    return { error: firstIssue };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.session) {
    return {
      message:
        "Account created. Check your email to confirm your address, then sign in.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/onboarding");
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
