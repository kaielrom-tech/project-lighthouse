import AccessGateForm from "./AccessGateForm";
import { safeNextPath } from "@/lib/access/token";
import styles from "./access.module.css";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function AccessPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <p className={styles.eyebrow}>Project Lighthouse</p>
        <h1 className={styles.title}>Private access</h1>
        <p className={styles.lead}>
          Enter the access code to continue. This device will be remembered so
          you will not need to enter it again.
        </p>
        <AccessGateForm nextPath={nextPath} />
      </div>
    </main>
  );
}
