"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { ApiError, createApiClient } from "../../lib/api-client";
import { getSession, requireRole } from "../../lib/auth";

type State = { message?: string; success?: boolean };
const localeOf = (form: FormData) => form.get("locale") === "ti" ? "ti" : "en";

export async function inviteStaff(_previous: State, form: FormData): Promise<State> {
  const locale = localeOf(form);
  const session = await requireRole("ADMIN", locale);
  const t = await getTranslations({ locale, namespace: "staff" });
  try {
    const role = String(form.get("role"));
    await createApiClient({ token: session.token }).post("/admin/staff/invitations", {
      email: String(form.get("email") ?? ""), role,
      territoryIds: role === "VERIFIER" ? form.getAll("territoryIds").map(String) : [], locale,
    });
    revalidatePath(`/${locale}/admin/staff`);
    return { success: true, message: t("invitationQueued") };
  } catch (error) {
    return { message: t(error instanceof ApiError && error.status === 409 ? "existingAccount" : "inviteError") };
  }
}

export async function revokeInvitation(_previous: State, form: FormData): Promise<State> {
  const locale = localeOf(form);
  const session = await requireRole("ADMIN", locale);
  const t = await getTranslations({ locale, namespace: "staff" });
  try {
    await createApiClient({ token: session.token }).post(`/admin/staff/invitations/${encodeURIComponent(String(form.get("id")))}/revoke`, {});
    revalidatePath(`/${locale}/admin/staff`);
    return { success: true };
  } catch { return { message: t("revokeError") }; }
}

export async function acceptInvitation(_previous: State, form: FormData): Promise<State> {
  const locale = localeOf(form);
  const t = await getTranslations({ locale, namespace: "staff" });
  if (form.get("password") !== form.get("confirmPassword")) return { message: t("passwordMismatch") };
  try {
    await createApiClient().post("/auth/staff/accept-invitation", {
      token: String(form.get("token") ?? ""), password: String(form.get("password") ?? ""),
      firstName: String(form.get("firstName") ?? ""), lastName: String(form.get("lastName") ?? ""),
    });
    return { success: true, message: t("accountReady") };
  } catch { return { message: t("acceptError") }; }
}

export async function changePassword(_previous: State, form: FormData): Promise<State> {
  const locale = localeOf(form);
  const t = await getTranslations({ locale, namespace: "staff" });
  const session = await getSession();
  if (!session) redirect(`/${locale}/sign-in`);
  if (form.get("newPassword") !== form.get("confirmPassword")) return { message: t("passwordMismatch") };
  try {
    await createApiClient({ token: session.token }).post("/auth/password/change", {
      currentPassword: String(form.get("currentPassword") ?? ""), newPassword: String(form.get("newPassword") ?? ""),
    });
  } catch { return { message: t("passwordError") }; }
  (await cookies()).delete("betna_session");
  redirect(`/${locale}/sign-in?passwordChanged=1`);
}
