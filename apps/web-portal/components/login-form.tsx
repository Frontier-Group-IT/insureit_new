"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LockKeyhole, LogIn, Mail, RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { safePortalReturnPath } from "@/lib/portal-routes";
import { createClient } from "@/lib/supabase";
import { BlockingWorkPanel, InsureItButtonLoader } from "@/components/loading/insureit-loader";

type CaptchaChallenge = {
  token: string;
  image: string;
};

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [rememberEmail, setRememberEmail] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const searchParams = useSearchParams();
  const requestedPath = safePortalReturnPath(searchParams.get("next"));

  useEffect(() => {
    try {
      const savedEmail = window.localStorage.getItem("insureit-remembered-login-email");
      if (savedEmail) {
        setEmail((current) => current || savedEmail);
        setRememberEmail(true);
      }
    } catch { /* Storage can be disabled; sign-in remains available. */ }
  }, []);

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    setCaptchaAnswer("");
    setCaptchaToken("");
    setCaptchaImage("");
    try {
      const response = await fetch("/api/auth/captcha", { cache: "no-store" });
      if (!response.ok) throw new Error("Captcha unavailable");
      const challenge = await response.json() as CaptchaChallenge;
      setCaptchaToken(challenge.token);
      setCaptchaImage(challenge.image);
    } catch {
      setMessage("Captcha is temporarily unavailable. Please refresh and try again.");
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCaptcha();
  }, [loadCaptcha]);

  async function verifyCaptcha() {
    if (!captchaToken || !captchaAnswer.trim()) return false;
    try {
      const response = await fetch("/api/auth/captcha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: captchaToken, answer: captchaAnswer }),
      });
      if (!response.ok) return false;
      const result = await response.json() as { valid?: boolean };
      return result.valid === true;
    } catch {
      return false;
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!captchaAnswer.trim()) {
      setMessage("Please enter the captcha shown above.");
      return;
    }

    setIsSubmitting(true);
    const captchaValid = await verifyCaptcha();
    if (!captchaValid) {
      setIsSubmitting(false);
      setMessage("Invalid or expired captcha. Please try the new captcha.");
      await loadCaptcha();
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
      setIsSubmitting(false);
      setMessage(error?.message ?? "The sign-in service did not return a valid session.");
      await loadCaptcha();
      return;
    }
    const sessionResponse = await fetch("/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ access_token: data.session.access_token, refresh_token: data.session.refresh_token, expires_in: data.session.expires_in }) });
    if (!sessionResponse.ok) { setIsSubmitting(false); setMessage(sessionResponse.status === 403 ? "This account is not authorized for portal access. Please contact your administrator." : "Signed in, but could not create the secure browser session. Please try again."); await loadCaptcha(); return; }
    const verifiedSession = await sessionResponse.json() as { ok?: boolean; role?: string };
    if (!verifiedSession.ok || !verifiedSession.role) { setIsSubmitting(false); setMessage("Unable to verify your workspace access. Please try again."); await loadCaptcha(); return; }
    const nextPath = verifiedSession.role === "intermediary" ? "/partner" : requestedPath.startsWith("/partner") || requestedPath.startsWith("/intermediary-portal") ? "/dashboard" : requestedPath;
    try {
      if (rememberEmail) window.localStorage.setItem("insureit-remembered-login-email", email.trim());
      else window.localStorage.removeItem("insureit-remembered-login-email");
    } catch { /* Remembering the email is optional, never a sign-in dependency. */ }
    window.location.replace(nextPath);
  }

  return <form className="space-y-3" onSubmit={handleSubmit}>
    <div className="relative">
      <label htmlFor="email" className="sr-only">Email</label>
      <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#071D49]" aria-hidden="true" />
      <input className={`w-full !pl-11 ${isSubmitting ? "opacity-40" : ""}`} id="email" type="email" autoComplete="username" placeholder="Email address" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={isSubmitting} />
    </div>
    <div className="relative">
      <label htmlFor="password" className="sr-only">Password</label>
      <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#071D49]" aria-hidden="true" />
      <input className={`w-full !pl-11 !pr-12 ${isSubmitting ? "opacity-40" : ""}`} id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={isSubmitting} />
      <button type="button" onClick={() => setShowPassword((current) => !current)} disabled={isSubmitting} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#071D49] disabled:opacity-40" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}</button>
    </div>
    <div className="grid gap-2.5">
      <div className="flex gap-3">
        <div className="flex h-[38px] min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg border border-[#D8E0EA] bg-[#FBFCFE]">
          {captchaImage ? <img src={captchaImage} alt="Captcha challenge" className="h-full w-full object-contain" draggable={false} /> : <span className="text-xs font-medium text-[#7A8798]">{captchaLoading ? "Loading captcha..." : "Captcha unavailable"}</span>}
        </div>
        <button type="button" onClick={() => void loadCaptcha()} disabled={isSubmitting || captchaLoading} aria-label="Refresh captcha" className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#7646e7] to-[#5079ed] text-white hover:brightness-110 disabled:opacity-50">
          <RefreshCw className={`h-[18px] w-[18px] ${captchaLoading ? "animate-spin" : ""}`} />
        </button>
      </div>
      <label htmlFor="captcha" className="sr-only">Enter Captcha</label>
      <input id="captcha" type="text" inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={5} placeholder="Enter Captcha" value={captchaAnswer} onChange={(event) => setCaptchaAnswer(event.target.value)} required disabled={isSubmitting || captchaLoading || !captchaToken} className="w-full uppercase disabled:opacity-50" />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#071D49]">
        <input type="checkbox" checked={rememberEmail} disabled={isSubmitting} onChange={(event) => {
          const checked = event.target.checked;
          setRememberEmail(checked);
          if (!checked) { try { window.localStorage.removeItem("insureit-remembered-login-email"); } catch { /* Optional storage. */ } }
        }} className="!h-4 !w-4 !p-0 accent-[#071D49]" />
        <span>Remember me <span className="text-[10px] text-slate-500">(email only)</span></span>
      </label>
      <Link href="/forgot-password" className="text-[11px] font-medium text-[#155AA0] hover:underline">Forgot Password?</Link>
    </div>
    {isSubmitting ? <BlockingWorkPanel title="Signing you in" detail="Verifying security and preparing your workspace." /> : null}
    {message ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p> : null}
    <button className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#071D49] px-4 py-3 text-lg font-semibold text-white hover:bg-[#123F67] disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isSubmitting || captchaLoading || !captchaToken}>{isSubmitting ? <InsureItButtonLoader label="Signing in" /> : <><LogIn className="h-5 w-5" aria-hidden="true" />Sign In</>}</button>
  </form>;
}
