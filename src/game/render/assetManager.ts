import { allAssetSources } from './assetManifest';

const cache = new Map<string, HTMLImageElement>();
let preloadPromise: Promise<void> | null = null;

const loadImage = (src: string) => {
  const existing = cache.get(src);
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      cache.set(src, image);
      resolve(image);
    };
    image.onerror = () => reject(new Error(`Failed to load asset: ${src}`));
    image.src = src;
  });
};

export const preloadVisualAssets = () => {
  if (!preloadPromise) {
    preloadPromise = Promise.all(allAssetSources.map((src) => loadImage(src))).then(() => undefined);
  }
  return preloadPromise;
};

export const getVisualAsset = (src: string) => cache.get(src) ?? null;
