import { api } from '../api/api';
import { store } from '../app/store';

const MAX_BYTES = 10 * 1024 * 1024;

/** Sends a photo straight to Cloudinary with a signature from the API. */
export async function uploadPhoto(file: File, resource: 'meal' | 'recipe'): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > MAX_BYTES) throw new Error('That photo is over 10 MB. Choose a smaller one.');
  const signed = await store.dispatch(api.endpoints.uploadSignature.initiate(resource, { track: false })).unwrap();
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', signed.timestamp);
  form.append('folder', signed.folder);
  form.append('signature', signed.signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, { method: 'POST', body: form });
  const body = (await response.json().catch(() => ({}))) as { secure_url?: string };
  if (!response.ok || !body.secure_url) throw new Error('The photo did not upload. Try again.');
  return body.secure_url;
}
