import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';
const DISABLED_KEY = 'ludo-arena:vibration-off';

/** Players can switch vibration off; the choice is saved on the device. */
let enabled = true;
const listeners = new Set<() => void>();

void AsyncStorage.getItem(DISABLED_KEY).then(
  (saved) => saved === '1' && applyEnabled(false),
  () => undefined,
);

function applyEnabled(next: boolean): void {
  enabled = next;
  listeners.forEach((listener) => listener());
}

export function setVibrationEnabled(next: boolean): void {
  applyEnabled(next);
  void AsyncStorage.setItem(DISABLED_KEY, next ? '0' : '1').catch(() => undefined);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether vibration is on; re-renders when it changes. */
export function useVibrationEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => enabled);
}

const canVibrate = () => isSupported && enabled;

export function tapFeedback(): void {
  if (canVibrate()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function errorFeedback(): void {
  if (canVibrate()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

export function successFeedback(): void {
  if (canVibrate()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
