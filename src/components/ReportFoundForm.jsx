import { useState } from 'react'
import { FormService } from '../firebase/formService'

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
    additionalInfo: ''
  })

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    try {
      await FormService.reportFoundPerson(formData)
      setSuccess(true)
      setFormData({
        locationFound: '',
        description: '',
        currentStatus: '',
        foundDate: '',
        currentLocation: '',
        additionalInfo: ''
      })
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
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? 'Submitting...' : 'Submit Report'}
        </button>
      </form>
    </div>
  )
}
