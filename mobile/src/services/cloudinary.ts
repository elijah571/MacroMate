import * as ImagePicker from 'expo-image-picker';
import { api, type UploadResource, type UploadSignature } from './api';
import { getAccessToken } from './authTokens';
import { store } from './store';

/**
 * Gets a signature through the shared API client. The client owns token refresh:
 * refresh tokens are single-use, so a second refresh path here could reuse one
 * and make the server sign the user out of every session.
 */
async function requestSignature(resource: UploadResource): Promise<UploadSignature> {
  const result = await store.dispatch(
    api.endpoints.createUploadSignature.initiate(resource, { track: false }),
  );
  if (result.data) return result.data;

  const error = result.error;
  if (error && 'status' in error) {
    if (error.status === 401) throw new Error('Your session expired. Sign in again to upload an image.');
    if (error.status === 'FETCH_ERROR') throw new Error('Could not reach the server. Check your connection and try again.');
    const message = (error.data as { message?: string } | undefined)?.message;
    if (message) throw new Error(message);
  }
  throw new Error('Could not prepare image upload.');
}

export async function chooseAndUploadImage(resource: UploadResource): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Allow photo library access to choose an image.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.85,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (!(await getAccessToken())) throw new Error('Sign in before uploading an image.');
  const signed = await requestSignature(resource);

  const form = new FormData();
  form.append('file', { uri: asset.uri, name: asset.fileName ?? 'upload.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', signed.timestamp);
  form.append('folder', signed.folder);
  form.append('signature', signed.signature);
  const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const uploaded = await uploadResponse.json() as { secure_url?: string; error?: { message?: string } };
  if (!uploadResponse.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message ?? 'Cloudinary image upload failed.');
  return uploaded.secure_url;
}
