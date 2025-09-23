import { useState } from 'react'
import { FormService } from '../firebase/formService'
import { uploadImage } from '../firebase/uploadImage'

export function ReportMissingForm() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [formData, setFormData] = useState({
    fullName: '',
    age: '',
    lastSeenLocation: '',
    description: '',
    contactInfo: '',
    lastSeenDate: '',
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    try {
      let imageUrl = null
      if (formData.image) {
        imageUrl = await uploadImage(formData.image, 'missing-persons')
      }

      const dataToSubmit = {
        ...formData,
        image: imageUrl
      }
      delete dataToSubmit.imageFile

      await FormService.reportMissingPerson(dataToSubmit)
      setSuccess(true)
      setFormData({
        fullName: '',
        age: '',
        lastSeenLocation: '',
        description: '',
        contactInfo: '',
        lastSeenDate: '',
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
      <h2>Report a Missing Person</h2>
      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">Report submitted successfully!</div>}
      <form className="report-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="fullName">Full Name</label>
          <input
            type="text"
            id="fullName"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            required
            placeholder="Enter full name"
          />
        </div>
        <div className="form-group">
          <label htmlFor="age">Age</label>
          <input
            type="number"
            id="age"
            name="age"
            value={formData.age}
            onChange={handleChange}
            required
            placeholder="Enter age"
          />
        </div>
        <div className="form-group">
          <label htmlFor="lastSeenLocation">Last Seen Location</label>
          <input
            type="text"
            id="lastSeenLocation"
            name="lastSeenLocation"
            value={formData.lastSeenLocation}
            onChange={handleChange}
            required
            placeholder="Enter last known location"
          />
        </div>
        <div className="form-group">
          <label htmlFor="lastSeenDate">Last Seen Date</label>
          <input
            type="date"
            id="lastSeenDate"
            name="lastSeenDate"
            value={formData.lastSeenDate}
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
            placeholder="Enter physical description and other relevant details"
          ></textarea>
        </div>
        <div className="form-group">
          <label htmlFor="contactInfo">Contact Information</label>
          <input
            type="text"
            id="contactInfo"
            name="contactInfo"
            value={formData.contactInfo}
            onChange={handleChange}
            required
            placeholder="Enter contact information"
          />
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
