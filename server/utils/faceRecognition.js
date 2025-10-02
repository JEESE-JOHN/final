const path = require('path');
const fs = require('fs');
const Jimp = require('jimp');

// Debug logging function with timestamp
function debugLog(message, data) {
  const timestamp = new Date().toISOString();
  console.log(`[FaceRecognition ${timestamp}] ${message}`, data || '');
}

// Enhanced image preprocessing for better face recognition
class ImageProcessor {
  static async preprocessImage(imagePath) {
    try {
      debugLog('Starting image preprocessing:', path.basename(imagePath));
      
      if (!fs.existsSync(imagePath)) {
        throw new Error(`Image file does not exist: ${imagePath}`);
      }

      const buffer = fs.readFileSync(imagePath);
      if (!buffer || buffer.length === 0) {
        throw new Error('Invalid image buffer');
      }

      const image = await Jimp.read(buffer);
      if (!image || !image.bitmap) {
        throw new Error('Image failed to load properly');
      }

      // Enhanced preprocessing pipeline for better face detection
      await image
        .resize(256, 256)     // Higher resolution for better detail
        .quality(100)         // Maximum quality
        .contrast(0.2)        // Moderate contrast enhancement
        .brightness(0.05)     // Slight brightness adjustment  
        .normalize()          // Normalize pixel values
        .grayscale();         // Convert to grayscale

      debugLog('Image preprocessing completed successfully');
      return image;
    } catch (error) {
      debugLog('Error in image preprocessing:', error.message);
      throw error;
    }
  }

  // Multiple hash algorithms for better accuracy
  static async calculatePerceptualHash(image, algorithm = 'average') {
    try {
      const width = image.bitmap.width;
      const height = image.bitmap.height;
      
      switch (algorithm) {
        case 'average':
          return this.calculateAverageHash(image);
        case 'difference':
          return this.calculateDifferenceHash(image);
        case 'perceptual':
          return this.calculatePHash(image);
        default:
          return this.calculateAverageHash(image);
      }
    } catch (error) {
      debugLog('Error calculating perceptual hash:', error.message);
      return null;
    }
  }

  // Average hash algorithm
  static calculateAverageHash(image) {
    const pixels = [];
    const gridSize = 16;
    const cellWidth = Math.floor(image.bitmap.width / gridSize);
    const cellHeight = Math.floor(image.bitmap.height / gridSize);
    
    for (let gridY = 0; gridY < gridSize; gridY++) {
      for (let gridX = 0; gridX < gridSize; gridX++) {
        let sum = 0;
        let count = 0;
        
        const startX = gridX * cellWidth;
        const startY = gridY * cellHeight;
        
        image.scan(startX, startY, cellWidth, cellHeight, function(x, y, idx) {
          sum += this.bitmap.data[idx];
          count++;
        });
        
        pixels.push(sum / count);
      }
    }
    
    const average = pixels.reduce((a, b) => a + b) / pixels.length;
    return pixels.map(pixel => pixel >= average ? '1' : '0').join('');
  }

  // Difference hash algorithm  
  static calculateDifferenceHash(image) {
    const pixels = [];
    const size = 9; // 9x8 for difference hash
    
    image.resize(size, size - 1);
    
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const idx = (y * size + x) * 4;
        const nextIdx = (y * size + (x + 1)) * 4;
        
        const current = image.bitmap.data[idx];
        const next = image.bitmap.data[nextIdx];
        
        pixels.push(current < next ? '1' : '0');
      }
    }
    
    return pixels.join('');
  }

  // Perceptual hash (simplified DCT-based)
  static calculatePHash(image) {
    // Resize to 32x32
    image.resize(32, 32);
    
    const pixels = [];
    image.scan(0, 0, 32, 32, function(x, y, idx) {
      pixels.push(this.bitmap.data[idx]);
    });
    
    // Calculate average
    const average = pixels.reduce((a, b) => a + b) / pixels.length;
    
    // Generate hash based on average
    return pixels.map(pixel => pixel >= average ? '1' : '0').join('');
  }
}

// Enhanced image hash calculation with multiple algorithms
async function calculateImageHash(imagePath, algorithm = 'average') {
  try {
    debugLog('Calculating image hash using algorithm:', algorithm);
    
    const image = await ImageProcessor.preprocessImage(imagePath);
    const hash = await ImageProcessor.calculatePerceptualHash(image, algorithm);
    
    if (!hash) {
      throw new Error('Failed to generate hash');
    }
    
    debugLog('Successfully calculated hash:', {
      imageFile: path.basename(imagePath),
      algorithm,
      hashLength: hash.length
    });
    
    return hash;
  } catch (error) {
    debugLog('Error calculating image hash:', error.message);
    return null;
  }
}

// Calculate multiple hashes for enhanced comparison
async function calculateMultipleHashes(imagePath) {
  try {
    const algorithms = ['average', 'difference', 'perceptual'];
    const hashes = {};
    
    for (const algorithm of algorithms) {
      hashes[algorithm] = await calculateImageHash(imagePath, algorithm);
    }
    
    return hashes;
  } catch (error) {
    debugLog('Error calculating multiple hashes:', error.message);
    return null;
  }
}

