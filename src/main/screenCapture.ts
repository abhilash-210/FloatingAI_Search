import { desktopCapturer, screen, type BrowserWindow } from 'electron';

export interface ScreenCaptureResult {
  dataUrl: string;
  width: number;
  height: number;
}

const MAX_CAPTURE_WIDTH = 1600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function captureActiveScreen(win: BrowserWindow): Promise<ScreenCaptureResult> {
  const targetDisplay = screen.getDisplayMatching(win.getBounds());
  const { width, height } = targetDisplay.size;
  const scaleFactor = targetDisplay.scaleFactor || 1;
  const rawWidth = Math.round(width * scaleFactor);
  const rawHeight = Math.round(height * scaleFactor);

  const thumbWidth = Math.min(rawWidth, MAX_CAPTURE_WIDTH);
  const thumbHeight = Math.max(1, Math.round((rawHeight * thumbWidth) / rawWidth));

  const previousOpacity = win.getOpacity();
  const wasVisible = win.isVisible();

  try {
    // Temporarily make FloatAI invisible so it does not obstruct the captured screen content.
    if (wasVisible) {
      win.setOpacity(0);
      await sleep(90);
    }

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: thumbWidth, height: thumbHeight }
    });

    if (sources.length === 0) {
      throw new Error('No screen sources were returned by Windows.');
    }

    const matchedSource =
      sources.find((s) => s.display_id === String(targetDisplay.id)) ?? sources[0];

    const jpegBuffer = matchedSource.thumbnail.toJPEG(85);
    if (!jpegBuffer || jpegBuffer.length === 0) {
      throw new Error('Captured screen thumbnail was empty.');
    }

    const size = matchedSource.thumbnail.getSize();
    return {
      dataUrl: `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`,
      width: size.width,
      height: size.height
    };
  } finally {
    if (wasVisible) {
      win.setOpacity(previousOpacity);
    }
  }
}
