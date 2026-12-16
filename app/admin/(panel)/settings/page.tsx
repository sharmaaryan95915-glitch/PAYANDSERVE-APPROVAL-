import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/admin/PageHeader";
import { SettingsPanel } from "@/components/admin/SettingsPanel";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase } = await requireAdmin();
  const [{ data: settings }, { data: departments }] = await Promise.all([
    supabase.from("app_settings").select("photo_required").eq("id", 1).maybeSingle(),
    supabase.from("departments").select("id, name, is_active").order("name"),
  ]);
  return (
    <>
      <PageHeader title="Settings" description="Control what visitors see at the check-in kiosk." />
      <SettingsPanel photoRequired={settings?.photo_required ?? true} departments={departments ?? []} />
    </>
  );
}
