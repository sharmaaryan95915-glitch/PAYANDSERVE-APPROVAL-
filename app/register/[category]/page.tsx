import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CATEGORY_MAP, isCategorySlug } from "@/lib/categories";
import { getPublicConfig } from "@/lib/public-config";
import { RegistrationFlow } from "@/components/register/RegistrationFlow";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  return { title: isCategorySlug(category) ? CATEGORY_MAP[category].name : "Register" };
}

export default async function RegisterPage({ params }: Props) {
  const { category } = await params;
  if (!isCategorySlug(category)) notFound();
  const config = await getPublicConfig();
  return <RegistrationFlow category={category} departments={config.departments} photoRequired={config.photoRequired} configured={config.configured} />;
}
