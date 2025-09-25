import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';

let model = null;

// Initialize the model
async function loadModel() {
  if (!model) {
    model = await blazeface.load();
  }
  return model;
}

// Convert image URL to tensor
async function loadImage(imageUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tensor = tf.browser.fromPixels(img)
        .resizeBilinear([224, 224]) // Resize to standard size
        .expandDims(0)
        .toFloat()
        .div(255.0); // Normalize pixel values
      resolve(tensor);
    };
    img.onerror = (error) => reject(error);
    img.src = imageUrl;
  });
}

// Extract face embedding
async function getFaceEmbedding(tensor) {
  const model = await loadModel();
  const predictions = await model.estimateFaces(tensor, false);
  
  if (predictions.length === 0) {
    return null;
  }

  // Get the first face detected
  const face = predictions[0];
  
  // Extract the face region
  const [x, y, width, height] = face.topLeft.concat(face.bottomRight);
  const faceTensor = tf.tidy(() => {
    return tf.image.cropAndResize(
      tensor,
      [[y/tensor.shape[1], x/tensor.shape[2], (y+height)/tensor.shape[1], (x+width)/tensor.shape[2]]],
      [0],
      [128, 128]
    );
  });

  // Get face embedding using the model
  const embedding = tf.tidy(() => {
    return tf.mean(faceTensor, [1, 2]);
  });

  return embedding;
}

// Compare two face embeddings using cosine similarity
function cosineSimilarity(embedding1, embedding2) {
  const similarity = tf.tidy(() => {
    const a = tf.reshape(embedding1, [1, -1]);
    const b = tf.reshape(embedding2, [1, -1]);
    const normA = tf.norm(a);
    const normB = tf.norm(b);
    const dotProduct = tf.sum(tf.mul(a, b));
    return tf.div(dotProduct, tf.mul(normA, normB));
  });
  
  return similarity.dataSync()[0];
}

// Main function to get face descriptor from image URL
export async function getFaceDescriptor(imageUrl) {
  try {
    const tensor = await loadImage(imageUrl);
    const embedding = await getFaceEmbedding(tensor);
    
    if (!embedding) {
      console.warn('No face detected in the image');
      return null;
    }

    // Convert to array for storage
    const descriptor = Array.from(embedding.dataSync());
    
    // Cleanup
    tensor.dispose();
    embedding.dispose();
    
    return descriptor;
  } catch (error) {
    console.error('Error getting face descriptor:', error);
    return null;
  }
}

// Compare two face descriptors
export function compareFaces(descriptor1, descriptor2) {
  if (!descriptor1 || !descriptor2) return 0;
  
  const tensor1 = tf.tensor1d(descriptor1);
  const tensor2 = tf.tensor1d(descriptor2);
  
  const similarity = cosineSimilarity(tensor1, tensor2);
  
  // Cleanup
  tensor1.dispose();
  tensor2.dispose();
  
  return similarity;
}

// Find matches in a list of candidates
export async function findMatches(targetDescriptor, descriptorsArray, threshold = 0.6) {
  if (!targetDescriptor) return [];

  return descriptorsArray
    .map((item, index) => ({
      index,
      similarity: compareFaces(targetDescriptor, item.descriptor)
    }))
    .filter(match => match.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity);
}
