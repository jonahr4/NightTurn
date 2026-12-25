// Scan the barcode on the back of a book. The camera only reads; nothing is recorded or kept.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button } from '../components/controls';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { haptic } from '../lib/haptics';
import { readBarcode } from '../lib/isbn';
import { putScanned } from '../lib/scanned';
import { radius, space, useColors } from '../theme';

export default function Scan() {
  const c = useColors();
  const router = useRouter();
  const [permission, ask] = useCameraPermissions();
  const [problem, setProblem] = useState('');
  const done = useRef(false);

  const onScan = ({ data }: { data: string }) => {
    if (done.current) return;
    const r = readBarcode(data);
    if ('problem' in r) {
      setProblem(r.problem);
      return;
    }
    done.current = true;
    haptic.tap();
    putScanned(r.isbn);
    router.back();
  };

  if (!permission) return <Sheet title="Scan a barcode" />;
  if (!permission.granted) {
    return (
      <Sheet title="Scan a barcode">
        <Text>The camera reads the barcode on the back of a book to find its edition and page count. Nothing is recorded or kept, and nothing leaves the device except the ISBN looked up in Open Library and Google Books.</Text>
        {permission.canAskAgain ? <Button kind="primary" title="Allow the camera" onPress={ask} /> : <Button title="Open Settings to allow the camera" onPress={() => Linking.openSettings()} />}
        <Text variant="caption">Or type the ISBN into the search instead.</Text>
      </Sheet>
    );
  }
  return (
    <Sheet title="Scan a barcode" subtitle="The one on the back that starts with 978 or 979">
      <View style={{ aspectRatio: 3 / 4, borderRadius: radius.panel, overflow: 'hidden', backgroundColor: '#000' }}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a'] }} onBarcodeScanned={onScan} />
        <View pointerEvents="none" style={{ position: 'absolute', left: '12%', right: '12%', top: '38%', height: '24%', borderWidth: 2, borderColor: c.accent, borderRadius: radius.control }} />
      </View>
      <Text color={problem ? 'bad' : 'dim'} accessibilityLiveRegion="polite">
        {problem || 'Hold the book flat and fill the box with the barcode.'}
      </Text>
    </Sheet>
  );
}
