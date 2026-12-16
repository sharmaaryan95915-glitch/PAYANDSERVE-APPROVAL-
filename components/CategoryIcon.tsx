import {
  Briefcase,
  Landmark,
  UserCheck,
  Handshake,
  UserRound,
  GraduationCap,
  Coffee,
  CircleHelp,
  type LucideProps,
} from "lucide-react";
import type { CategorySlug } from "@/lib/categories";

const ICONS: Record<CategorySlug, React.ComponentType<LucideProps>> = {
  interview: Briefcase,
  "ldp-customer": Landmark,
  "interviewer-hr": UserCheck,
  "business-partner": Handshake,
  general: UserRound,
  "job-seeker": GraduationCap,
  "employee-guest": Coffee,
  other: CircleHelp,
};

export function CategoryIcon({ slug, ...props }: { slug: CategorySlug } & LucideProps) {
  const Icon = ICONS[slug] ?? CircleHelp;
  return <Icon aria-hidden {...props} />;
}
