const TITLE_GRADIENTS = [
  'linear-gradient(135deg, #272212 0%, #17171a 55%, #3a2f08 100%)',
  'linear-gradient(135deg, #16222c 0%, #15171d 55%, #2d250d 100%)',
  'linear-gradient(135deg, #1f1a29 0%, #15151a 55%, #342909 100%)',
  'linear-gradient(135deg, #14261f 0%, #15181a 55%, #312a0a 100%)',
  'linear-gradient(135deg, #291b18 0%, #17161a 55%, #3b2d0a 100%)',
  'linear-gradient(135deg, #1b2129 0%, #141518 55%, #2b2408 100%)',
] as const;

export function getTitleGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % TITLE_GRADIENTS.length;
  return TITLE_GRADIENTS[index];
}
