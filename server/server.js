const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const http = require('http');
const socketIo = require('socket.io');
const { compareFaces } = require('./utils/faceRecognition');

const app = express();
const server = http.createServer(app);

// Configure Socket.IO with CORS
const io = socketIo(server, {
  cors: {
    origin: function(origin, callback) {
      if (!origin || origin.match(/^http:\/\/localhost:\d+$/)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('[WebSocket] Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('[WebSocket] Client disconnected:', socket.id);
  });
});

// Function to broadcast match updates to all connected clients
function broadcastMatchUpdate(type, data) {
  console.log('[WebSocket] Broadcasting match update:', type, data);
  io.emit('matchUpdate', { type, data, timestamp: new Date().toISOString() });
}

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
async function copyImageToMatches(sourceImagePath, matchId, type) {
  try {
    const ext = path.extname(sourceImagePath);
    const targetFilename = `${matchId}-${type}${ext}`;
    const targetPath = path.join(__dirname, 'uploads', 'matches', targetFilename);
    
    await fs.promises.copyFile(sourceImagePath, targetPath);
    console.log(`[Match] Copied ${type} image to matches folder:`, targetFilename);
    
    return targetFilename;
  } catch (error) {
    console.error(`[Match] Error copying ${type} image:`, error);
    throw error;
  }
}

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
  
  // Get all files in the directory
  const allFiles = fs.readdirSync(folderPath);
  const jsonFiles = allFiles.filter(file => file.endsWith('.json'));
  const imageFiles = allFiles.filter(file => /\.(jpg|jpeg|png)$/i.test(file));
  
  // Map to store ID to image file
  const idToImage = new Map();
  
  // First, map IDs from JSON files to their images
  for (const jsonFile of jsonFiles) {
    const baseId = jsonFile.replace('.json', '');
    const matchingImage = imageFiles.find(img => img.startsWith(baseId));
    if (matchingImage) {
      idToImage.set(baseId, matchingImage);
    }
  }
  
  // Then map image IDs to themselves
  for (const imageFile of imageFiles) {
    const baseId = imageFile.split('-')[0];
    if (!idToImage.has(baseId)) {
      idToImage.set(baseId, imageFile);
    }
  }
  
  const data = [];
  for (const file of jsonFiles) {
    try {
      const filePath = path.join(folderPath, file);
      const fileData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const baseId = file.replace('.json', '');
      
      // For matches folder, preserve the embedded person details
      if (folder === 'matches') {
        // Person details should already be embedded in match files
        // Just add the match data as-is since createMatchRecord embeds full details
        data.push(fileData);
        continue;
      }
      
      // For non-matches folders, handle image mapping as before
      if (folder !== 'matches') {
        // Look for image using both the JSON file name and the stored ID
        let imageFile = idToImage.get(baseId) || idToImage.get(fileData.id);
        
        if (imageFile) {
          fileData.image = imageFile;
        } else {
          // Try to find any image that starts with the ID
          imageFile = imageFiles.find(img => img.startsWith(fileData.id));
          if (imageFile) {
            fileData.image = imageFile;
          }
        }
      }
      
      data.push(fileData);
    } catch (error) {
      console.error('Error reading form data file:', file, error);
    }
  }
  return data;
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

// Helper function to process face matching with enhanced logging and validation
async function processImageMatching(uploadedImagePath, formType) {
  try {
    // Ensure we're using absolute paths
    if (!path.isAbsolute(uploadedImagePath)) {
      uploadedImagePath = path.join(__dirname, uploadedImagePath);
    }
    
    // Verify the uploaded image exists
    if (!fs.existsSync(uploadedImagePath)) {
      console.error('[Match] Image does not exist:', uploadedImagePath);
      return [];
    }
    
    // Get the uploaded image ID (timestamp part)
    const uploadedId = path.basename(uploadedImagePath).split('-')[0];
    console.log('[Match] Processing image matching:', {
      id: uploadedId,
      type: formType,
      path: uploadedImagePath,
      exists: fs.existsSync(uploadedImagePath)
    });

    const compareFolder = formType === 'found-persons' ? 'missing-persons' : 'found-persons';
    const comparePath = path.join(__dirname, 'uploads', compareFolder);
    
    // Get image files to compare against
    const files = fs.readdirSync(comparePath)
      .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file));
    
    if (files.length === 0) {
      console.log('[Match] No images found to compare against in:', comparePath);
      return [];
    }
    
    console.log('[Match] Found', files.length, 'images to compare against');
    const matches = [];
    
    for (const file of files) {
      const compareImagePath = path.join(comparePath, file);
      console.log('[Match] Comparing with:', file);
      
      try {
        const similarity = await compareFaces(uploadedImagePath, compareImagePath);
        console.log('[Match] Similarity score:', similarity, 'for', file);
        
        // Only create matches for 100% similarity (similarity >= 1.0)
        if (similarity >= 1.0) {
          const compareId = path.basename(file).split('-')[0];
          console.log('[Match] Found 100% match:', {
            similarity,
            uploadedId,
            compareId
          });
          
          let missingPersonId, foundPersonId;
          let missingImagePath, foundImagePath;
          
          if (formType === 'found-persons') {
            foundPersonId = uploadedId;
            missingPersonId = compareId;
            foundImagePath = uploadedImagePath;
            missingImagePath = compareImagePath;
          } else {
            missingPersonId = uploadedId;
            foundPersonId = compareId;
            missingImagePath = uploadedImagePath;
            foundImagePath = compareImagePath;
          }
          
          // Check if a match already exists for these IDs
          const existingMatches = await findExistingMatches(missingPersonId, foundPersonId);

          // Only create a new match if one doesn't exist
          if (existingMatches.length === 0) {
            try {
              const matchData = await createMatchRecord(
                similarity,
                missingPersonId,
                foundPersonId,
                missingImagePath,
                foundImagePath
              );
              
              if (matchData) {
                matches.push(matchData);
                console.log('[Match] Successfully created match record:', matchData.id);
              }
            } catch (error) {
              console.error('[Match] Error creating match record:', error);
            }
          } else {
            console.log('[Match] Match already exists for these IDs:', {
              missingPersonId,
              foundPersonId,
              existingMatches: existingMatches.length
            });
          }
        }
      } catch (comparisonError) {
        console.error('[Match] Error comparing with', file, ':', comparisonError.message);
      }
    }
    
    console.log('[Match] Processing complete. Created', matches.length, 'new matches');
    return matches;
  } catch (error) {
    console.error('[Match] Error processing image matching:', error);
    return [];
  }
}

