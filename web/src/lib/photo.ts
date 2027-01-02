/** Asks the photo host for a picture of the size it is shown at. */
export function sized(url: string, width: number): string {
  if (url.includes('images.unsplash.com')) return url.replace(/([?&]w=)\d+/, `$1${width}`);
  if (url.includes('res.cloudinary.com')) return url.replace('/upload/', `/upload/c_limit,w_${width},q_auto,f_auto/`);
  return url;
}

const unsplash = (id: string): string => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=75`;
export const PHOTOS = {
  jollof: unsplash('1665332195309-9d75071138f0'),
  skewers: unsplash('1664992960082-0ea299a9c53e'),
  poundedYam: unsplash('1604329760661-e71dc83f8f26'),
  friedRice: unsplash('1603133872878-684f208fb84b'),
  stew: unsplash('1603496987351-f84a3ba5ec85'),
  bowl: unsplash('1512621776951-a57141f2eefd'),
};
