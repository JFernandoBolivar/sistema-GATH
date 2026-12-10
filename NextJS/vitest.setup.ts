import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// `@/lib/utils` (cn) arrastra el cliente HTTP legado y con él `next-auth`, que no resuelve en jsdom.
// Ningún test de UI necesita red: se sustituye por un módulo vacío.
vi.mock("@/lib/api-client", () => ({ apiFetch: vi.fn(), refreshTokens: vi.fn() }));

// Radix ScrollArea (usada por Table/DialogContent) observa el tamaño del viewport.
class ResizeObserverFalso {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!("ResizeObserver" in globalThis)) {
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverFalso,
    configurable: true,
    writable: true,
  });
}

// Radix Select/Popover usan Pointer Capture y scrollIntoView, que jsdom no implementa.
if (!Element.prototype.hasPointerCapture) {
  Object.defineProperty(Element.prototype, "hasPointerCapture", {
    value: () => false,
    configurable: true,
  });
}
if (!Element.prototype.setPointerCapture) {
  Object.defineProperty(Element.prototype, "setPointerCapture", {
    value: () => undefined,
    configurable: true,
  });
}
if (!Element.prototype.releasePointerCapture) {
  Object.defineProperty(Element.prototype, "releasePointerCapture", {
    value: () => undefined,
    configurable: true,
  });
}
if (!HTMLElement.prototype.scrollIntoView) {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    value: () => undefined,
    configurable: true,
  });
}