// Enhanced hamming distance calculation with weighted comparison
function hammingDistance(hash1, hash2) {
  if (!hash1 || !hash2) {
    debugLog('Invalid hashes for comparison - null or undefined hashes');
    return 1024; // Return max distance for invalid hashes
  }
  
  if (hash1.length !== hash2.length) {
    debugLog('Hash length mismatch:', {
      hash1Length: hash1.length,
      hash2Length: hash2.length
    });
    return 1024;
  }
  
  // Convert hashes to arrays for comparison
  const arr1 = hash1.split('');
  const arr2 = hash2.split('');
  
  // Count matching pixels
  const matchingPixels = arr1.filter((bit, index) => bit === arr2[index]).length;
  const totalPixels = hash1.length;
  
  // Calculate distance based on non-matching pixels
  const distance = totalPixels - matchingPixels;
  
  debugLog('Hash comparison results:', {
    totalPixels,
    matchingPixels,
    distance,
    similarityPercent: Math.round((matchingPixels / totalPixels) * 100) + '%'
  });
  
  return distance;
}

// Enhanced multi-algorithm comparison
function compareMultipleHashes(hashes1, hashes2) {
  try {
    const algorithms = ['average', 'difference', 'perceptual'];
    const similarities = {};
    let totalSimilarity = 0;
    let validComparisons = 0;
    
    for (const algorithm of algorithms) {
      if (hashes1[algorithm] && hashes2[algorithm]) {
        const distance = hammingDistance(hashes1[algorithm], hashes2[algorithm]);
        const maxDistance = hashes1[algorithm].length;
        const similarity = 1 - (distance / maxDistance);
        
        similarities[algorithm] = similarity;
        totalSimilarity += similarity;
        validComparisons++;
      }
    }
    
    if (validComparisons === 0) {
      return 0;
    }
    
    // Weighted average with emphasis on perceptual hash
    const weights = {
      average: 0.3,
      difference: 0.3,
      perceptual: 0.4
    };
    
    let weightedSimilarity = 0;
    let totalWeight = 0;
    
    for (const algorithm of algorithms) {
      if (similarities[algorithm] !== undefined) {
        weightedSimilarity += similarities[algorithm] * weights[algorithm];
        totalWeight += weights[algorithm];
      }
    }
    
    const finalSimilarity = totalWeight > 0 ? weightedSimilarity / totalWeight : 0;
    
    debugLog('Multi-algorithm comparison results:', {
      similarities,
      weightedSimilarity: finalSimilarity,
      validComparisons
    });
    
    return finalSimilarity;
  } catch (error) {
    debugLog('Error in multi-algorithm comparison:', error.message);
    return 0;
  }
}

// Enhanced face comparison with multiple algorithms and improved accuracy
async function compareFaces(image1Path, image2Path) {
  try {
    debugLog('Starting enhanced face comparison:', {
      image1: path.basename(image1Path),
      image2: path.basename(image2Path)
    });

    // Validate input files
    if (!fs.existsSync(image1Path) || !fs.existsSync(image2Path)) {
      debugLog('One or both image files do not exist:', {
        image1Exists: fs.existsSync(image1Path),
        image2Exists: fs.existsSync(image2Path)
      });
      return 0;
    }

    // Check for identical files
    if (image1Path === image2Path) {
      debugLog('Same image file, returning 100% match');
      return 1.0;
    }

    // Compare file sizes and basic properties
    const stats1 = fs.statSync(image1Path);
    const stats2 = fs.statSync(image2Path);
    
    // If files are identical in size and content, they might be the same
    if (stats1.size === stats2.size) {
      const buffer1 = fs.readFileSync(image1Path);
      const buffer2 = fs.readFileSync(image2Path);
      
      if (buffer1.equals(buffer2)) {
        debugLog('Identical file content detected');
        return 1.0;
      }
    }

    debugLog('File analysis:', {
      image1Size: stats1.size,
      image2Size: stats2.size,
      sizeDifference: Math.abs(stats1.size - stats2.size)
    });

    // Calculate multiple hashes for better accuracy
    debugLog('Calculating multiple hashes for enhanced comparison');
    
    const [hashes1, hashes2] = await Promise.all([
      calculateMultipleHashes(image1Path),
      calculateMultipleHashes(image2Path)
    ]);

    if (!hashes1 || !hashes2) {
      debugLog('Failed to calculate hashes for one or both images');
      // Fallback to single hash comparison
      const [hash1, hash2] = await Promise.all([
        calculateImageHash(image1Path),
        calculateImageHash(image2Path)
      ]);
      
      if (!hash1 || !hash2) {
        return 0;
      }
      
      const distance = hammingDistance(hash1, hash2);
      const similarity = 1 - (distance / hash1.length);
      
      debugLog('Fallback comparison result:', {
        similarity,
        percentage: Math.round(similarity * 100) + '%'
      });
      
      return similarity;
    }

    // Use multi-algorithm comparison for better accuracy
    const similarity = compareMultipleHashes(hashes1, hashes2);

    debugLog('Enhanced comparison results:', {
      similarity,
      percentage: Math.round(similarity * 100) + '%',
      matchLevel: similarity >= 0.98 ? 'perfect' :
                 similarity >= 0.95 ? 'excellent' :
                 similarity >= 0.85 ? 'very good' :
                 similarity >= 0.70 ? 'good' :
                 similarity >= 0.50 ? 'moderate' : 'low'
    });

    return similarity;
  } catch (error) {
    debugLog('Error in enhanced face comparison:', error);
    return 0;
  }
}

module.exports = {
  compareFaces,
  calculateImageHash,
  calculateMultipleHashes,
  hammingDistance,
  compareMultipleHashes,
  ImageProcessor
};