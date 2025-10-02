const path = require('path');
const fs = require('fs');
const { compareFaces } = require('./faceRecognition');

// Batch processing utility for face matching
class BatchMatcher {
  constructor() {
    this.uploadsPath = path.join(__dirname, '..', 'uploads');
    this.stats = {
      processed: 0,
      matches: 0,
      errors: 0,
      startTime: null,
      endTime: null
    };
  }

  // Get all valid image files from a directory
  getImageFiles(directory) {
    try {
      const dirPath = path.join(this.uploadsPath, directory);
      if (!fs.existsSync(dirPath)) {
        return [];
      }

      return fs.readdirSync(dirPath)
        .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file))
        .filter(file => {
          const filePath = path.join(dirPath, file);
          const stats = fs.statSync(filePath);
          return stats.size > 0; // Ensure file is not empty
        })
        .map(file => ({
          filename: file,
          path: path.join(dirPath, file),
          id: file.split('-')[0]
        }));
    } catch (error) {
      console.error(`Error reading ${directory}:`, error.message);
      return [];
    }
  }

  // Read person details from JSON file
  readPersonDetails(directory, personId) {
    try {
      const jsonPath = path.join(this.uploadsPath, directory, `${personId}.json`);
      if (fs.existsSync(jsonPath)) {
        return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      }
      return null;
    } catch (error) {
      console.error(`Error reading person details for ${personId}:`, error.message);
      return null;
    }
  }

  // Copy image to matches folder
  async copyImageToMatches(sourceImagePath, matchId, type) {
    try {
      const ext = path.extname(sourceImagePath);
      const targetFilename = `${matchId}-${type}${ext}`;
      const targetPath = path.join(this.uploadsPath, 'matches', targetFilename);
      
      await fs.promises.copyFile(sourceImagePath, targetPath);
      console.log(`[BatchMatcher] Copied ${type} image:`, targetFilename);
      
      return targetFilename;
    } catch (error) {
      console.error(`[BatchMatcher] Error copying ${type} image:`, error);
      throw error;
    }
  }

  // Create match record
  async createMatch(missingPerson, foundPerson, similarity) {
    try {
      const matchId = `${missingPerson.id}-${foundPerson.id}`;
      
      // Get person details
      const missingDetails = this.readPersonDetails('missing-persons', missingPerson.id);
      const foundDetails = this.readPersonDetails('found-persons', foundPerson.id);
      
      if (!missingDetails || !foundDetails) {
        throw new Error('Missing person details');
      }

      // Copy images to matches folder
      const [missingImage, foundImage] = await Promise.all([
        this.copyImageToMatches(missingPerson.path, matchId, 'missing'),
        this.copyImageToMatches(foundPerson.path, matchId, 'found')
      ]);

      // Create match data
      const matchData = {
        id: matchId,
        missingPersonId: missingPerson.id,
        foundPersonId: foundPerson.id,
        similarity,
        status: 'pending',
        createdAt: new Date().toISOString(),
        missingImage,
        foundImage,
        missingPerson: {
          ...missingDetails,
          image: `/uploads/missing-persons/${missingPerson.filename}`
        },
        foundPerson: {
          ...foundDetails,
          image: `/uploads/found-persons/${foundPerson.filename}`
        }
      };
      
      // Save match record
      const matchFilePath = path.join(this.uploadsPath, 'matches', `${matchId}.json`);
      fs.writeFileSync(matchFilePath, JSON.stringify(matchData, null, 2));
      
      console.log(`[BatchMatcher] Created match: ${matchId} (${(similarity * 100).toFixed(2)}%)`);
      return matchData;
    } catch (error) {
      console.error('[BatchMatcher] Error creating match:', error);
      this.stats.errors++;
      return null;
    }
  }

  // Check if match already exists
  matchExists(missingPersonId, foundPersonId) {
    try {
      const matchesPath = path.join(this.uploadsPath, 'matches');
      const matchFiles = fs.readdirSync(matchesPath).filter(file => file.endsWith('.json'));
      
      for (const file of matchFiles) {
        try {
          const match = JSON.parse(fs.readFileSync(path.join(matchesPath, file), 'utf8'));
          if ((match.missingPersonId === missingPersonId && match.foundPersonId === foundPersonId) ||
              (match.missingPersonId === foundPersonId && match.foundPersonId === missingPersonId)) {
            return true;
          }
        } catch (error) {
          // Skip invalid files
        }
      }
      return false;
    } catch (error) {
      return false;
    }
  }

  // Clear all existing matches
  clearAllMatches() {
    try {
      const matchesPath = path.join(this.uploadsPath, 'matches');
      const files = fs.readdirSync(matchesPath);
      
      for (const file of files) {
        fs.unlinkSync(path.join(matchesPath, file));
      }
      
      console.log(`[BatchMatcher] Cleared ${files.length} existing matches`);
    } catch (error) {
      console.error('[BatchMatcher] Error clearing matches:', error);
    }
  }

  // Process all images and find matches
  async processAllMatches(clearExisting = true) {
    try {
      console.log('[BatchMatcher] Starting comprehensive batch processing...');
      this.stats.startTime = new Date();
      
      if (clearExisting) {
        this.clearAllMatches();
      }

      // Get all images
      const missingPersons = this.getImageFiles('missing-persons');
      const foundPersons = this.getImageFiles('found-persons');
      
      console.log(`[BatchMatcher] Processing ${missingPersons.length} missing persons against ${foundPersons.length} found persons`);
      
      const totalComparisons = missingPersons.length * foundPersons.length;
      let currentComparison = 0;

      // Compare each missing person against each found person
      for (const missingPerson of missingPersons) {
        for (const foundPerson of foundPersons) {
          currentComparison++;
          
          try {
            console.log(`[BatchMatcher] Progress: ${currentComparison}/${totalComparisons} - Comparing ${missingPerson.filename} vs ${foundPerson.filename}`);
            
            // Skip if match already exists
            if (!clearExisting && this.matchExists(missingPerson.id, foundPerson.id)) {
              console.log(`[BatchMatcher] Match already exists, skipping`);
              continue;
            }

            const similarity = await compareFaces(missingPerson.path, foundPerson.path);
            this.stats.processed++;
            
            console.log(`[BatchMatcher] Similarity: ${(similarity * 100).toFixed(2)}%`);
            
            // Only create matches for 100% similarity
            if (similarity >= 1.0) {
              const match = await this.createMatch(missingPerson, foundPerson, similarity);
              if (match) {
                this.stats.matches++;
                console.log(`[BatchMatcher] ✓ PERFECT MATCH CREATED!`);
              }
            }
            
          } catch (error) {
            console.error(`[BatchMatcher] Error comparing ${missingPerson.filename} vs ${foundPerson.filename}:`, error.message);
            this.stats.errors++;
          }
        }
      }
      
      this.stats.endTime = new Date();
      const processingTime = (this.stats.endTime - this.stats.startTime) / 1000;
      
      console.log('\n[BatchMatcher] === Processing Complete ===');
      console.log(`Processed: ${this.stats.processed} comparisons`);
      console.log(`Matches Created: ${this.stats.matches}`);
      console.log(`Errors: ${this.stats.errors}`);
      console.log(`Processing Time: ${processingTime.toFixed(2)} seconds`);
      console.log(`Average Time per Comparison: ${(processingTime / this.stats.processed).toFixed(2)} seconds`);
      
      return this.stats;
    } catch (error) {
      console.error('[BatchMatcher] Critical error during batch processing:', error);
      throw error;
    }
  }

  // Process only new images (incremental matching)
  async processNewMatches() {
    console.log('[BatchMatcher] Starting incremental processing (new matches only)...');
    return await this.processAllMatches(false);
  }

  // Get processing statistics
  getStats() {
    return { ...this.stats };
  }
}

// Export for use in other modules
module.exports = BatchMatcher;

// If run directly
if (require.main === module) {
  const batchMatcher = new BatchMatcher();
  
  // Process command line arguments
  const args = process.argv.slice(2);
  const clearExisting = !args.includes('--incremental');
  
  console.log(`Running batch matcher (Clear existing: ${clearExisting})`);
  
  batchMatcher.processAllMatches(clearExisting)
    .then(stats => {
      console.log('\nFinal Statistics:', stats);
      process.exit(0);
    })
    .catch(error => {
      console.error('Batch processing failed:', error);
      process.exit(1);
    });
}