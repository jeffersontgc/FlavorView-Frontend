import ArrowDown from '@lucide/astro/icons/arrow-down';
import ArrowLeft from '@lucide/astro/icons/arrow-left';
import ArrowUp from '@lucide/astro/icons/arrow-up';
import Eye from '@lucide/astro/icons/eye';
import EyeOff from '@lucide/astro/icons/eye-off';
import ImagePlus from '@lucide/astro/icons/image-plus';
import Pencil from '@lucide/astro/icons/pencil';
import Rotate3d from '@lucide/astro/icons/rotate-3d';
import Trash from '@lucide/astro/icons/trash';
import X from '@lucide/astro/icons/x';
import AlertCircle from '@lucide/astro/icons/circle-alert';
import Ban from '@lucide/astro/icons/ban';
import Box from '@lucide/astro/icons/box';
import Check from '@lucide/astro/icons/check';
import CheckCircle from '@lucide/astro/icons/circle-check';
import ChevronDown from '@lucide/astro/icons/chevron-down';
import ChevronLeft from '@lucide/astro/icons/chevron-left';
import ChevronRight from '@lucide/astro/icons/chevron-right';
import Copy from '@lucide/astro/icons/copy';
import Download from '@lucide/astro/icons/download';
import ExternalLink from '@lucide/astro/icons/external-link';
import Home from '@lucide/astro/icons/house';
import ImageIcon from '@lucide/astro/icons/image';
import ImageOff from '@lucide/astro/icons/image-off';
import Inbox from '@lucide/astro/icons/inbox';
import Info from '@lucide/astro/icons/info';
import LayoutGrid from '@lucide/astro/icons/layout-grid';
import Loader from '@lucide/astro/icons/loader-circle';
import LogOut from '@lucide/astro/icons/log-out';
import Plus from '@lucide/astro/icons/plus';
import Printer from '@lucide/astro/icons/printer';
import QrCode from '@lucide/astro/icons/qr-code';
import Sparkles from '@lucide/astro/icons/sparkles';
import Store from '@lucide/astro/icons/store';
import Tag from '@lucide/astro/icons/tag';
import AlertTriangle from '@lucide/astro/icons/triangle-alert';
import Users from '@lucide/astro/icons/users';
import UtensilsCrossed from '@lucide/astro/icons/utensils-crossed';
import Bell from '@lucide/astro/icons/bell';
import Images from '@lucide/astro/icons/images';
import RotateCcw from '@lucide/astro/icons/rotate-ccw';
import Camera from '@lucide/astro/icons/camera';
import CameraOff from '@lucide/astro/icons/camera-off';
import CircleHelp from '@lucide/astro/icons/circle-question-mark';
import Flashlight from '@lucide/astro/icons/flashlight';
import FlashlightOff from '@lucide/astro/icons/flashlight-off';
import Hand from '@lucide/astro/icons/hand';
import Move3d from '@lucide/astro/icons/move-3d';
import RefreshCw from '@lucide/astro/icons/refresh-cw';
import RotateCw from '@lucide/astro/icons/rotate-cw';
import ScanEye from '@lucide/astro/icons/scan-eye';
import ScanLine from '@lucide/astro/icons/scan-line';
import Smartphone from '@lucide/astro/icons/smartphone';
import Square from '@lucide/astro/icons/square';
import Sun from '@lucide/astro/icons/sun';
import Undo2 from '@lucide/astro/icons/undo-2';
import Wifi from '@lucide/astro/icons/wifi';
import WifiOff from '@lucide/astro/icons/wifi-off';
import Crosshair from '@lucide/astro/icons/crosshair';
import ImageUp from '@lucide/astro/icons/image-up';
import LinkIcon from '@lucide/astro/icons/link';
import Zap from '@lucide/astro/icons/zap';
import ZapOff from '@lucide/astro/icons/zap-off';
import ZoomIn from '@lucide/astro/icons/zoom-in';
import ZoomOut from '@lucide/astro/icons/zoom-out';

export const ICON_REGISTRY = {
  'arrow-down': ArrowDown,
  'arrow-left': ArrowLeft,
  'arrow-up': ArrowUp,
  'eye': Eye,
  'eye-off': EyeOff,
  'image-plus': ImagePlus,
  'pencil': Pencil,
  'rotate-3d': Rotate3d,
  'trash': Trash,
  'x': X,
  'alert-circle': AlertCircle,
  'alert-triangle': AlertTriangle,
  ban: Ban,
  box: Box,
  check: Check,
  'check-circle': CheckCircle,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  copy: Copy,
  download: Download,
  'external-link': ExternalLink,
  home: Home,
  image: ImageIcon,
  'image-off': ImageOff,
  inbox: Inbox,
  info: Info,
  'layout-grid': LayoutGrid,
  loader: Loader,
  'log-out': LogOut,
  plus: Plus,
  printer: Printer,
  'qr-code': QrCode,
  sparkles: Sparkles,
  store: Store,
  tag: Tag,
  users: Users,
  'utensils-crossed': UtensilsCrossed,
  'bell': Bell,
  'camera': Camera,
  'camera-off': CameraOff,
  'circle-help': CircleHelp,
  'flashlight': Flashlight,
  'flashlight-off': FlashlightOff,
  'hand': Hand,
  'images': Images,
  'move-3d': Move3d,
  'refresh-cw': RefreshCw,
  'rotate-ccw': RotateCcw,
  'rotate-cw': RotateCw,
  'scan-eye': ScanEye,
  'scan-line': ScanLine,
  'smartphone': Smartphone,
  'square': Square,
  'sun': Sun,
  'undo-2': Undo2,
  'wifi': Wifi,
  'wifi-off': WifiOff,
  crosshair: Crosshair,
  'image-up': ImageUp,
  link: LinkIcon,
  zap: Zap,
  'zap-off': ZapOff,
  'zoom-in': ZoomIn,
  'zoom-out': ZoomOut,
} as const;

export type IconName = keyof typeof ICON_REGISTRY;
