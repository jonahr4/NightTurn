// How far the keyboard reaches up from the bottom of the screen. KeyboardAvoidingView
// measures from the wrong origin inside an iOS sheet; a sheet's bottom edge is the
// screen's bottom edge on iPhone, so the keyboard's height is all that is needed.
import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const sub = Keyboard.addListener('keyboardWillChangeFrame', (e) => {
      Keyboard.scheduleLayoutAnimation(e);
      setHeight(Math.max(0, Dimensions.get('screen').height - e.endCoordinates.screenY));
    });
    return () => sub.remove();
  }, []);
  return height;
}
