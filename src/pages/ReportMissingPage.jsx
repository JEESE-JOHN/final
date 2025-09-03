import { ReportMissingForm } from '../components/ReportMissingForm';

export function ReportMissingPage() {
  return (
    <div className="page-container">
      <div className="page-content">
        <h2 className="page-title">Report Missing Person</h2>
        <div className="form-container">
          <ReportMissingForm />
        </div>
      </div>
    </div>
  );
}
