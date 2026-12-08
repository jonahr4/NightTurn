// Browser preview only.
export async function shareText(name: string, content: string, mimeType: string, _uti: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mimeType }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
export const pickText = (_types: string[]) =>
  new Promise<string | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => resolve(input.files?.[0] ? input.files[0].text() : null);
    input.oncancel = () => resolve(null);
    input.click();
  });
