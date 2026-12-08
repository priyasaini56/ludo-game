import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export function tapFeedback(): void {
  if (isSupported) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function errorFeedback(): void {
  if (isSupported) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

export function successFeedback(): void {
  if (isSupported) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
