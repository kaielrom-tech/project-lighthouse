import { requireProfile } from "@/lib/profile/auth";
import AccountSettingsForm from "./AccountSettingsForm";
import AppearanceSettings from "../components/AppearanceSettings";
import AppHeader from "../components/AppHeader";
import styles from "./account.module.css";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const profile = await requireProfile();
  return (
    <AppHeader>
      <AccountSettingsForm profile={profile} />
      <div className={styles.appearanceWrap}>
        <AppearanceSettings />
      </div>
    </AppHeader>
  );
}
