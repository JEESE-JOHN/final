const tf = require('@tensorflow/tfjs-node');
const blazeface = require('@tensorflow-models/blazeface');
const Jimp = require('jimp');
const path = require('path');

let model = null;

// Initialize the model
async function loadModel() {
  if (!model) {
    model = await blazeface.load();
  }
  return model;
}

// Convert image to tensor
async function loadImage(imagePath) {
  try {
    const image = await Jimp.read(imagePath);
    image.resize(224, 224); // Resize to standard size
    
    const imageData = new Float32Array(224 * 224 * 3);
    let idx = 0;
    
    image.scan(0, 0, image.bitmap.width, image.bitmap.height, (x, y, idx) => {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      imageData[idx] = pixel.r / 255.0;
      imageData[idx + 1] = pixel.g / 255.0;
      imageData[idx + 2] = pixel.b / 255.0;
    });

    return tf.tensor4d(imageData, [1, 224, 224, 3]);
  } catch (error) {
    console.error('Error loading image:', error);
    return null;
  }
}

// Extract face embedding
async function getFaceEmbedding(tensor) {
  try {
    const model = await loadModel();
    const predictions = await model.estimateFaces(tensor, false);
    
    if (predictions.length === 0) {
      return null;
    }

    // Get the first face detected
    const face = predictions[0];
    
    // Extract face features
    const embedding = await tf.tidy(() => {
      const faceBox = [
        face.topLeft[1],
        face.topLeft[0],
        face.bottomRight[1] - face.topLeft[1],
        face.bottomRight[0] - face.topLeft[0]
      ];
      
      // Extract face region and normalize
      const faceTensor = tf.image.cropAndResize(
        tensor,
        [faceBox],
        [0],
        [128, 128]
      );
      
      // Get face embedding
      return tf.mean(faceTensor, [1, 2]);
    });

    return embedding;
  } catch (error) {
    console.error('Error getting face embedding:', error);
    return null;
  }
}

// Calculate similarity between two embeddings
function calculateSimilarity(embedding1, embedding2) {
  if (!embedding1 || !embedding2) return 0;

  const similarity = tf.tidy(() => {
    const a = tf.reshape(embedding1, [1, -1]);
    const b = tf.reshape(embedding2, [1, -1]);
    
    // Normalize embeddings
    const normA = tf.norm(a);
    const normB = tf.norm(b);
    
    // Calculate cosine similarity
    const dotProduct = tf.sum(tf.mul(a, b));
    return tf.div(dotProduct, tf.mul(normA, normB));
  });

  const score = similarity.dataSync()[0];
  similarity.dispose();
  
  return score;
}

// Main function to compare two face images
async function compareFaces(image1Path, image2Path) {
  try {
    // Load and process both images
    const [tensor1, tensor2] = await Promise.all([
      loadImage(image1Path),
      loadImage(image2Path)
    ]);

    if (!tensor1 || !tensor2) {
      return 0;
    }

    // Get face embeddings
    const [embedding1, embedding2] = await Promise.all([
      getFaceEmbedding(tensor1),
      getFaceEmbedding(tensor2)
    ]);

    // Calculate similarity
    const similarity = calculateSimilarity(embedding1, embedding2);

    // Cleanup
    tf.dispose([tensor1, tensor2, embedding1, embedding2]);

    return similarity;
  } catch (error) {
    console.error('Error comparing faces:', error);
    return 0;
  }
}

module.exports = {
  compareFaces
};