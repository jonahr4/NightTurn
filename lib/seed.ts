// The owner's own library, bundled so a first launch already has their history.
// Public builds set EXPO_PUBLIC_INCLUDE_SEED=0 (see eas.json) so nobody else gets it;
// Metro then drops these requires from the bundle.
export function seedLibrary(): unknown | null {
  if (process.env.EXPO_PUBLIC_INCLUDE_SEED !== '0') return require('../seed/library.json');
  return null;
}

export function seedCovers(): Record<string, number> {
  if (process.env.EXPO_PUBLIC_INCLUDE_SEED !== '0')
    return {
      '8407136': require('../seed/covers/ol-8407136.jpg'),
      '8312736': require('../seed/covers/ol-8312736.jpg'),
      '15180063': require('../seed/covers/ol-15180063.jpg'),
    };
  return {};
}
