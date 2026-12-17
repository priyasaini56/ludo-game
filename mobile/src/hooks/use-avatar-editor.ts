import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert } from 'react-native';

import { removeAvatar, uploadAvatar, useAvatarUrl } from '@/services/avatar-service';

/** Picking, uploading and removing the player's own picture, with one upload at a time. */
export function useAvatarEditor(userId: string) {
  const hasPhoto = useAvatarUrl(userId) !== null;
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<unknown>, failTitle: string) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      Alert.alert(failTitle, error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    await run(() => uploadAvatar(asset), "Couldn't update your photo");
  }

  function open() {
    if (busy) return;
    if (!hasPhoto) {
      void choosePhoto();
      return;
    }
    Alert.alert('Profile photo', undefined, [
      { text: 'Choose a new photo', onPress: () => void choosePhoto() },
      { text: 'Remove photo', style: 'destructive', onPress: () => void run(removeAvatar, "Couldn't remove your photo") },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return { busy, hasPhoto, open };
}
