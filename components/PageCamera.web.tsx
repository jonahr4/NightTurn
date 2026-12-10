// Browser preview only: a still of a page stands in for the camera (see lib/reader.web.ts).
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet } from 'react-native';

export type PageCameraHandle = { capture(): Promise<string> };
const PAGE = require('../assets/preview/page.jpg');
export const useCameraAccess = () => [{ granted: true, canAskAgain: true }, async () => ({ granted: true })] as const;

export const PageCamera = forwardRef<PageCameraHandle>(function PageCamera(_, ref) {
  useImperativeHandle(ref, () => ({ capture: async () => Asset.fromModule(PAGE).uri }));
  return <Image source={PAGE} style={StyleSheet.absoluteFill} contentFit="cover" />;
});
