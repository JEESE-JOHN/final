/**
 * Uploads an image file to the server
 * @param {File} file - The file to upload
 * @param {string} folder - The folder to store the file in (optional)
 * @returns {Promise<string>} The URL of the uploaded image
 */
export const uploadImage = async (file, folder = 'uploads') => {
  if (!file) return null;
  
  const formData = new FormData();
  formData.append('image', file);
  formData.append('folder', folder);

  const API_URL = import.meta.env.VITE_API_URL;
  const UPLOAD_ENDPOINT = import.meta.env.VITE_UPLOAD_ENDPOINT;
  
  try {
    console.log('Starting upload to:', `${API_URL}${UPLOAD_ENDPOINT}`);
    
    const response = await fetch(`${API_URL}${UPLOAD_ENDPOINT}`, {
      method: 'POST',
      body: formData,
      mode: 'cors'
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Upload failed');
    }

    const result = await response.json();
    return result.url;
  } catch (error) {
    console.error('Upload error:', error);
    throw error;
  }
};