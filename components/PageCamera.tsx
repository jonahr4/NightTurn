// The camera for photographing a page. The photo goes to the app's cache and is deleted as
// soon as its words are counted.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';

export type PageCameraHandle = { capture(): Promise<string> };
export const useCameraAccess = useCameraPermissions;

export const PageCamera = forwardRef<PageCameraHandle>(function PageCamera(_, ref) {
  const camera = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({
    capture: async () => {
      const photo = await camera.current?.takePictureAsync({ quality: 0.8, shutterSound: false });
      if (!photo?.uri) throw new Error('The camera did not take a photo. Try again.');
      return photo.uri;
    },
  }));
  return <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />;
});
