const TITLE_GRADIENTS = [
  'linear-gradient(135deg, #271316 0%, #18181b 55%, #5c0c14 100%)',
  'linear-gradient(135deg, #1f1f24 0%, #18181b 55%, #4a1017 100%)',
  'linear-gradient(135deg, #2e1115 0%, #18181b 55%, #27272a 100%)',
  'linear-gradient(135deg, #1c1c21 0%, #141417 55%, #660d16 100%)',
  'linear-gradient(135deg, #291619 0%, #18181b 55%, #3f1319 100%)',
  'linear-gradient(135deg, #232329 0%, #151518 55%, #520f16 100%)',
] as const;

export function getTitleGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % TITLE_GRADIENTS.length;
  return TITLE_GRADIENTS[index];
}
