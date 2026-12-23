export function download(name: string, body: string, mime = 'text/csv') {
  const url = URL.createObjectURL(new Blob([body], { type: mime })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
