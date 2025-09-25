const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { compareImages } = require('./utils/imageProcessing');

const app = express();

// Compare faces and create matches
async function createPotentialMatches(newReport, type) {
  try {
    const otherType = type === 'missing-persons' ? 'found-persons' : 'missing-persons';
    const otherReports = getFormData(otherType);
    
    const matches = [];
    for (const otherReport of otherReports) {
      if (!newReport.image || !otherReport.image) continue;

      const newImagePath = path.join(__dirname, 'uploads', type, path.basename(newReport.image));
      const otherImagePath = path.join(__dirname, 'uploads', otherType, path.basename(otherReport.image));

      if (!fs.existsSync(newImagePath) || !fs.existsSync(otherImagePath)) continue;

      const similarity = await compareImages(newImagePath, otherImagePath);
      
      if (similarity >= 0.6) { // Minimum similarity threshold
        const match = {
          id: `${newReport.id}-${otherReport.id}`,
          missingPersonId: type === 'missing-persons' ? newReport.id : otherReport.id,
          foundPersonId: type === 'found-persons' ? newReport.id : otherReport.id,
          similarity,
          status: 'pending',
          createdAt: new Date().toISOString()
        };
        matches.push(match);
        saveFormData('matches', match);
      }
    }
    return matches;
  } catch (error) {
    console.error('Error creating matches:', error);
    return [];
  }
}

// Utility functions for file operations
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

// Configure CORS to accept all localhost origins
const corsOptions = {
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, tools)
    if (!origin) return callback(null, true);
    
    // Allow all localhost origins
    if (origin.match(/^http:\/\/localhost:\d+$/)) {
      return callback(null, true);
    }
    
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Allow-Origin'
  ],
  exposedHeaders: ['Access-Control-Allow-Origin'],
  optionsSuccessStatus: 200,
  maxAge: 3600
};

app.use(cors(corsOptions));
app.use(express.json());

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

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const formType = req.body.formType || 'missing-persons';
    const uploadPath = path.join(uploadsDir, formType);
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

const upload = multer({ storage });

// Serve uploaded files
app.use('/uploads', express.static(uploadsDir));

// Upload endpoint
app.post('/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const serverUrl = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 3000}`;
    const fileUrl = `${serverUrl}/uploads/${req.file.filename}`;

    res.json({
      url: fileUrl,
      filename: req.file.filename,
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'File upload failed' });
  }
});

// Missing persons endpoints
app.post('/api/missing-persons', async (req, res) => {
  try {
    const report = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    
    // Save the report data
    saveFormData('missing-persons', report);

    // Create potential matches using face recognition
    const matches = await createPotentialMatches(report, 'missing-persons');

    res.json({ ...report, matches });
  } catch (error) {
    console.error('Error saving missing person report:', error);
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

// Found persons endpoints
app.post('/api/found-persons', async (req, res) => {
  try {
    const report = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
      status: 'pending'
    };
    
    // Save the report data
    saveFormData('found-persons', report);

    // Create potential matches using face recognition
    const matches = await createPotentialMatches(report, 'found-persons');

    res.json({ ...report, matches });
  } catch (error) {
    console.error('Error saving found person report:', error);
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

// Get matches endpoint
app.get('/api/matches', (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 5;
    const start = (page - 1) * pageSize;
    
    const matches = getFormData('matches')
      .filter(match => match.status === 'pending')
      .sort((a, b) => b.similarity - a.similarity); // Sort by similarity score
    
    const paginatedMatches = matches.slice(start, start + pageSize)
      .map(match => {
        const missingPerson = getFormData('missing-persons').find(p => p.id === match.missingPersonId);
        const foundPerson = getFormData('found-persons').find(p => p.id === match.foundPersonId);
        
        // Construct full URLs for images
        const serverUrl = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 3000}`;
        
        return {
          ...match,
          missingPerson: missingPerson ? {
            ...missingPerson,
            image: missingPerson.image ? `/uploads/missing-persons/${missingPerson.image}` : null
          } : null,
          foundPerson: foundPerson ? {
            ...foundPerson,
            image: foundPerson.image ? `/uploads/found-persons/${foundPerson.image}` : null
          } : null,
          similarityPercentage: Math.round(match.similarity * 100) // Convert to percentage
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});