import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import type { Department } from "@/lib/types";
import { PageHeader } from "@/components/admin/PageHeader";
import { SettingsPanel } from "@/components/admin/SettingsPanel";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdmin();
  const [settings, departments] = await Promise.all([
    one<{ photo_required: boolean }>("select photo_required from app_settings where id = 1"),
    query<Department>("select id, name, is_active from departments order by name").then((r) => r.rows),
  ]);
  return (
    <>
      <PageHeader title="Settings" description="Control what visitors see at the check-in kiosk." />
      <SettingsPanel photoRequired={settings?.photo_required ?? true} departments={departments} />
    </>
  );
}
