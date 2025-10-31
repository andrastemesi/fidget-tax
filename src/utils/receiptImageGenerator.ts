import { captureRef } from 'react-native-view-shot';
import { RefObject } from 'react';
import { File, Directory, Paths } from 'expo-file-system';

interface GenerateReceiptImageOptions {
  format?: 'png' | 'jpg';
  quality?: number;
  result?: 'tmpfile' | 'base64' | 'data-uri';
}

/**
 * Capture a receipt view component as an image file
 * @param viewRef - React ref to the ReceiptView component
 * @param options - Image generation options
 * @returns Promise resolving to the image file path or base64 string
 */
export async function generateReceiptImage(
  viewRef: RefObject<any>,
  options: GenerateReceiptImageOptions = {}
): Promise<string> {
  try {
    const {
      format = 'png',
      quality = 1.0,
      result = 'tmpfile',
    } = options;

    if (!viewRef.current) {
      throw new Error('Receipt view ref is null. Make sure the component is mounted.');
    }

    const tempUri = await captureRef(viewRef, {
      format,
      quality,
      result,
    });

    // Copy to a file with a better name using new File API
    const filename = generateReceiptFilename();
    const cacheDir = new Directory(Paths.cache);
    const sourceFile = new File(tempUri);
    const destinationFile = new File(cacheDir, filename);

    // Copy file to new location with better name
    await sourceFile.copy(destinationFile);

    console.log('📝 Receipt saved as:', filename);

    return destinationFile.uri;
  } catch (error) {
    console.error('❌ Error generating receipt image:', error);
    throw new Error('Failed to generate receipt image');
  }
}

/**
 * Generate filename for receipt with timestamp
 */
export function generateReceiptFilename(): string {
  const timestamp = new Date().getTime();
  return `fidget_tax_receipt_${timestamp}.png`;
}
