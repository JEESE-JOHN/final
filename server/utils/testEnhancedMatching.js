const path = require('path');
const fs = require('fs');
const { compareFaces, calculateMultipleHashes } = require('./faceRecognition');

// Test script for enhanced face matching
async function testEnhancedMatching() {
  console.log('=== Enhanced Face Matching Test ===\n');
  
  const foundPersonsPath = path.join(__dirname, '..', 'uploads', 'found-persons');
  const missingPersonsPath = path.join(__dirname, '..', 'uploads', 'missing-persons');
  
  // Get image files
  const foundImages = fs.readdirSync(foundPersonsPath)
    .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file));
  const missingImages = fs.readdirSync(missingPersonsPath)
    .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file));
  
  console.log(`Found Images: ${foundImages.length}`);
  console.log(`Missing Images: ${missingImages.length}\n`);
  
  if (foundImages.length === 0 || missingImages.length === 0) {
    console.log('No images to compare. Please ensure both folders have images.');
    return;
  }
  
  // Test comparisons
  console.log('=== Comparison Results ===\n');
  
  let totalComparisons = 0;
  let perfectMatches = 0;
  let goodMatches = 0;
  
  for (const foundImage of foundImages) {
    const foundImagePath = path.join(foundPersonsPath, foundImage);
    
    console.log(`Testing Found Image: ${foundImage}`);
    
    for (const missingImage of missingImages) {
      const missingImagePath = path.join(missingPersonsPath, missingImage);
      
      try {
        const similarity = await compareFaces(foundImagePath, missingImagePath);
        totalComparisons++;
        
        console.log(`  vs ${missingImage}: ${(similarity * 100).toFixed(2)}%`);
        
        if (similarity >= 1.0) {
          perfectMatches++;
          console.log(`    *** PERFECT MATCH DETECTED ***`);
        } else if (similarity >= 0.85) {
          goodMatches++;
          console.log(`    *** GOOD MATCH (85%+) ***`);
        }
        
      } catch (error) {
        console.log(`  vs ${missingImage}: ERROR - ${error.message}`);
      }
    }
    console.log('');
  }
  
  console.log('=== Test Summary ===');
  console.log(`Total Comparisons: ${totalComparisons}`);
  console.log(`Perfect Matches (100%): ${perfectMatches}`);
  console.log(`Good Matches (85%+): ${goodMatches}`);
  console.log(`Match Rate: ${((perfectMatches + goodMatches) / totalComparisons * 100).toFixed(2)}%`);
}

// Test hash calculation performance
async function testHashCalculation() {
  console.log('\n=== Hash Calculation Performance Test ===\n');
  
  const testImagePath = path.join(__dirname, '..', 'uploads', 'found-persons');
  const testImages = fs.readdirSync(testImagePath)
    .filter(file => /\.(jpeg|jpg|png|webp)$/i.test(file))
    .slice(0, 3); // Test first 3 images
  
  for (const image of testImages) {
    const imagePath = path.join(testImagePath, image);
    console.log(`Testing: ${image}`);
    
    const startTime = Date.now();
    
    try {
      const hashes = await calculateMultipleHashes(imagePath);
      const endTime = Date.now();
      
      console.log(`  Processing Time: ${endTime - startTime}ms`);
      console.log(`  Hashes Generated:`);
      
      for (const [algorithm, hash] of Object.entries(hashes)) {
        console.log(`    ${algorithm}: ${hash ? hash.length : 'FAILED'} bits`);
      }
      
    } catch (error) {
      console.log(`  ERROR: ${error.message}`);
    }
    console.log('');
  }
}

// Validate existing matches
async function validateExistingMatches() {
  console.log('\n=== Validating Existing Matches ===\n');
  
  const matchesPath = path.join(__dirname, '..', 'uploads', 'matches');
  const matchFiles = fs.readdirSync(matchesPath)
    .filter(file => file.endsWith('.json'));
  
  console.log(`Found ${matchFiles.length} existing matches to validate\n`);
  
  for (const matchFile of matchFiles) {
    const matchPath = path.join(matchesPath, matchFile);
    
    try {
      const match = JSON.parse(fs.readFileSync(matchPath, 'utf8'));
      console.log(`Validating Match: ${match.id}`);
      console.log(`  Original Similarity: ${(match.similarity * 100).toFixed(2)}%`);
      
      // Get original image paths
      const missingImagePath = path.join(__dirname, '..', 'uploads', 'missing-persons', 
        match.missingPerson?.image?.split('/').pop() || '');
      const foundImagePath = path.join(__dirname, '..', 'uploads', 'found-persons', 
        match.foundPerson?.image?.split('/').pop() || '');
      
      if (fs.existsSync(missingImagePath) && fs.existsSync(foundImagePath)) {
        const recalculatedSimilarity = await compareFaces(missingImagePath, foundImagePath);
        console.log(`  Recalculated Similarity: ${(recalculatedSimilarity * 100).toFixed(2)}%`);
        
        const difference = Math.abs(match.similarity - recalculatedSimilarity);
        if (difference > 0.05) {
          console.log(`  *** SIGNIFICANT DIFFERENCE DETECTED: ${(difference * 100).toFixed(2)}% ***`);
        } else {
          console.log(`  ✓ Match confirmed`);
        }
      } else {
        console.log(`  ✗ Original images not found`);
      }
      
    } catch (error) {
      console.log(`  ERROR: ${error.message}`);
    }
    console.log('');
  }
}

// Run all tests
async function runAllTests() {
  try {
    await testEnhancedMatching();
    await testHashCalculation();
    await validateExistingMatches();
    console.log('\n=== All Tests Completed ===');
  } catch (error) {
    console.error('Test suite failed:', error);
  }
}

// If run directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  testEnhancedMatching,
  testHashCalculation,
  validateExistingMatches,
  runAllTests
};