/**
 * @file study-icons.ts
 * @description Los íconos de lucide que la app dibuja para cada nombre de INFOGRAPHIC_ICONS.
 * Los usan la infografía, las diapositivas y el PNG que se manda al .pptx (slide-icons.ts).
 */

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FlaskConical,
  Globe,
  Lightbulb,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { InfographicIcon } from '@shared/presentation';

export const ICON_COMPONENTS: Record<InfographicIcon, LucideIcon> = {
  book: BookOpen,
  clock: Clock,
  chart: BarChart3,
  idea: Lightbulb,
  target: Target,
  people: Users,
  globe: Globe,
  check: CheckCircle2,
  warning: AlertTriangle,
  calendar: Calendar,
  money: Wallet,
  science: FlaskConical,
};
