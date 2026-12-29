"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Cloud, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchAuthProviderSettings,
  formatAuthError,
} from "@/lib/supabase/auth-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/dashboard";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [googleEnabled, setGoogleEnabled] = React.useState<boolean | null>(
    null
  );

  React.useEffect(() => {
    let active = true;
    fetchAuthProviderSettings().then((settings) => {
      if (active) setGoogleEnabled(settings.googleEnabled);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(formatAuthError(signInError.message));
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      console.error("[Login Error]", err);
      setError("Terjadi kesalahan saat masuk. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    if (googleLoading) return;
    setError(null);
    setGoogleLoading(true);
    try {
      const settings = await fetchAuthProviderSettings();
      if (!settings.googleEnabled) {
        setGoogleEnabled(false);
        setError(formatAuthError("Unsupported provider: provider is not enabled"));
        return;
      }

      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) setError(formatAuthError(oauthError.message));
    } catch (err) {
      console.error("[Google Login Error]", err);
      setError("Gagal memulai masuk dengan Google. Silakan coba lagi.");
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <Link
          href="/"
          className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950"
        >
          <Cloud className="h-5 w-5" />
        </Link>
        <CardTitle>Masuk ke CloudPrep CLF-C02</CardTitle>
        <CardDescription>
          Lanjutkan latihan dan pantau progres persiapan ujian AWS Anda.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-relaxed text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Email
            </label>
            <Input
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Password
            </label>
            <Input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Masuk
          </Button>
        </form>

        {googleEnabled && (
          <>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  atau
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={googleLoading}
              onClick={handleGoogleLogin}
            >
              {googleLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Masuk dengan Google
            </Button>
          </>
        )}
      </CardContent>

      <CardFooter className="justify-center text-sm text-slate-600 dark:text-slate-400">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="ml-1 font-medium text-amber-600 hover:underline dark:text-amber-400"
        >
          Daftar sekarang
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <React.Suspense
        fallback={
          <div className="text-sm text-slate-500">Memuat halaman masuk...</div>
        }
      >
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
