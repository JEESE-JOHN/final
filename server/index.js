const express = require('express');
const cors = require('cors');
const multer = require('multer');
const admin = require('firebase-admin');
const path = require('path');
require('dotenv').config();

// Initialize Firebase Admin SDK with service account
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET
});

const app = express();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// CORS configuration
app.use(cors());
app.use(express.json());

// Simplified upload endpoint
app.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const bucket = admin.storage().bucket();
    const folder = req.body.folder || 'uploads';
    const fileName = `${folder}/${Date.now()}-${req.file.originalname}`;
    const file = bucket.file(fileName);

    // Set up file metadata
    const metadata = {
      metadata: {
        contentType: req.file.mimetype,
      }
    };

    // Upload file and make it public
    await file.save(req.file.buffer, metadata);
    await file.makePublic();

    // Get the public URL
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
    res.json({ url: publicUrl });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Missing persons endpoints
app.post('/api/missing-persons', async (req, res) => {
  try {
    const data = req.body;
    const missingPersonsRef = admin.firestore().collection('missingPersons');
    const docRef = await missingPersonsRef.add(data);
    res.json({ id: docRef.id });
  } catch (error) {
    console.error('Error saving missing person:', error);
    res.status(500).json({ error: error.message });
  }
});

// Found persons endpoints
app.post('/api/found-persons', async (req, res) => {
  try {
    const data = req.body;
    const foundPersonsRef = admin.firestore().collection('foundPersons');
    const docRef = await foundPersonsRef.add(data);
    res.json({ id: docRef.id });
  } catch (error) {
    console.error('Error saving found person:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get reports
app.get('/api/missing-persons', async (req, res) => {
  try {
    const missingPersonsRef = admin.firestore().collection('missingPersons');
    const snapshot = await missingPersonsRef.get();
    const reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(reports);
  } catch (error) {
    console.error('Error getting missing persons:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/found-persons', async (req, res) => {
  try {
    const foundPersonsRef = admin.firestore().collection('foundPersons');
    const snapshot = await foundPersonsRef.get();
    const reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(reports);
  } catch (error) {
    console.error('Error getting found persons:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});