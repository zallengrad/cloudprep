"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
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
    setSuccessMsg(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (signUpError) {
        setError(formatAuthError(signUpError.message));
        return;
      }
      if (data.session) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setSuccessMsg(
          "Pendaftaran berhasil! Silakan periksa inbox email Anda untuk konfirmasi sebelum masuk."
        );
      }
    } catch (err) {
      console.error("[Register Error]", err);
      setError("Gagal mendaftar. Silakan coba lagi.");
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
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      });
      if (oauthError) setError(formatAuthError(oauthError.message));
    } catch (err) {
      console.error("[Google Register Error]", err);
      setError("Gagal memulai pendaftaran dengan Google. Silakan coba lagi.");
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <Link
            href="/"
            className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950"
          >
            <Cloud className="h-5 w-5" />
          </Link>
          <CardTitle>Buat Akun CloudPrep</CardTitle>
          <CardDescription>
            Simpan riwayat latihan, analitik 4 domain, dan jadwal pengulangan
            soal lemah secara otomatis.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-relaxed text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm leading-relaxed text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nama Lengkap
              </label>
              <Input
                type="text"
                required
                placeholder="Budi Santoso"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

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
                minLength={6}
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Daftar Gratis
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
                Daftar dengan Google
              </Button>
            </>
          )}
        </CardContent>

        <CardFooter className="justify-center text-sm text-slate-600 dark:text-slate-400">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="ml-1 font-medium text-amber-600 hover:underline dark:text-amber-400"
          >
            Masuk
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
