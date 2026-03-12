/**
 * Utility for loading data from the Instagram archive JSON files.
 */

// We now get the active profile from localStorage
export const getBasePath = () => {
  const activeProfile = localStorage.getItem('active_profile');
  return activeProfile ? `../profiles/${activeProfile}` : '';
};

/**
 * Instagram/Facebook archives often use an incorrect encoding where 
 * UTF-8 bytes are interpreted as Latin-1 characters.
 * This function fixes that to correctly display emojis and special characters.
 */
export const decodeString = (str) => {
  if (!str || typeof str !== 'string') return str;
  try {
    const uint8 = new Uint8Array(str.split('').map(c => c.charCodeAt(0)));
    return new TextDecoder('utf-8').decode(uint8);
  } catch (e) {
    return str;
  }
};

export const fetchData = async (filePath) => {
  const basePath = getBasePath();
  if (!basePath) return null;

  try {
    const response = await fetch(`${basePath}/${filePath}`);
    const contentType = response.headers.get("content-type");
    
    if (!response.ok) {
      throw new Error(`Failed to load ${filePath}: ${response.statusText}`);
    }
    
    // Vite SPA fallback returns HTML for missing files instead of a 404
    if (contentType && contentType.includes("text/html")) {
      throw new Error(`Received HTML fallback (file likely missing)`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.warn(`Could not load ${filePath}: ${error.message}`);
    return null;
  }
};

export const fetchManifest = async () => {
  const basePath = getBasePath();
  if (!basePath) return [];

  try {
    const response = await fetch(`${basePath}/manifest.json`);
    if (!response.ok) return [];
    const text = await response.text();
    return text.split('\n').filter(line => line.trim() !== '');
  } catch (error) {
    console.error('Error loading manifest:', error);
    return [];
  }
};

export const fetchProfilesList = async () => {
  try {
    const response = await fetch('../profiles/profiles.json');
    if (!response.ok) return [];
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error loading profiles list:', error);
    return [];
  }
};

export const getConversationId = (path) => {
  const parts = path.split('/');
  return parts[parts.length - 2];
};

