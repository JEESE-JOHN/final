const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { compareImages } = require('./utils/imageProcessing');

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

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    console.log('Upload request body:', req.body);
    console.log('Form data fields:', Object.keys(req.body));
    
    // Get folder from request body or default to found-persons for the upload endpoint
    const folder = req.body.folder || (req.path === '/upload' ? 'found-persons' : 'missing-persons');
    console.log('Selected folder:', folder);
    
    const uploadPath = path.join(uploadsDir, folder);
    console.log('Upload path:', uploadPath);
    
    if (!fs.existsSync(uploadPath)) {
      console.log('Creating directory:', uploadPath);
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const filename = `${timestamp}-${file.originalname}`;
    console.log('Generated filename:', filename);
    cb(null, filename);
  }
});

const upload = multer({ storage });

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

app.use(cors(corsOptions));
app.use(express.json());

// Serve uploaded files from all directories with proper MIME types
const serveOptions = {
  setHeaders: (res, path) => {
    // Set proper content type headers based on file extension
    if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
      res.set('Content-Type', 'image/jpeg');
    } else if (path.endsWith('.png')) {
      res.set('Content-Type', 'image/png');
    } else if (path.endsWith('.webp')) {
      res.set('Content-Type', 'image/webp');
    }
    // Add cache control headers
    res.set('Cache-Control', 'public, max-age=31536000');
    res.set('Accept-Ranges', 'bytes');
  }
};

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), serveOptions));
app.use('/uploads/found-persons', express.static(path.join(__dirname, 'uploads', 'found-persons'), serveOptions));
app.use('/uploads/missing-persons', express.static(path.join(__dirname, 'uploads', 'missing-persons'), serveOptions));

// Additional middleware to log image requests for debugging
app.use((req, res, next) => {
  if (req.path.startsWith('/uploads/') && req.method === 'GET') {
    console.log('Image request:', req.path);
    const fullPath = path.join(__dirname, req.path);
    console.log('Looking for file at:', fullPath);
    console.log('File exists:', fs.existsSync(fullPath));
  }
  next();
});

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

// Found persons submission endpoint
app.post('/api/found-persons', (req, res) => {
  try {
    const formData = req.body;
    formData.id = Date.now().toString();
    formData.createdAt = new Date().toISOString();
    
    const savedData = saveFormData('found-persons', formData);
    res.json(savedData);
  } catch (error) {
    console.error('Error saving found person report:', error);
    res.status(500).json({ error: error.message });
  }
});

// Missing persons submission endpoint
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

// Get found persons endpoint
app.get('/api/found-persons', (req, res) => {
  try {
    const reports = getFormData('found-persons');
    res.json(reports);
  } catch (error) {
    console.error('Error getting found person reports:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get missing persons endpoint
app.get('/api/missing-persons', (req, res) => {
  try {
    const reports = getFormData('missing-persons');
    res.json(reports);
  } catch (error) {
    console.error('Error getting missing person reports:', error);
    res.status(500).json({ error: error.message });
  }
});

// File upload endpoint
app.post('/upload', (req, res, next) => {
  console.log('Received upload request');
  next();
}, upload.single('image'), (req, res) => {
  try {
    console.log('Processing upload request');
    console.log('Request body:', req.body);
    console.log('File:', req.file);

    if (!req.file) {
      throw new Error('No file uploaded');
    }

    // Get the folder from the request or use default
    const folder = req.body.folder || 'found-persons';
    console.log('Using folder:', folder);
    
    // Construct the URL for the uploaded file
    const fileUrl = `/uploads/${folder}/${req.file.filename}`;
    console.log('Generated URL:', fileUrl);
    
    res.json({
      url: fileUrl,
      filename: req.file.filename
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(400).json({ error: error.message });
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
      .sort((a, b) => b.similarity - a.similarity);
    
    console.log('All matches:', matches);
    
    const paginatedMatches = matches.slice(start, start + pageSize)
      .map(match => {
        console.log('Processing match:', match);
        const missingPerson = getFormData('missing-persons').find(p => p.id === match.missingPersonId);
        console.log('Found missing person:', missingPerson);
        const foundPerson = getFormData('found-persons').find(p => p.id === match.foundPersonId);
        console.log('Found found person:', foundPerson);
        
        // Function to get correct image path
        const getImagePath = (imageUrl, type) => {
          if (!imageUrl) return null;

          try {
            // Extract the filename
            let filename;
            if (imageUrl.startsWith('http')) {
              // Get everything after /uploads/ in the URL
              const match = imageUrl.match(/\/uploads\/([^?]+)/);
              if (match) {
                filename = match[1].split('/').pop();
              } else {
                filename = imageUrl.split('/').pop();
              }
            } else {
              filename = imageUrl.split('/').pop();
            }

            // Look for the file in various locations
            const locations = [
              // Type-specific directory
              { dir: type, path: path.join(__dirname, 'uploads', type, filename) },
              // Root uploads directory
              { dir: '', path: path.join(__dirname, 'uploads', filename) }
            ];

            for (const location of locations) {
              if (fs.existsSync(location.path)) {
                console.log(`Found image at: ${location.path}`);
                return location.dir ? `/uploads/${location.dir}/${filename}` : `/uploads/${filename}`;
              }
            }

            // If not found, list available files and look for similar names
            const typeDir = path.join(__dirname, 'uploads', type);
            if (fs.existsSync(typeDir)) {
              const files = fs.readdirSync(typeDir);
              console.log(`Available files in ${type}:`, files);
              
              // Look for files with similar names
              const similarFile = files.find(f => f.includes(filename.split('-').pop()));
              if (similarFile) {
                console.log(`Found similar file: ${similarFile}`);
                return `/uploads/${type}/${similarFile}`;
              }
            }
          } catch (err) {
            console.error('Error processing image path:', err, 'for URL:', imageUrl);
          }
          
          return null;
        };
        
        return {
          ...match,
          missingPerson: missingPerson ? {
            ...missingPerson,
            image: getImagePath(missingPerson.image, 'missing-persons')
          } : null,
          foundPerson: foundPerson ? {
            ...foundPerson,
            image: getImagePath(foundPerson.image, 'found-persons')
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});