import type { WifiSecurityValue } from '@flavorview/utils/schemas/restaurant-wifi.schema';
import { remountMenuQr } from '../init-menu-qrs';
import { buildWifiQrPayload } from '../wifi-qr-payload';

// Typing redraws the test QR once the owner pauses, not on every key
const INPUT_SETTLE_MS = 300;

const PASSWORD_TOGGLE_LABELS = { SHOW: 'Mostrar contraseña', HIDE: 'Ocultar contraseña' } as const;

const SECURITIES: readonly WifiSecurityValue[] = ['WPA', 'WEP', 'NONE'];

type StudioParts = {
  ssid: HTMLInputElement;
  password: HTMLInputElement;
  passwordField: HTMLElement;
  passwordToggle: HTMLButtonElement;
  security: HTMLSelectElement;
  hidden: HTMLInputElement;
  qr: HTMLElement;
  empty: HTMLElement | null;
};

const byId = <TElement extends HTMLElement>(id: string | undefined, type: new () => TElement): TElement | null => {
  const element = id ? document.getElementById(id) : null;
  return element instanceof type ? element : null;
};

const findParts = (root: HTMLElement): StudioParts | undefined => {
  const { ssid, password, passwordField, passwordToggle, security, hidden, qr } = root.dataset;
  const parts = {
    ssid: byId(ssid, HTMLInputElement),
    password: byId(password, HTMLInputElement),
    passwordField: byId(passwordField, HTMLElement),
    passwordToggle: byId(passwordToggle, HTMLButtonElement),
    security: byId(security, HTMLSelectElement),
    hidden: byId(hidden, HTMLInputElement),
    qr: byId(qr, HTMLElement),
  };
  if (Object.values(parts).some((part) => part === null)) return undefined;
  return {
    ...(parts as { [Key in keyof typeof parts]: NonNullable<(typeof parts)[Key]> }),
    empty: root.querySelector<HTMLElement>('[data-wifi-empty]'),
  };
};

const readSecurity = (select: HTMLSelectElement): WifiSecurityValue =>
  SECURITIES.find((security) => security === select.value) ?? 'WPA';

const debounce = (callback: () => void): (() => void) => {
  let timer: number | undefined;
  return () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(callback, INPUT_SETTLE_MS);
  };
};

// Live test QR of the network being typed, and the password field only for networks that have one
const initWifiStudio = (root: HTMLElement, parts: StudioParts): void => {
  const { ssid, password, passwordField, passwordToggle, security, hidden, qr, empty } = parts;

  const renderQr = (): void => {
    const network = { ssid: ssid.value, password: password.value, security: readSecurity(security), hidden: hidden.checked };
    const hasNetwork = network.ssid !== '';
    qr.hidden = !hasNetwork;
    if (empty) empty.hidden = hasNetwork;
    if (!hasNetwork) return;
    const payload = buildWifiQrPayload(network);
    if (qr.dataset.menuUrl === payload) return;
    qr.dataset.menuUrl = payload;
    remountMenuQr(qr);
  };
  const renderQrLater = debounce(renderQr);

  const renderSecurity = (): void => {
    passwordField.hidden = readSecurity(security) === 'NONE';
    renderQr();
  };

  passwordToggle.addEventListener('click', () => {
    const isShown = password.type === 'text';
    password.type = isShown ? 'password' : 'text';
    passwordToggle.setAttribute('aria-pressed', String(!isShown));
    passwordToggle.setAttribute('aria-label', isShown ? PASSWORD_TOGGLE_LABELS.SHOW : PASSWORD_TOGGLE_LABELS.HIDE);
  });
  ssid.addEventListener('input', renderQrLater);
  password.addEventListener('input', renderQrLater);
  security.addEventListener('change', renderSecurity);
  hidden.addEventListener('change', renderQr);

  root.querySelectorAll<HTMLElement>('[data-needs-js]').forEach((element) => {
    element.hidden = false;
  });
  renderSecurity();
};

export const initWifiStudios = (): void => {
  document.querySelectorAll<HTMLElement>('[data-wifi-studio]').forEach((root) => {
    const parts = findParts(root);
    if (parts) initWifiStudio(root, parts);
  });
};
