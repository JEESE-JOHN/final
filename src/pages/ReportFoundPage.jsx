import { ReportFoundForm } from '../components/ReportFoundForm';

export function ReportFoundPage() {
  return (
    <div className="page-container">
      <div className="page-content">
        <h2 className="page-title">Report Found Person</h2>
        <div className="form-container">
          <ReportFoundForm />
        </div>
      </div>
    </div>
  );
}
