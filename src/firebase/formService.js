import { 
  collection,
  addDoc,
  query,
  where,
  getDocs,
  doc,
  updateDoc
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from './config';
import { 
  validateMissingPersonData, 
  validateFoundPersonData,
  validateMatchData 
} from './validation';

// Collection names
const MISSING_PERSONS = 'missingPersons';
const FOUND_PERSONS = 'foundPersons';
const MATCHES = 'matches';

export const FormService = {
  // Add a missing person report
  async reportMissingPerson(data) {
    try {
      const { isValid, errors, formattedData } = validateMissingPersonData(data);
      
      if (!isValid) {
        throw new Error('Validation failed: ' + errors.join(', '));
      }

      if (!auth.currentUser) {
        throw new Error('User must be authenticated to submit a report');
      }

      const docRef = await addDoc(collection(db, MISSING_PERSONS), {
        ...formattedData,
        status: 'active',
        reportedBy: auth.currentUser.uid,
        createdAt: new Date().toISOString()
      });

      if (!docRef?.id) {
        throw new Error('Failed to create report');
      }

      return docRef.id;
    } catch (error) {
      console.error('FormService error:', error);
      throw new Error('Error reporting missing person: ' + (error.message || 'Unknown error'));
    }
  },

  // Add a found person report
  async reportFoundPerson(data) {
    try {
      const { isValid, errors, formattedData } = validateFoundPersonData(data);
      
      if (!isValid) {
        throw new Error('Validation failed: ' + errors.join(', '));
      }

      const docRef = await addDoc(collection(db, FOUND_PERSONS), {
        ...formattedData,
        status: 'pending',
        reportedBy: auth.currentUser.uid
      });
      return docRef.id;
    } catch (error) {
      throw new Error('Error reporting found person: ' + error.message);
    }
  },

  // Get all missing person reports for the current user
  async getUserMissingReports() {
    try {
      const q = query(
        collection(db, MISSING_PERSONS),
        where('reportedBy', '==', auth.currentUser.uid)
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      throw new Error('Error getting user reports: ' + error.message);
    }
  },

  // Get potential matches
  async getPotentialMatches() {
    try {
      const q = query(
        collection(db, MATCHES),
        where('status', '==', 'pending')
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      throw new Error('Error getting matches: ' + error.message);
    }
  },

  // Update report status
  async updateReportStatus(reportId, collectionName, newStatus) {
    try {
      const reportRef = doc(db, collectionName, reportId);
      await updateDoc(reportRef, {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      throw new Error('Error updating report status: ' + error.message);
    }
  }
};