// Helper function to find existing matches
async function findExistingMatches(missingPersonId, foundPersonId) {
  try {
    const matchesPath = path.join(__dirname, 'uploads', 'matches');
    const matchFiles = fs.readdirSync(matchesPath)
      .filter(file => file.endsWith('.json'));
    
    const existingMatches = [];
    
    for (const file of matchFiles) {
      try {
        const matchPath = path.join(matchesPath, file);
        const match = JSON.parse(fs.readFileSync(matchPath, 'utf8'));
        
        if ((match.missingPersonId === missingPersonId && match.foundPersonId === foundPersonId) ||
            (match.missingPersonId === foundPersonId && match.foundPersonId === missingPersonId)) {
          existingMatches.push(match);
        }
      } catch (error) {
        console.error('[Match] Error reading match file:', file, error.message);
      }
    }
    
    return existingMatches;
  } catch (error) {
    console.error('[Match] Error finding existing matches:', error);
    return [];
  }
}

// Helper function to create match record with enhanced validation
async function createMatchRecord(similarity, missingPersonId, foundPersonId, missingImagePath, foundImagePath) {
  try {
    const matchId = `${missingPersonId}-${foundPersonId}`;
    
    // Find the actual person details by looking up the image filenames
    const missingImageFilename = path.basename(missingImagePath);
    const foundImageFilename = path.basename(foundImagePath);
    
    console.log('[Match] Looking for person details:', {
      missingImageFilename,
      foundImageFilename,
      missingPersonId,
      foundPersonId
    });
    
    // Find missing person details by image filename
    const missingPersonsPath = path.join(__dirname, 'uploads', 'missing-persons');
    const missingPersonFiles = fs.readdirSync(missingPersonsPath).filter(f => f.endsWith('.json'));
    let missingPersonDetails = null;
    
    for (const file of missingPersonFiles) {
      try {
        const personData = JSON.parse(fs.readFileSync(path.join(missingPersonsPath, file), 'utf8'));
        if (personData.image && personData.image.includes(missingImageFilename)) {
          missingPersonDetails = personData;
          console.log('[Match] Found missing person details in:', file);
          break;
        }
      } catch (error) {
        console.error('[Match] Error reading missing person file:', file, error.message);
      }
    }
    
    // Find found person details by image filename
    const foundPersonsPath = path.join(__dirname, 'uploads', 'found-persons');
    const foundPersonFiles = fs.readdirSync(foundPersonsPath).filter(f => f.endsWith('.json'));
    let foundPersonDetails = null;
    
    for (const file of foundPersonFiles) {
      try {
        const personData = JSON.parse(fs.readFileSync(path.join(foundPersonsPath, file), 'utf8'));
        if (personData.image && personData.image.includes(foundImageFilename)) {
          foundPersonDetails = personData;
          console.log('[Match] Found found person details in:', file);
          break;
        }
      } catch (error) {
        console.error('[Match] Error reading found person file:', file, error.message);
      }
    }
    
    if (!missingPersonDetails || !foundPersonDetails) {
      console.error('[Match] Could not find person details:', {
        missingFound: !!missingPersonDetails,
        foundFound: !!foundPersonDetails
      });
      throw new Error('Could not read person details for match creation');
    }

    // Copy images to matches folder with validation
    const [matchMissingImage, matchFoundImage] = await Promise.all([
      copyImageToMatches(missingImagePath, matchId, 'missing'),
      copyImageToMatches(foundImagePath, matchId, 'found')
    ]);

    // Create comprehensive match data using the actual person IDs from the data
    const matchData = {
      id: `${missingPersonDetails.id}-${foundPersonDetails.id}`,
      missingPersonId: missingPersonDetails.id,
      foundPersonId: foundPersonDetails.id,
      similarity,
      status: 'pending',
      createdAt: new Date().toISOString(),
      missingImage: path.basename(missingImagePath),
      foundImage: path.basename(foundImagePath),
      missingPerson: {
        ...missingPersonDetails,
        image: `/uploads/missing-persons/${path.basename(missingImagePath)}`
      },
      foundPerson: {
        ...foundPersonDetails,
        image: `/uploads/found-persons/${path.basename(foundImagePath)}`
      }
    };
    
    // Save match record with the correct match ID
    const matchFilePath = path.join(__dirname, 'uploads', 'matches', `${matchData.id}.json`);
    fs.writeFileSync(matchFilePath, JSON.stringify(matchData, null, 2));
    
    console.log('[Match] Match record created successfully:', matchData.id);
    
    // Broadcast the new match to all connected clients
    broadcastMatchUpdate('newMatch', matchData);
    
    return matchData;
  } catch (error) {
    console.error('[Match] Error creating match record:', error);
    throw error;
  }
}

