const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { compareImages, compareFaces } = require('./utils/imageProcessing');

const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Create subdirectories for different types of uploads
['missing-persons', 'found-persons', 'matches'].forEach(dir => {
  const dirPath = path.join(uploadsDir, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// Configure CORS
const corsOptions = {
  origin: function(origin, callback) {
    if (!origin || origin.match(/^http:\/\/localhost:\d+$/)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Access-Control-Allow-Origin'],
  exposedHeaders: ['Access-Control-Allow-Origin'],
  optionsSuccessStatus: 200,
  maxAge: 3600
};

// Apply middleware
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      try {
        // Get folder from request body
        const folder = req.body.folder;
        console.log('[Upload] Request body:', req.body);
        console.log('[Upload] Requested folder:', folder);

        if (!folder || !['missing-persons', 'found-persons'].includes(folder)) {
          console.error('[Upload] Invalid folder:', folder);
          return cb(new Error('Invalid folder specified'));
        }

        const uploadPath = path.join(__dirname, 'uploads', folder);
        console.log('[Upload] Using path:', uploadPath);

        if (!fs.existsSync(uploadPath)) {
          fs.mkdirSync(uploadPath, { recursive: true });
        }

        cb(null, uploadPath);
      } catch (error) {
        console.error('[Upload] Error:', error);
        cb(error);
      }
    },
    filename: (req, file, cb) => {
      const timestamp = Date.now();
      const filename = `${timestamp}-${file.originalname}`;
      console.log('[Upload] Generated filename:', filename);
      cb(null, filename);
    }
  }),
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res, path) => {
    if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
      res.set('Content-Type', 'image/jpeg');
    } else if (path.endsWith('.png')) {
      res.set('Content-Type', 'image/png');
    } else if (path.endsWith('.webp')) {
      res.set('Content-Type', 'image/webp');
    }
    res.set('Cache-Control', 'public, max-age=31536000');
    res.set('Accept-Ranges', 'bytes');
  }
}));

// Utility functions
const saveFormData = (folder, data) => {
  const fileName = `${data.id}.json`;
  const filePath = path.join(__dirname, 'uploads', folder, fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  return data;
};

const getFormData = (folder) => {
  const folderPath = path.join(__dirname, 'uploads', folder);
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
    return [];
  }
  const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.json'));
  return files.map(file => {
    const filePath = path.join(folderPath, file);
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  });
};

// File upload endpoint
app.post('/upload', (req, res) => {
  console.log('[Upload] Received upload request');
  console.log('[Upload] Content-Type:', req.headers['content-type']);

  upload.single('image')(req, res, async (err) => {
    if (err) {
      console.error('[Upload] Error:', err);
      return res.status(400).json({
        error: err.message,
        code: 'UPLOAD_ERROR',
        details: {
          type: err.name,
          field: err.field
        }
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        code: 'NO_FILE'
      });
    }

    try {
      const folder = req.body.folder;
      if (!folder || !['missing-persons', 'found-persons'].includes(folder)) {
        throw new Error('Invalid folder specified');
      }

      const fileUrl = `/uploads/${folder}/${req.file.filename}`;
      console.log('[Upload] File saved successfully:', fileUrl);

      // Process face matching
      const matches = await processImageMatching(req.file.path, folder);

      res.json({
        url: fileUrl,
        filename: req.file.filename,
        matches: matches
      });
    } catch (error) {
      console.error('[Upload] Error processing upload:', error);
      res.status(500).json({
        error: error.message,
        code: 'PROCESSING_ERROR'
      });
    }
  });
});

// Helper function to process face matching
async function processImageMatching(uploadedImagePath, formType) {
  try {
    const compareFolder = formType === 'found-persons' ? 'missing-persons' : 'found-persons';
    const comparePath = path.join(__dirname, 'uploads', compareFolder);
    
    const files = fs.readdirSync(comparePath)
      .filter(file => file.endsWith('.jpeg') || file.endsWith('.jpg') || file.endsWith('.png'));
    
    const matches = [];
    
    for (const file of files) {
      const compareImagePath = path.join(comparePath, file);
      const similarity = await compareFaces(uploadedImagePath, compareImagePath);
      
      if (similarity > 0.6) {
        const matchId = Date.now().toString();
        const matchData = {
          id: matchId,
          similarity,
          status: 'pending',
          createdAt: new Date().toISOString(),
          missingPersonId: formType === 'found-persons' ? 
            path.basename(file, path.extname(file)).split('-')[0] :
            path.basename(uploadedImagePath, path.extname(uploadedImagePath)).split('-')[0],
          foundPersonId: formType === 'found-persons' ? 
            path.basename(uploadedImagePath, path.extname(uploadedImagePath)).split('-')[0] :
            path.basename(file, path.extname(file)).split('-')[0]
        };
        
        const matchFilePath = path.join(__dirname, 'uploads', 'matches', `${matchId}.json`);
        fs.writeFileSync(matchFilePath, JSON.stringify(matchData, null, 2));
        
        matches.push(matchData);
      }
    }
    
    return matches;
  } catch (error) {
    console.error('Error processing image matching:', error);
    return [];
  }
}

// API endpoints
app.post('/api/found-persons', (req, res) => {
  try {
    console.log('Received found person report:', req.body);
    const formData = req.body;
    formData.id = Date.now().toString();
    formData.createdAt = new Date().toISOString();
    const savedData = saveFormData('found-persons', formData);
    console.log('Saved found person report:', savedData);
    res.json(savedData);
  } catch (error) {
    console.error('Error saving found person report:', error);
    res.status(500).json({
      error: 'Failed to save report',
      details: error.message,
      code: 'SAVE_ERROR'
    });
  }
});

app.post('/api/missing-persons', (req, res) => {
  try {
    const formData = req.body;
    formData.id = Date.now().toString();
    formData.createdAt = new Date().toISOString();
    const savedData = saveFormData('missing-persons', formData);
    res.json(savedData);
  } catch (error) {
    console.error('Error saving missing person report:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/found-persons', (req, res) => {
  try {
    const reports = getFormData('found-persons');
    res.json(reports);
  } catch (error) {
    console.error('Error getting found person reports:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/missing-persons', (req, res) => {
  try {
    const reports = getFormData('missing-persons');
    res.json(reports);
  } catch (error) {
    console.error('Error getting missing person reports:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/matches', (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 5;
    const start = (page - 1) * pageSize;
    
    const matches = getFormData('matches')
      .filter(match => match.status === 'pending')
      .sort((a, b) => b.similarity - a.similarity);
    
    const paginatedMatches = matches.slice(start, start + pageSize)
      .map(match => {
        const missingPerson = getFormData('missing-persons').find(p => p.id === match.missingPersonId);
        const foundPerson = getFormData('found-persons').find(p => p.id === match.foundPersonId);
        
        return {
          ...match,
          missingPerson: missingPerson ? {
            ...missingPerson,
            image: `/uploads/missing-persons/${missingPerson.image}`
          } : null,
          foundPerson: foundPerson ? {
            ...foundPerson,
            image: `/uploads/found-persons/${foundPerson.image}`
          } : null,
          similarityPercentage: Math.round(match.similarity * 100)
        };
      });

    res.json({
      matches: paginatedMatches,
      total: matches.length,
      hasMore: start + pageSize < matches.length,
      currentPage: page
    });
  } catch (error) {
    console.error('Error getting matches:', error);
    res.status(500).json({ error: error.message });
  }
});

// Error handler middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});