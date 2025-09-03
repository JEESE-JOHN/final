import { useState } from 'react';
import { useAuth } from '../firebase/useAuth';
import { storage } from '../firebase/config';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { FaCamera } from 'react-icons/fa';
import '../styles/ProfilePage.css';

export function ProfilePage() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState(user?.displayName || '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imageUrl, setImageUrl] = useState(user?.photoURL || null);

  const handleImageUpload = async (file) => {
    if (!file) return null;
    const storageRef = ref(storage, `profile-images/${user.uid}`);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      let photoURL = imageUrl;
      if (selectedImage) {
        photoURL = await handleImageUpload(selectedImage);
      }

      await user.updateProfile({
        displayName: newDisplayName,
        photoURL: photoURL
      });
      setImageUrl(photoURL);
      setSelectedImage(null);
      setIsEditing(false);
    } catch (err) {
      setError('Failed to update profile. Please try again.');
      console.error('Error updating profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-content">
        <h2 className="page-title">My Profile</h2>
        <div className="form-section profile-content">
          <div className="profile-section">
            <div className="profile-avatar">
              {imageUrl ? (
                <img src={imageUrl} alt="Profile" className="profile-image" />
              ) : (
                <div className="profile-initial">
                  {user?.displayName ? user.displayName[0].toUpperCase() : user?.email[0].toUpperCase()}
                </div>
              )}
              {isEditing && (
                <label className="image-upload">
                  <FaCamera className="upload-icon" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files[0]) {
                        setSelectedImage(e.target.files[0]);
                        setImageUrl(URL.createObjectURL(e.target.files[0]));
                      }
                    }}
                    className="image-input"
                  />
                </label>
              )}
            </div>
            <div className="profile-details">
              <div className="profile-field">
                <label>Name:</label>
                {isEditing ? (
                  <form onSubmit={handleEditSubmit} className="edit-form">
                    <input
                      type="text"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      className="edit-input"
                      placeholder="Enter your name"
                      required
                    />
                    <div className="edit-actions">
                      <button 
                        type="submit" 
                        className="save-btn"
                        disabled={isLoading}
                      >
                        {isLoading ? 'Saving...' : 'Save'}
                      </button>
                      <button 
                        type="button" 
                        className="cancel-btn"
                        onClick={() => {
                          setIsEditing(false);
                          setNewDisplayName(user?.displayName || '');
                        }}
                        disabled={isLoading}
                      >
                        Cancel
                      </button>
                    </div>
                    {error && <p className="error-message">{error}</p>}
                  </form>
                ) : (
                  <p>{user?.displayName || 'Not set'}</p>
                )}
              </div>
              <div className="profile-field">
                <label>Email:</label>
                <p>{user?.email}</p>
              </div>
              {user?.phoneNumber && (
                <div className="profile-field">
                  <label>Phone:</label>
                  <p>{user.phoneNumber}</p>
                </div>
              )}
            </div>
          </div>
          {!isEditing && (
            <div className="edit-profile-button-container">
              <button 
                className="edit-profile-btn"
                onClick={() => setIsEditing(true)}
              >
                Edit Profile
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
