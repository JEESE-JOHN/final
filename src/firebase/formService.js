import { 
  collection,
  addDoc,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  orderBy,
  limit,
  startAfter,
  getDoc,
  getCountFromServer
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from './config';
import { 
  validateMissingPersonData, 
  validateFoundPersonData,
  validateMatchData 
} from './validation';
import {
  getFaceDescriptor,
  findMatches
} from '../services/tensorflowFaceRecognition';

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

      const reportData = {
        ...formattedData,
        status: 'active',
        reportedBy: auth.currentUser.uid,
        createdAt: new Date().toISOString(),
        image: data.image
      };

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/missing-persons`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportData)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create report');
      }

      const result = await response.json();
      return result.id;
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

      const reportData = {
        ...formattedData,
        status: 'pending',
        reportedBy: auth.currentUser.uid,
        createdAt: new Date().toISOString(),
        image: data.image
      };

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/found-persons`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportData)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create report');
      }

      const result = await response.json();
      return result.id;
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

  // Get potential matches with pagination
  async getPotentialMatches(page = 1, pageSize = 5, lastDoc = null) {
    try {
      let q = query(
        collection(db, MATCHES),
        where('status', '==', 'pending'),
        orderBy('similarity', 'desc')
      );

      if (lastDoc) {
        q = query(q, startAfter(lastDoc));
      }
      q = query(q, limit(pageSize));

      const querySnapshot = await getDocs(q);
      const matches = [];
      const loadPromises = [];

      for (const doc of querySnapshot.docs) {
        const matchData = doc.data();
        const missingPersonPromise = this.getPersonById(matchData.missingPersonId, MISSING_PERSONS);
        const foundPersonPromise = this.getPersonById(matchData.foundPersonId, FOUND_PERSONS);

        loadPromises.push(
          Promise.all([missingPersonPromise, foundPersonPromise])
            .then(([missingPerson, foundPerson]) => {
              if (missingPerson && foundPerson) {
                matches.push({
                  id: doc.id,
                  ...matchData,
                  missingPerson,
                  foundPerson,
                });
              }
            })
        );
      }

      await Promise.all(loadPromises);

      // Get total count
      const countQuery = query(collection(db, MATCHES), where('status', '==', 'pending'));
      const countSnapshot = await getCountFromServer(countQuery);
      const total = countSnapshot.data().count;

      return {
        matches: matches.sort((a, b) => b.similarity - a.similarity),
        lastDoc: querySnapshot.docs[querySnapshot.docs.length - 1] || null,
        hasMore: querySnapshot.docs.length === pageSize,
        total,
        currentPage: page
      };
    } catch (error) {
      throw new Error('Error getting matches: ' + error.message);
    }
  },

  // Get person by ID
  async getPersonById(id, collectionName) {
    try {
      const docRef = doc(db, collectionName, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return {
          id: docSnap.id,
          ...docSnap.data()
        };
      }
      return null;
    } catch (error) {
      console.error('Error getting person by ID:', error);
      return null;
    }
  },

  // Find potential matches for a new report
  async findPotentialMatches(reportId, faceDescriptor, reportType) {
    try {
      const collectionToSearch = reportType === 'missing' ? FOUND_PERSONS : MISSING_PERSONS;
      const q = query(collection(db, collectionToSearch));
      const querySnapshot = await getDocs(q);
      
      const candidates = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data(),
          descriptor: doc.data().faceDescriptor
        }))
        .filter(doc => doc.descriptor !== null);

      const matches = await findMatches(faceDescriptor, candidates);

      // Create match records for high-confidence matches
      for (const match of matches) {
        if (match.similarity >= 0.6) { // Minimum similarity threshold
          const matchData = {
            missingPersonId: reportType === 'missing' ? reportId : match.id,
            foundPersonId: reportType === 'found' ? reportId : match.id,
            similarity: match.similarity,
            status: 'pending',
            createdAt: new Date().toISOString()
          };

          await addDoc(collection(db, MATCHES), matchData);
        }
      }
    } catch (error) {
      console.error('Error finding potential matches:', error);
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
