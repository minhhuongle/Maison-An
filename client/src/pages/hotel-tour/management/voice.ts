type Result = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
export type LocalRecognition = {
  processLocally: boolean; lang: string; onresult: ((event: Result) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start: () => void; abort: () => void; stop: () => void;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => LocalRecognition;
  webkitSpeechRecognition?: new () => LocalRecognition;
};
export function onDeviceRecognition() {
  const browser = window as RecognitionWindow;
  const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  if (!Constructor) return undefined;
  const recognition = new Constructor();
  if (!('processLocally' in recognition)) return undefined;
  recognition.processLocally = true;
  return recognition;
}
