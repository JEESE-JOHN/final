const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
console.log('Using API URL:', API_URL); // Add logging to debug the URL

export const api = {
  async uploadImage(file, folder = 'missing-persons') {
  if (!file) return null;
  
  // Validate folder parameter
  if (!['missing-persons', 'found-persons'].includes(folder)) {
    throw new Error('Invalid folder specified');
  }
  
  console.log('Uploading image to folder:', folder);
  const formData = new FormData();
  
  // Add folder first, then file
  formData.append('folder', folder);
  formData.append('image', file);

  // Log the FormData contents for debugging
  console.log('Upload details:', {
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size,
    folder: folder,
    formDataEntries: Array.from(formData.entries())
  });

  try {
    const response = await fetch(`${API_URL}/upload`, {
      method: 'POST',
      body: formData,
      mode: 'cors',
      credentials: 'include'
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Server error:', errorData);
      throw new Error(errorData.error || 'Upload failed');
    }

    const responseData = await response.json();
    console.log('Server response:', responseData);
    return responseData.url;
  } catch (error) {
    console.error('Upload error:', error);
    throw error;
  }
},

  async submitMissingPersonReport(formData) {
    const response = await fetch(`${API_URL}/api/missing-persons`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
      mode: 'cors',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('Failed to submit report');
    }

    return response.json();
  },

  async submitFoundPersonReport(formData) {
    console.log('Submitting found person report:', formData);
    const response = await fetch(`${API_URL}/api/found-persons`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
      mode: 'cors',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('Failed to submit report');
    }

    return response.json();
  },

  async getReports(type = 'missing') {
    const endpoint = type === 'missing' ? 'missing-persons' : 'found-persons';
    const response = await fetch(`${API_URL}/api/${endpoint}`, {
      mode: 'cors',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('Failed to fetch reports');
    }

    return response.json();
  }
};