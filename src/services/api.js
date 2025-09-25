const API_URL = import.meta.env.VITE_API_URL;

export const api = {
  async uploadImage(file, folder = 'uploads') {
    if (!file) return null;
    
    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', folder);

    const response = await fetch(`${API_URL}/upload`, {
      method: 'POST',
      body: formData,
      mode: 'cors',
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Upload failed');
    }

    const data = await response.json();
    return data.url;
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