import AlertCircle from '@lucide/astro/icons/circle-alert';
import CheckCircle from '@lucide/astro/icons/circle-check';
import ChevronDown from '@lucide/astro/icons/chevron-down';
import ChevronLeft from '@lucide/astro/icons/chevron-left';
import ChevronRight from '@lucide/astro/icons/chevron-right';
import Home from '@lucide/astro/icons/house';
import Inbox from '@lucide/astro/icons/inbox';
import Info from '@lucide/astro/icons/info';
import Loader from '@lucide/astro/icons/loader-circle';
import LogOut from '@lucide/astro/icons/log-out';
import Store from '@lucide/astro/icons/store';
import Tag from '@lucide/astro/icons/tag';
import AlertTriangle from '@lucide/astro/icons/triangle-alert';
import Users from '@lucide/astro/icons/users';

export const ICON_REGISTRY = {
  'alert-circle': AlertCircle,
  'alert-triangle': AlertTriangle,
  'check-circle': CheckCircle,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  home: Home,
  inbox: Inbox,
  info: Info,
  loader: Loader,
  'log-out': LogOut,
  store: Store,
  tag: Tag,
  users: Users,
} as const;

export type IconName = keyof typeof ICON_REGISTRY;
