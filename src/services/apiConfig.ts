/**
 * Global API Configuration
 * 
 * Live Backend: https://api.jansevaarogyam.com/api/v1
 * Fallback Mirror: https://sevaarogyam.onrender.com/api/v1
 */

export const LIVE_BACKEND_URL = 'https://api.jansevaarogyam.com/api/v1';
export const FALLBACK_BACKEND_URL = 'https://sevaarogyam.onrender.com/api/v1';

export const API_CONFIG = {
  BASE_URL: LIVE_BACKEND_URL,
  TIMEOUT_MS: 20000,
  HEADERS: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
};

/**
 * Allows dynamic override of API Base URL at runtime if needed
 */
let customBaseUrl: string | null = null;

export const setCustomApiBaseUrl = (url: string) => {
  customBaseUrl = url.replace(/\/$/, '');
};

export const getApiBaseUrl = (): string => {
  return customBaseUrl || API_CONFIG.BASE_URL;
};
