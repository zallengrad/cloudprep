export interface AuthProviderSettings {
  googleEnabled: boolean;
  mailerAutoconfirm: boolean;
}

export async function fetchAuthProviderSettings(): Promise<AuthProviderSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return { googleEnabled: false, mailerAutoconfirm: false };
  }

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
    });
    if (!res.ok) {
      return { googleEnabled: false, mailerAutoconfirm: false };
    }
    const data = await res.json();
    return {
      googleEnabled: Boolean(data?.external?.google),
      mailerAutoconfirm: Boolean(data?.mailer_autoconfirm),
    };
  } catch (err) {
    console.error("[Auth Settings Error]", err);
    return { googleEnabled: false, mailerAutoconfirm: false };
  }
}

export function formatAuthError(message: string): string {
  console.error("[Auth Error]", message);

  const lower = message.toLowerCase();

  if (
    lower.includes("rate limit") ||
    lower.includes("over_email_send_rate_limit") ||
    lower.includes("too many requests")
  ) {
    return "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.";
  }

  if (
    lower.includes("unsupported provider") ||
    lower.includes("provider is not enabled")
  ) {
    return "Metode masuk ini sedang tidak tersedia. Silakan gunakan Email & Password.";
  }

  if (lower.includes("invalid login credentials")) {
    return "Email atau password salah. Silakan periksa kembali.";
  }

  if (lower.includes("email not confirmed")) {
    return "Email Anda belum terverifikasi. Silakan cek kotak masuk email Anda.";
  }

  if (lower.includes("user already registered")) {
    return "Email ini sudah terdaftar. Silakan masuk melalui halaman Login.";
  }

  return "Terjadi kesalahan autentikasi. Silakan coba lagi.";
}
