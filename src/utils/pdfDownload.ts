import { Alert } from 'react-native';
import {
  saveDocuments,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import { apiClient } from '../services/apiClient';
import { getApiBaseUrl } from '../services/apiConfig';

const blobToDataUri = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read PDF data'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read PDF stream'));
    reader.readAsDataURL(blob);
  });

/**
 * Downloads an authenticated PDF from the backend and prompts the user to save it.
 * Returns true if the PDF was saved or user cancelled the save picker, false if fallback is needed.
 */
export const downloadAuthenticatedPdf = async (
  endpointPath: string,
  fileName: string
): Promise<boolean> => {
  const token = apiClient.getToken();
  if (!token) {
    return false;
  }

  try {
    const baseUrl = getApiBaseUrl();
    const res = await fetch(`${baseUrl}${endpointPath}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Client-Type': 'mobile',
        Accept: 'application/pdf',
      },
    });

    if (!res.ok) {
      return false;
    }

    const blob = await res.blob();
    const dataUri = await blobToDataUri(blob);
    const result = await saveDocuments({
      sourceUris: [dataUri],
      fileName,
      mimeType: 'application/pdf',
    });

    if (result && result.length > 0) {
      Alert.alert(
        'PDF Saved',
        `Saved ${result[0]?.name || fileName} to your device.`
      );
    }
    return true;
  } catch (err: any) {
    if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
      return true;
    }
    return false;
  }
};