// Helper function to read person details with error handling
async function readPersonDetails(folder, personId) {
  try {
    const personPath = path.join(__dirname, 'uploads', folder, `${personId}.json`);
    
    if (!fs.existsSync(personPath)) {
      console.error('[Match] Person details file not found:', personPath);
      return null;
    }
    
    const personData = JSON.parse(fs.readFileSync(personPath, 'utf8'));
    return personData;
  } catch (error) {
    console.error('[Match] Error reading person details:', error);
    return null;
  }
}

// API endpoints
app.post('/api/found-persons', async (req, res) => {
  try {
    console.log('Received found person report:', req.body);
    const formData = req.body;
    formData.id = Date.now().toString();
    formData.createdAt = new Date().toISOString();
    const savedData = saveFormData('found-persons', formData);
    console.log('Saved found person report:', savedData);

    // Trigger matching process if an image is associated
    if (formData.image) {
      // Extract filename from the image path properly
      const imageFilename = formData.image.includes('/') ? formData.image.split('/').pop() : formData.image;
      const imagePath = path.join(__dirname, 'uploads', 'found-persons', imageFilename);
      
      console.log('[AutoMatch] Processing matches for new found person:', {
        originalImagePath: formData.image,
        extractedFilename: imageFilename,
        fullImagePath: imagePath,
        exists: fs.existsSync(imagePath)
      });
      
      // Only process if the image file actually exists
      if (fs.existsSync(imagePath)) {
        try {
          const matches = await processImageMatching(imagePath, 'found-persons');
          console.log('[AutoMatch] Found matches:', matches);
          
          // Broadcast notification of new form submission and potential matches
          broadcastMatchUpdate('formSubmitted', {
            type: 'found-person',
            person: savedData,
            matchesFound: matches.length
          });
        } catch (matchError) {
          console.error('[AutoMatch] Error processing matches:', matchError);
        }
      } else {
        console.log('[AutoMatch] Image file does not exist, skipping automatic matching');
        // Still broadcast form submission even without image
        broadcastMatchUpdate('formSubmitted', {
          type: 'found-person',
          person: savedData,
          matchesFound: 0
        });
      }
    } else {
      // Still broadcast form submission even without image
      broadcastMatchUpdate('formSubmitted', {
        type: 'found-person',
        person: savedData,
        matchesFound: 0
      });
    }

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

app.post('/api/missing-persons', async (req, res) => {
  try {
    const formData = req.body;
    formData.id = Date.now().toString();
    formData.createdAt = new Date().toISOString();
    const savedData = saveFormData('missing-persons', formData);

    // Trigger matching process if an image is associated
    if (formData.image) {
      // Extract filename from the image path properly
      const imageFilename = formData.image.includes('/') ? formData.image.split('/').pop() : formData.image;
      const imagePath = path.join(__dirname, 'uploads', 'missing-persons', imageFilename);
      
      console.log('[AutoMatch] Processing matches for new missing person:', {
        originalImagePath: formData.image,
        extractedFilename: imageFilename,
        fullImagePath: imagePath,
        exists: fs.existsSync(imagePath)
      });
      
      // Only process if the image file actually exists
      if (fs.existsSync(imagePath)) {
        try {
          const matches = await processImageMatching(imagePath, 'missing-persons');
          console.log('[AutoMatch] Found matches:', matches);
          
          // Broadcast notification of new form submission and potential matches
          broadcastMatchUpdate('formSubmitted', {
            type: 'missing-person',
            person: savedData,
            matchesFound: matches.length
          });
        } catch (matchError) {
          console.error('[AutoMatch] Error processing matches:', matchError);
        }
      } else {
        console.log('[AutoMatch] Image file does not exist, skipping automatic matching');
        // Still broadcast form submission even without image
        broadcastMatchUpdate('formSubmitted', {
          type: 'missing-person',
          person: savedData,
          matchesFound: 0
        });
      }
    } else {
      // Still broadcast form submission even without image
      broadcastMatchUpdate('formSubmitted', {
        type: 'missing-person',
        person: savedData,
        matchesFound: 0
      });
    }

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

// Enhanced endpoint to force re-matching of all images with better processing
app.post('/api/matches/reprocess', async (req, res) => {
  try {
    console.log('[Reprocess] Starting comprehensive image match reprocessing');
    
    // Clear all existing matches first
    await clearAllMatches();
    console.log('[Reprocess] Existing matches cleared');
    
    const foundPersonsPath = path.join(__dirname, 'uploads', 'found-persons');
    const missingPersonsPath = path.join(__dirname, 'uploads', 'missing-persons');
    
    // Get all image files from both directories with validation
    const foundImages = fs.readdirSync(foundPersonsPath)
      .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file))
      .filter(file => {
        const filePath = path.join(foundPersonsPath, file);
        const stats = fs.statSync(filePath);
        return stats.size > 0; // Ensure file is not empty
      });
      
    const missingImages = fs.readdirSync(missingPersonsPath)
      .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file))
      .filter(file => {
        const filePath = path.join(missingPersonsPath, file);
        const stats = fs.statSync(filePath);
        return stats.size > 0; // Ensure file is not empty
      });
    
    console.log('[Reprocess] Images found:', {
      foundImages: foundImages.length,
      missingImages: missingImages.length,
      foundList: foundImages,
      missingList: missingImages
    });
    
    let totalMatches = 0;
    let processedImages = 0;
    const processingResults = {
      foundPersonMatches: 0,
      missingPersonMatches: 0,
      errors: []
    };
    
    // Process each found person image against missing persons
    console.log('[Reprocess] Processing found person images...');
    for (const foundImage of foundImages) {
      try {
        const foundImagePath = path.join(foundPersonsPath, foundImage);
        console.log('[Reprocess] Processing found image:', foundImage);
        
        const newMatches = await processImageMatching(foundImagePath, 'found-persons');
        
        if (newMatches && newMatches.length > 0) {
          totalMatches += newMatches.length;
          processingResults.foundPersonMatches += newMatches.length;
          console.log('[Reprocess] Created', newMatches.length, 'matches for', foundImage);
        }
        
        processedImages++;
      } catch (error) {
        console.error('[Reprocess] Error processing found image:', foundImage, error);
        processingResults.errors.push({
          type: 'found-person',
          image: foundImage,
          error: error.message
        });
      }
    }
    
    // Process each missing person image against found persons
    console.log('[Reprocess] Processing missing person images...');
    for (const missingImage of missingImages) {
      try {
        const missingImagePath = path.join(missingPersonsPath, missingImage);
        console.log('[Reprocess] Processing missing image:', missingImage);
        
        const newMatches = await processImageMatching(missingImagePath, 'missing-persons');
        
        if (newMatches && newMatches.length > 0) {
          totalMatches += newMatches.length;
          processingResults.missingPersonMatches += newMatches.length;
          console.log('[Reprocess] Created', newMatches.length, 'matches for', missingImage);
        }
        
        processedImages++;
      } catch (error) {
        console.error('[Reprocess] Error processing missing image:', missingImage, error);
        processingResults.errors.push({
          type: 'missing-person',
          image: missingImage,
          error: error.message
        });
      }
    }
    
    // Get final match count for verification
    const finalMatches = getFormData('matches').filter(match => match.similarity >= 1.0);
    
    console.log('[Reprocess] Processing complete:', {
      totalMatches,
      processedImages,
      finalMatchCount: finalMatches.length,
      results: processingResults
    });
    
    res.json({
      success: true,
      message: 'Enhanced reprocessing complete',
      statistics: {
        totalMatchesCreated: totalMatches,
        processedImages: processedImages,
        finalMatchCount: finalMatches.length,
        foundPersonMatches: processingResults.foundPersonMatches,
        missingPersonMatches: processingResults.missingPersonMatches,
        errors: processingResults.errors.length
      },
      processedImages: {
        found: foundImages.length,
        missing: missingImages.length
      },
      errors: processingResults.errors
    });
  } catch (error) {
    console.error('[Reprocess] Critical error during reprocessing:', error);
    res.status(500).json({ 
      success: false,
      error: error.message,
      message: 'Reprocessing failed'
    });
  }
});

app.get('/api/matches', (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 5;
    const start = (page - 1) * pageSize;
    
    // Get matches and sort by similarity
    const matches = getFormData('matches')
      .filter(match => match.status === 'pending' && match.similarity >= 1.0)  // Only show 100% matches
      .sort((a, b) => b.similarity - a.similarity);
    
    // Get paginated matches directly (they already contain full details)
    const paginatedMatches = matches.slice(start, start + pageSize)
      .map(match => ({
        ...match,
        similarityPercentage: Math.round(match.similarity * 100)
      }));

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

// New endpoint to get match statistics
app.get('/api/matches/stats', (req, res) => {
  try {
    const allMatches = getFormData('matches');
    const perfectMatches = allMatches.filter(match => match.similarity >= 1.0);
    const pendingMatches = allMatches.filter(match => match.status === 'pending');
    
    const stats = {
      totalMatches: allMatches.length,
      perfectMatches: perfectMatches.length,
      pendingMatches: pendingMatches.length,
      averageSimilarity: allMatches.length > 0 
        ? allMatches.reduce((sum, match) => sum + match.similarity, 0) / allMatches.length 
        : 0,
      lastProcessed: allMatches.length > 0 
        ? Math.max(...allMatches.map(match => new Date(match.createdAt).getTime()))
        : null
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Error getting match statistics:', error);
    res.status(500).json({ error: error.message });
  }
});

// New endpoint to update match status
app.patch('/api/matches/:matchId/status', (req, res) => {
  try {
    const { matchId } = req.params;
    const { status } = req.body;
    
    if (!['pending', 'confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const matchPath = path.join(__dirname, 'uploads', 'matches', `${matchId}.json`);
    
    if (!fs.existsSync(matchPath)) {
      return res.status(404).json({ error: 'Match not found' });
    }
    
    const matchData = JSON.parse(fs.readFileSync(matchPath, 'utf8'));
    matchData.status = status;
    matchData.updatedAt = new Date().toISOString();
    
    fs.writeFileSync(matchPath, JSON.stringify(matchData, null, 2));
    
    res.json({ success: true, match: matchData });
  } catch (error) {
    console.error('Error updating match status:', error);
    res.status(500).json({ error: error.message });
  }
});

// Error handler middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Utility function to clear all matches
async function clearAllMatches() {
  const matchesPath = path.join(__dirname, 'uploads', 'matches');
  const files = fs.readdirSync(matchesPath);
  
  console.log('[Clear] Removing all matches:', files.length);
  
  for (const file of files) {
    const filePath = path.join(matchesPath, file);
    fs.unlinkSync(filePath);
  }
  
  console.log('[Clear] All matches removed');
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server ready for real-time updates`);
});