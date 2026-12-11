import { requireProfile } from "@/lib/profile/auth";
import AccountSettingsForm from "./AccountSettingsForm";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const profile = await requireProfile();
  return <AccountSettingsForm profile={profile} />;
}
