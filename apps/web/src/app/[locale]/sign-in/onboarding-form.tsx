"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { onboardOwner, requestWhatsAppOtp, requestOwnerEmailVerification } from "./actions";

type OnboardingLabels = {
  firstNameLabel: string;
  lastNameLabel: string;
  emailLabel: string;
  phoneLabel: string;
  requestWhatsAppCode: string;
  whatsappCodeLabel: string;
  requestEmailVerification: string;
  emailVerificationCodeLabel: string;
  passwordLabel: string;
  authorizationAttestation: string;
  createOwnerAccount: string;
  creatingOwnerAccount: string;
};

export function OnboardingForm({ locale, labels }: { locale: string; labels: OnboardingLabels }) {
  const t = useTranslations("auth");
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [state, action, pending] = useActionState(onboardOwner, {});
  const [phoneState, phoneAction, phonePending] = useActionState(async (previous: Awaited<ReturnType<typeof requestWhatsAppOtp>>, form: FormData) => {
    const result = await requestWhatsAppOtp(previous, form);
    if (result.success) setStep(2);
    return result;
  }, {});
  const [emailState, emailAction, emailPending] = useActionState(async (previous: Awaited<ReturnType<typeof requestOwnerEmailVerification>>, form: FormData) => {
    const result = await requestOwnerEmailVerification(previous, form);
    if (result.success) setStep(1);
    return result;
  }, {});
  const busy = pending || phonePending || emailPending;
  const visible = step === 0 ? ["firstName", "lastName", "email", "password"] : step === 1 ? ["emailVerificationCode", "phone"] : ["otpCode"];
  const input = (name: string) => ({ value: values[name] ?? "", readOnly: busy, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [name]: event.target.value }) });
  return (
    <form className="auth-form" action={step === 0 ? emailAction : step === 1 ? phoneAction : action}>
      <input type="hidden" name="locale" value={locale} />
      <p>{t("registrationStep", { step: step + 1 })}</p>
      {Object.entries(values).filter(([name]) => !visible.includes(name)).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {step === 0 ? <>
        <label>{labels.firstNameLabel}<input name="firstName" autoComplete="given-name" {...input("firstName")} required /></label>
        <label>{labels.lastNameLabel}<input name="lastName" autoComplete="family-name" {...input("lastName")} required /></label>
        <label>{labels.emailLabel}<input name="email" type="email" autoComplete="email" {...input("email")} required /></label>
        <label>{labels.passwordLabel}<input name="password" type="password" autoComplete="new-password" minLength={8} {...input("password")} required /></label>
      </> : step === 1 ? <>
        <p>{values.email}</p>
        <label>{labels.emailVerificationCodeLabel}<input name="emailVerificationCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} {...input("emailVerificationCode")} required /></label>
        <label>{labels.phoneLabel}<input name="phone" type="tel" autoComplete="tel" {...input("phone")} required /></label>
      </> : <>
        <p>{values.phone}</p>
        <label>{labels.whatsappCodeLabel}<input name="otpCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} {...input("otpCode")} required /></label>
        <p className="form-help">{t("registrationVerification")}</p>
        <label className="check-label"><input name="authorizationAttested" type="checkbox" required /> {labels.authorizationAttestation}</label>
      </>}
      <button className="button primary" type="submit" disabled={busy}>{busy ? labels.creatingOwnerAccount : step === 0 ? labels.requestEmailVerification : step === 1 ? labels.requestWhatsAppCode : labels.createOwnerAccount}</button>
      {step > 0 ? <button className="button secondary" type="button" disabled={busy} onClick={() => setStep(step - 1)}>{t("back")}</button> : null}
      {phoneState.message && step > 0 ? <p role={phoneState.success ? "status" : "alert"}>{phoneState.message}</p> : null}
      {emailState.message ? <p role={emailState.success ? "status" : "alert"}>{emailState.message}</p> : null}
      {state.message ? <p className="form-error" role="alert">{state.message}</p> : null}
    </form>
  );
}
