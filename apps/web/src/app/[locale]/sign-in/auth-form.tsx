"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { requestWhatsAppOtp, signInWithPassword, verifyWhatsAppOtp } from "./actions";

export function AuthForm({ locale, labels }: { locale: string; labels: Record<string, string> }) {
  const t = useTranslations("auth");
  const [method, setMethod] = useState("email");
  const [attempt, setAttempt] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordState, passwordAction, passwordPending] = useActionState(signInWithPassword, {});
  useEffect(() => {
    if (passwordState.message) setPassword("");
  }, [passwordState]);
  return (
    <div className="auth-methods">
      <div className="actions" role="group" aria-label={t("method")}>
        <button type="button" className="button secondary" aria-pressed={method === "email"} onClick={() => setMethod("email")}>{labels.emailLabel}</button>
        <button type="button" className="button secondary" aria-pressed={method === "whatsapp"} onClick={() => setMethod("whatsapp")}>{labels.otpTitle}</button>
      </div>
      {method === "email" ? <form className="auth-form" action={passwordAction}>
        <input type="hidden" name="locale" value={locale} />
        <label htmlFor="email">{labels.emailLabel}</label>
        <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <label htmlFor="password">{labels.passwordLabel}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
        <button className="button primary" type="submit" disabled={passwordPending}>{passwordPending ? labels.working : labels.submit}</button>
        {passwordState.message ? <p className="form-error" role="alert">{passwordState.message}</p> : null}
      </form> : <WhatsAppForm key={attempt} locale={locale} labels={labels} changeNumber={() => setAttempt(attempt + 1)} />}
    </div>
  );
}

function WhatsAppForm({ locale, labels, changeNumber }: { locale: string; labels: Record<string, string>; changeNumber: () => void }) {
  const t = useTranslations("auth");
  const [otpRequestState, otpRequestAction, otpRequestPending] = useActionState(requestWhatsAppOtp, {});
  const [otpVerifyState, otpVerifyAction, otpVerifyPending] = useActionState(verifyWhatsAppOtp, {});
  const [recipient, setRecipient] = useState("");
  const [requestedAt, setRequestedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (otpRequestState.success) {
      setRecipient(otpRequestState.recipient ?? "");
      setRequestedAt(otpRequestState.requestedAt ?? 0);
    }
  }, [otpRequestState]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const waiting = now < requestedAt + 60_000;
  return <div>
        <form className="auth-form" action={otpRequestAction}>
          <input type="hidden" name="locale" value={locale} />
          {recipient ? <><p>{recipient}</p><input type="hidden" name="phone" value={recipient} /></> : <>
          <label htmlFor="otp-phone">{labels.phoneLabel}</label>
          <input id="otp-phone" name="phone" type="tel" autoComplete="tel" required />
          </>}
          <button className="button secondary" type="submit" disabled={otpRequestPending || otpVerifyPending || (Boolean(recipient) && waiting)}>{otpRequestPending ? t("sendingCode") : recipient ? t("resendCode") : labels.requestOtp}</button>
          {otpRequestState.message ? <p className="form-help" role={otpRequestState.success ? "status" : "alert"}>{otpRequestState.message}</p> : null}
          {recipient && waiting ? <p className="form-help">{t("resendWait")}</p> : null}
        </form>
        {recipient ? <><form className="auth-form" action={otpVerifyAction}>
          <input type="hidden" name="locale" value={locale} />
          <input name="phone" type="hidden" value={recipient} />
          <label htmlFor="otp-code">{labels.otpCodeLabel}</label>
          <input id="otp-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} autoFocus required />
          <button className="button primary" type="submit" disabled={otpVerifyPending || otpRequestPending}>{otpVerifyPending ? labels.working : labels.verifyOtp}</button>
          {otpVerifyState.message ? <p className="form-error" role="alert">{otpVerifyState.message}</p> : null}
        </form>
        <button type="button" className="button secondary" disabled={otpVerifyPending || otpRequestPending} onClick={changeNumber}>{t("changeNumber")}</button>
        </> : null}
    </div>;
}
