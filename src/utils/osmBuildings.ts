import L from 'leaflet';

export interface OSMBuildingsInstance extends L.Layer {
  load: (url?: string) => OSMBuildingsInstance;
  date: (date: Date) => OSMBuildingsInstance;
  style: (styles: Record<string, string | number>) => OSMBuildingsInstance;
  each?: (callback: (data: unknown) => void) => void;
}

type OSMBuildingsConstructor = new (map: L.Map) => OSMBuildingsInstance;

declare global {
  interface Window {
    L?: typeof L;
    OSMBuildings?: OSMBuildingsConstructor;
  }
}

const OSMBUILDINGS_SCRIPT_URLS = [
  'https://cdn.osmbuildings.org/classic/0.2.2b/OSMBuildings-Leaflet.js',
  'https://cdn.jsdelivr.net/npm/osmbuildings@0.2.0-b/dist/OSMBuildings-Leaflet.min.js',
];

export const OSMBUILDINGS_DATA_URL =
  'https://{s}.data.osmbuildings.org/0.2/59fcc2e8/tile/{z}/{x}/{y}.json';

let loadPromise: Promise<OSMBuildingsConstructor> | null = null;

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (window.OSMBuildings) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(script);
  });
}

/**
 * Lazily exposes Leaflet on window.L and loads the OSMBuildings-Leaflet plugin once.
 */
export function loadOSMBuildings(): Promise<OSMBuildingsConstructor> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OSMBuildings requires a browser environment.'));
  }

  // OSMBuildings classic plugin expects global window.L
  if (!window.L) {
    window.L = L;
  }

  if (window.OSMBuildings) {
    return Promise.resolve(window.OSMBuildings);
  }

  if (!loadPromise) {
    loadPromise = (async () => {
      let lastError: unknown;
      for (const url of OSMBUILDINGS_SCRIPT_URLS) {
        try {
          await injectScript(url);
          if (window.OSMBuildings) {
            return window.OSMBuildings;
          }
        } catch (err) {
          lastError = err;
        }
      }
      loadPromise = null;
      throw lastError ?? new Error('Unable to load 3D buildings layer.');
    })();
  }

  return loadPromise;
}
