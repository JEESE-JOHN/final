const Jimp = require('jimp');
const path = require('path');

// Function to calculate a simple image similarity score
async function compareImages(image1Path, image2Path) {
  try {
    // Load both images
    const [img1, img2] = await Promise.all([
      Jimp.read(image1Path),
      Jimp.read(image2Path)
    ]);

    // Resize both images to the same dimensions
    const width = 224;
    const height = 224;
    img1.resize(width, height);
    img2.resize(width, height);

    // Calculate difference score
    let diffScore = 0;
    let totalPixels = width * height;

    img1.scan(0, 0, width, height, function(x, y, idx) {
      const pixel1 = Jimp.intToRGBA(img1.getPixelColor(x, y));
      const pixel2 = Jimp.intToRGBA(img2.getPixelColor(x, y));
      
      // Calculate color difference
      const rDiff = Math.abs(pixel1.r - pixel2.r) / 255;
      const gDiff = Math.abs(pixel1.g - pixel2.g) / 255;
      const bDiff = Math.abs(pixel1.b - pixel2.b) / 255;
      
      // Average difference for this pixel
      diffScore += (rDiff + gDiff + bDiff) / 3;
    });

    // Convert difference score to similarity (0 to 1)
    const similarity = 1 - (diffScore / totalPixels);
    
    // Return a value between 0 and 1
    return Math.max(0, Math.min(1, similarity));
  } catch (error) {
    console.error('Error comparing images:', error);
    return 0;
  }
}

module.exports = {
  compareImages
};