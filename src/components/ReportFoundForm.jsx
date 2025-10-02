import { useState } from 'react'
import { api } from '../services/api'
import { useAuth } from '../firebase/useAuth'

export function ReportFoundForm() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [formData, setFormData] = useState({
    locationFound: '',
    description: '',
    currentStatus: '',
    foundDate: '',
    currentLocation: '',
    additionalInfo: '',
    image: null
  })
  const [imagePreview, setImagePreview] = useState(null)

  const handleChange = (e) => {
    if (e.target.type === 'file') {
      const file = e.target.files[0]
      if (file) {
        setFormData({
          ...formData,
          image: file
        })
        const reader = new FileReader()
        reader.onloadend = () => {
          setImagePreview(reader.result)
        }
        reader.readAsDataURL(file)
      }
    } else {
      setFormData({
        ...formData,
        [e.target.name]: e.target.value
      })
    }
  }

  const { user } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    try {
      let imageUrl = null
      if (formData.image) {
        console.log('Starting found person image upload...');
        console.log('Image file:', formData.image);
        try {
          imageUrl = await api.uploadImage(formData.image, 'found-persons');
          console.log('Upload successful, received URL:', imageUrl);
        } catch (uploadError) {
          console.error('Image upload failed:', uploadError);
          setError('Failed to upload image: ' + uploadError.message);
          setLoading(false);
          return;
        }
      }

      const dataToSubmit = {
        locationFound: formData.locationFound,
        description: formData.description,
        currentStatus: formData.currentStatus,
        foundDate: formData.foundDate,
        currentLocation: formData.currentLocation,
        additionalInfo: formData.additionalInfo,
        image: imageUrl,
        userId: user.uid,
        reportedAt: new Date().toISOString()
      }

      await api.submitFoundPersonReport(dataToSubmit)
      setSuccess(true)
      setFormData({
        locationFound: '',
        description: '',
        currentStatus: '',
        foundDate: '',
        currentLocation: '',
        additionalInfo: '',
        image: null
      })
      setImagePreview(null)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="form-section">
      <h2>Report Found Person</h2>
      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">Report submitted successfully!</div>}
      <form className="report-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="locationFound">Location Found</label>
          <input
            type="text"
            id="locationFound"
            name="locationFound"
            value={formData.locationFound}
            onChange={handleChange}
            required
            placeholder="Enter location where person was found"
          />
        </div>
        <div className="form-group">
          <label htmlFor="foundDate">Date Found</label>
          <input
            type="date"
            id="foundDate"
            name="foundDate"
            value={formData.foundDate}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            placeholder="Enter physical description and condition"
          ></textarea>
        </div>
        <div className="form-group">
          <label htmlFor="currentStatus">Current Status</label>
          <input
            type="text"
            id="currentStatus"
            name="currentStatus"
            value={formData.currentStatus}
            onChange={handleChange}
            required
            placeholder="Enter current status/situation"
          />
        </div>
        <div className="form-group">
          <label htmlFor="currentLocation">Current Location</label>
          <input
            type="text"
            id="currentLocation"
            name="currentLocation"
            value={formData.currentLocation}
            onChange={handleChange}
            required
            placeholder="Enter current location"
          />
        </div>
        <div className="form-group">
          <label htmlFor="additionalInfo">Additional Information</label>
          <textarea
            id="additionalInfo"
            name="additionalInfo"
            value={formData.additionalInfo}
            onChange={handleChange}
            placeholder="Enter any additional information"
          ></textarea>
        </div>
        <div className="form-group">
          <label htmlFor="image">Person's Photo</label>
          <input
            type="file"
            id="image"
            name="image"
            accept="image/*"
            onChange={handleChange}
            className="file-input"
          />
          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="Preview" style={{ maxWidth: '200px', marginTop: '10px' }} />
            </div>
          )}
        </div>
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? 'Submitting...' : 'Submit Report'}
        </button>
      </form>
    </div>
  )
}
