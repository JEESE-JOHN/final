import { Timestamp } from 'firebase/firestore';

export const validateMissingPersonData = (data) => {
  const errors = [];

  // Required fields
  const requiredFields = [
    'fullName',
    'age',
    'lastSeenLocation',
    'description'
  ];

  requiredFields.forEach(field => {
    if (!data[field]) {
      errors.push(`${field} is required`);
    }
  });

  // Data type validation
  if (data.fullName && typeof data.fullName !== 'string') {
    errors.push('Full name must be text');
  }

  if (data.age && typeof parseInt(data.age) !== 'number') {
    errors.push('Age must be a number');
  }

  if (data.lastSeenLocation && typeof data.lastSeenLocation !== 'string') {
    errors.push('Last seen location must be text');
  }

  if (data.description && typeof data.description !== 'string') {
    errors.push('Description must be text');
  }

  return {
    isValid: errors.length === 0,
    errors,
    formattedData: {
      ...data,
      age: parseInt(data.age),
      reportedAt: Timestamp.now(),
    }
  };
};

export const validateFoundPersonData = (data) => {
  const errors = [];

  // Required fields
  const requiredFields = [
    'locationFound',
    'description',
    'currentStatus'
  ];

  requiredFields.forEach(field => {
    if (!data[field]) {
      errors.push(`${field} is required`);
    }
  });

  // Data type validation
  if (data.locationFound && typeof data.locationFound !== 'string') {
    errors.push('Location found must be text');
  }

  if (data.description && typeof data.description !== 'string') {
    errors.push('Description must be text');
  }

  if (data.currentStatus && typeof data.currentStatus !== 'string') {
    errors.push('Current status must be text');
  }

  return {
    isValid: errors.length === 0,
    errors,
    formattedData: {
      ...data,
      reportedAt: Timestamp.now(),
    }
  };
};

export const validateMatchData = (missingPersonId, foundPersonId) => {
  const errors = [];

  if (!missingPersonId) {
    errors.push('Missing person ID is required');
  }

  if (!foundPersonId) {
    errors.push('Found person ID is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
    formattedData: {
      missingPersonId,
      foundPersonId,
      status: 'pending',
      createdAt: Timestamp.now(),
    }
  };
};
